import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, getDocs, addDoc } from 'firebase/firestore';
import { format, addDays } from 'date-fns';
import { LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { QRCodeSVG } from 'qrcode.react';
import { FiSearch, FiUser, FiCheck, FiPrinter, FiArrowRight, FiArrowLeft } from 'react-icons/fi';
import { generateTokenNumber, CONSULTATION_FEE } from '../../utils/constants';
import toast from 'react-hot-toast';

const STEP_LABELS = ['Select Patient', 'Select Doctor', 'Select Date', 'Select Time', 'Confirm'];

const generateTimeSlots = () => {
  const slots = [];
  for (let h = 9; h < 17; h++) {
    for (let m = 0; m < 60; m += 15) {
      if (h === 17 && m > 0) break;
      const start = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const endMin = m + 15;
      const endH = endMin >= 60 ? h + 1 : h;
      const endM = endMin >= 60 ? endMin - 60 : endMin;
      const end = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
      slots.push({ start, end, label: `${formatTime12(h, m)} - ${formatTime12(endH, endM)}` });
    }
  }
  return slots;
};

function formatTime12(h, m) {
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

const ALL_SLOTS = generateTimeSlots();

const AppointmentBooking = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [allAppointments, setAllAppointments] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [appointmentResult, setAppointmentResult] = useState(null);

  useEffect(() => {
    if (!userProfile?.clinicId) return;
    const fetchData = async () => {
      setLoading(true);
      try {
        const pSnap = await getDocs(collection(db, 'patients'));
        const pList = [];
        pSnap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === userProfile.clinicId) pList.push({ id: d.id, ...data });
        });
        setPatients(pList);

        const dSnap = await getDocs(collection(db, 'users'));
        const dList = [];
        dSnap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === userProfile.clinicId && data.role === 'doctor') dList.push({ id: d.id, ...data });
        });
        setDoctors(dList);

        const aSnap = await getDocs(collection(db, 'appointments'));
        const aList = [];
        aSnap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === userProfile.clinicId) aList.push({ id: d.id, ...data });
        });
        setAllAppointments(aList);
      } catch (err) {
        console.error('Fetch error:', err);
        toast.error('Failed to load data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [userProfile]);

  useEffect(() => {
    if (!selectedDoctor || !selectedDate) {
      setBookedSlots([]);
      return;
    }
    const slots = allAppointments
      .filter((a) => a.doctorId === selectedDoctor.id && a.date === selectedDate && a.status !== 'cancelled')
      .map((a) => a.timeSlot);
    setBookedSlots(slots);
  }, [selectedDoctor, selectedDate, allAppointments]);

  const filteredPatients = patients.filter((p) => {
    const lower = searchTerm.toLowerCase();
    return (
      (p.name || '').toLowerCase().includes(lower) ||
      (p.phone || '').includes(searchTerm) ||
      (p.patientId || '').toLowerCase().includes(lower)
    );
  });

  const getAvailableDates = () => {
    const dates = [];
    for (let i = 0; i < 30; i++) {
      const d = addDays(new Date(), i);
      dates.push(format(d, 'yyyy-MM-dd'));
    }
    return dates;
  };

  const handleConfirm = async () => {
    if (!selectedPatient || !selectedDoctor || !selectedDate || !selectedSlot) {
      toast.error('Please complete all steps');
      return;
    }
    setLoading(true);
    try {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const todayCount = allAppointments.filter(
        (a) => a.clinicId === userProfile.clinicId && a.date === todayStr
      ).length;
      const tokenNumber = generateTokenNumber(new Date(), todayCount);

      const appointmentData = {
        patientId: selectedPatient.patientId,
        userId: selectedPatient.userId || selectedPatient.id || '',
        patientName: selectedPatient.name,
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name || selectedDoctor.displayName,
        date: selectedDate,
        timeSlot: selectedSlot.label,
        tokenNumber,
        status: 'waiting',
        clinicId: userProfile.clinicId,
        fee: CONSULTATION_FEE,
        paymentStatus: 'pending',
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'appointments'), appointmentData);
      setAllAppointments((prev) => [...prev, { id: docRef.id, ...appointmentData }]);
      setAppointmentResult({ id: docRef.id, ...appointmentData });
      setConfirmed(true);
      toast.success('Appointment booked successfully!');
    } catch (err) {
      console.error('Booking error:', err);
      toast.error('Failed to book appointment');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (confirmed && appointmentResult) {
    return (
      <div className="p-4 md:p-6 max-w-2xl mx-auto">
        <div id="print-area" className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 text-center">
          <FiCheck className="mx-auto h-16 w-16 text-green-500 mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Appointment Booked</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Token Number: <span className="font-bold text-blue-600 dark:text-blue-400 text-lg">{appointmentResult.tokenNumber}</span></p>

          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-6">
            <div className="flex justify-center mb-4">
              <QRCodeSVG value={appointmentResult.tokenNumber} size={120} />
            </div>
            <div className="grid grid-cols-2 gap-3 text-left text-sm">
              <div><span className="text-gray-500 dark:text-gray-400">Patient: </span><span className="font-medium text-gray-900 dark:text-white">{appointmentResult.patientName}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Doctor: </span><span className="font-medium text-gray-900 dark:text-white">{appointmentResult.doctorName}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Date: </span><span className="font-medium text-gray-900 dark:text-white">{appointmentResult.date}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Time: </span><span className="font-medium text-gray-900 dark:text-white">{appointmentResult.timeSlot}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Token: </span><span className="font-medium text-gray-900 dark:text-white">{appointmentResult.tokenNumber}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Fee: </span><span className="font-medium text-gray-900 dark:text-white">{'\u20B9'}{appointmentResult.fee}</span></div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center no-print">
            <button onClick={handlePrint} className="flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
              <FiPrinter className="h-4 w-4" /> Print Slip
            </button>
            <button onClick={() => navigate('/receptionist')} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              Back to Dashboard
            </button>
            <button onClick={() => { setStep(0); setConfirmed(false); setAppointmentResult(null); setSelectedPatient(null); setSelectedDoctor(null); setSelectedDate(null); setSelectedSlot(null); }} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
              Book Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 mb-3 transition-colors"
        >
          <FiArrowLeft className="h-4 w-4" />
          Back
        </button>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Book Appointment</h1>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {STEP_LABELS.map((label, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
              idx < step ? 'bg-green-500 text-white' : idx === step ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
            }`}>
              {idx < step ? <FiCheck className="h-4 w-4" /> : idx + 1}
            </div>
            <span className={`text-sm whitespace-nowrap ${idx === step ? 'text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-500 dark:text-gray-400'}`}>{label}</span>
            {idx < STEP_LABELS.length - 1 && <div className="w-6 h-px bg-gray-300 dark:bg-gray-600" />}
          </div>
        ))}
      </div>

      {loading && <LoadingSpinner />}

      {!loading && step === 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 space-y-4">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search patient by name, phone, or ID..."
              className="input-field pl-10"
            />
          </div>
          <div className="max-h-80 overflow-y-auto space-y-2">
            {filteredPatients.length === 0 ? (
              <EmptyState title="No Patients" description="No patients found. Register a patient first." />
            ) : (
              filteredPatients.map((p) => (
                <div key={p.id} onClick={() => { setSelectedPatient(p); setStep(1); setSearchTerm(''); }}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedPatient?.id === p.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                  }`}>
                  <div className="flex items-center gap-3">
                    <FiUser className="h-5 w-5 text-gray-400" />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{p.name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{p.patientId} &middot; {p.phone}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {!loading && step === 1 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">Selected Patient: <span className="font-medium text-gray-900 dark:text-white">{selectedPatient?.name}</span></p>
          <div className="max-h-80 overflow-y-auto space-y-2">
            {doctors.length === 0 ? (
              <EmptyState title="No Doctors" description="No doctors found for this clinic." />
            ) : (
              doctors.map((d) => (
                <div key={d.id} onClick={() => { setSelectedDoctor(d); setStep(2); }}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedDoctor?.id === d.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                  }`}>
                  <p className="font-medium text-gray-900 dark:text-white">{d.name || d.displayName}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{d.specialization || 'General'}</p>
                </div>
              ))
            )}
          </div>
          <button onClick={() => setStep(0)} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
            <FiArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      )}

      {!loading && step === 2 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">Doctor: <span className="font-medium text-gray-900 dark:text-white">{selectedDoctor?.name || selectedDoctor?.displayName}</span></p>
          <div className="grid grid-cols-5 md:grid-cols-7 gap-2">
            {getAvailableDates().map((d) => {
              const dateObj = new Date(d);
              const isToday = d === format(new Date(), 'yyyy-MM-dd');
              return (
                <button key={d} onClick={() => { setSelectedDate(d); setStep(3); }}
                  className={`p-2 rounded-lg border text-center transition-colors ${
                    isToday ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                  }`}>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{format(dateObj, 'EEE')}</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{format(dateObj, 'd')}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{format(dateObj, 'MMM')}</p>
                </button>
              );
            })}
          </div>
          <button onClick={() => setStep(1)} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
            <FiArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      )}

      {!loading && step === 3 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Date: <span className="font-medium text-gray-900 dark:text-white">{selectedDate}</span>
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {ALL_SLOTS.map((slot) => {
              const isBooked = bookedSlots.includes(slot.label);
              return (
                <button key={slot.start} disabled={isBooked} onClick={() => { setSelectedSlot(slot); setStep(4); }}
                  className={`p-2 rounded-lg border text-center text-sm transition-colors ${
                    isBooked ? 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed border-gray-200 dark:border-gray-600' :
                    selectedSlot?.start === slot.start ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400' :
                    'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-gray-900 dark:text-white'
                  }`}>
                  {slot.label}
                </button>
              );
            })}
          </div>
          <button onClick={() => setStep(2)} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
            <FiArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      )}

      {!loading && step === 4 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Confirm Appointment</h3>
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Patient</span><span className="font-medium text-gray-900 dark:text-white">{selectedPatient?.name} ({selectedPatient?.patientId})</span></div>
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Doctor</span><span className="font-medium text-gray-900 dark:text-white">{selectedDoctor?.name || selectedDoctor?.displayName}</span></div>
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Date</span><span className="font-medium text-gray-900 dark:text-white">{selectedDate}</span></div>
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Time</span><span className="font-medium text-gray-900 dark:text-white">{selectedSlot?.label}</span></div>
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Fee</span><span className="font-medium text-gray-900 dark:text-white">{'\u20B9'}{CONSULTATION_FEE}</span></div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleConfirm} disabled={loading} className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors">
              {loading ? 'Booking...' : 'Confirm & Generate Token'}
            </button>
            <button onClick={() => setStep(3)} className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
              Back
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppointmentBooking;
