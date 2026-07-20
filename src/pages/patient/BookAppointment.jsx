import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { LoadingSpinner } from '../../components/common/CommonComponents';
import { QRCodeSVG } from 'qrcode.react';
import { format, addDays, isBefore, startOfDay } from 'date-fns';
import toast from 'react-hot-toast';
import { FiCalendar, FiClock, FiUser, FiCheck, FiArrowLeft, FiArrowRight } from 'react-icons/fi';

const TIME_SLOTS = [
  '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
  '12:00 PM', '12:30 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM',
  '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM'
];

export default function BookAppointment() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [doctors, setDoctors] = useState([]);
  const [patientData, setPatientData] = useState(null);
  const [selectedClinic, setSelectedClinic] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [bookedSlots, setBookedSlots] = useState([]);
  const [confirming, setConfirming] = useState(false);
  const [bookingResult, setBookingResult] = useState(null);
  const [clinicList, setClinicList] = useState([]);

  useEffect(() => {
    if (!currentUser) return;
    const load = async () => {
      try {
        const patientsSnap = await getDocs(collection(db, 'patients'));
        const matchedPatient = patientsSnap.docs.find(d => d.data().userId === currentUser.uid);
        if (matchedPatient) {
          const pData = matchedPatient.data();
          setPatientData({ id: matchedPatient.id, ...pData });
          if (pData.clinics && pData.clinics.length > 0) {
            setClinicList(pData.clinics);
            if (pData.clinics.length === 1) setSelectedClinic(pData.clinics[0]);
          }
        }
        const doctorsSnap = await getDocs(collection(db, 'users'));
        setDoctors(doctorsSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => d.role === 'doctor'));
      } catch (err) {
        console.error(err);
        toast.error('Failed to load data');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [currentUser]);

  useEffect(() => {
    if (!selectedDoctor || !selectedDate) return;
    const fetchBooked = async () => {
      try {
        const snap = await getDocs(collection(db, 'appointments'));
        const slots = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.doctorId === selectedDoctor && data.date === selectedDate && data.status !== 'cancelled') {
            slots.push(data.time);
          }
        });
        setBookedSlots(slots);
      } catch { setBookedSlots([]); }
    };
    fetchBooked();
  }, [selectedDoctor, selectedDate]);

  const getAvailableDates = () => {
    const dates = [];
    const today = startOfDay(new Date());
    for (let i = 0; i < 14; i++) {
      dates.push(addDays(today, i));
    }
    return dates;
  };

  const handleBook = async () => {
    if (!selectedDoctor || !selectedDate || !selectedTime) {
      toast.error('Please complete all fields');
      return;
    }
    setConfirming(true);
    try {
      const doctor = doctors.find(d => d.id === selectedDoctor);
      const snap = await getDocs(collection(db, 'appointments'));
      let tokenCount = 0;
      snap.forEach((d) => {
        const data = d.data();
        if (data.doctorId === selectedDoctor && data.date === selectedDate && data.status !== 'cancelled') {
          tokenCount++;
        }
      });
      const tokenNumber = tokenCount + 1;

      const apptData = {
        patientId: currentUser.uid,
        userId: currentUser.uid,
        patientName: currentUser.displayName || patientData?.name || 'Patient',
        doctorId: selectedDoctor,
        doctorName: doctor?.name || doctor?.displayName || 'Doctor',
        clinicId: selectedClinic,
        date: selectedDate,
        time: selectedTime,
        tokenNumber,
        status: 'waiting',
        createdAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'appointments'), apptData);
      setBookingResult({ ...apptData, id: docRef.id });
      setStep(4);
      toast.success('Appointment booked successfully!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to book appointment');
    } finally {
      setConfirming(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  if (bookingResult && step === 4) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <FiCheck className="text-2xl text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Appointment Confirmed!</h1>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Your appointment has been booked successfully.</p>
          <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6 mb-6">
            <div className="grid grid-cols-2 gap-4 text-left mb-6">
              <div><p className="text-sm text-gray-500">Doctor</p><p className="font-medium text-gray-900 dark:text-white">{bookingResult.doctorName}</p></div>
              <div><p className="text-sm text-gray-500">Token Number</p><p className="font-bold text-blue-600 text-xl">#{bookingResult.tokenNumber}</p></div>
              <div><p className="text-sm text-gray-500">Date</p><p className="font-medium text-gray-900 dark:text-white">{format(new Date(bookingResult.date), 'MMM dd, yyyy')}</p></div>
              <div><p className="text-sm text-gray-500">Time</p><p className="font-medium text-gray-900 dark:text-white">{bookingResult.time}</p></div>
            </div>
            <div className="flex justify-center">
              <QRCodeSVG value={`APPT:${bookingResult.id}|TOKEN:${bookingResult.tokenNumber}|DR:${bookingResult.doctorName}|DATE:${bookingResult.date}|TIME:${bookingResult.time}`} size={160} />
            </div>
            <p className="text-xs text-gray-400 mt-2">Show this QR code at the clinic</p>
          </div>
          <div className="flex gap-3 justify-center">
            <button onClick={() => navigate('/patient/appointments')} className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors">
              View My Appointments
            </button>
            <button onClick={() => navigate('/patient/dashboard')} className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors">
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const steps = ['Clinic', 'Doctor', 'Date', 'Time', 'Confirm'];
  const filteredDoctors = selectedClinic ? doctors.filter(d => d.clinicIds?.includes(selectedClinic) || d.clinicId === selectedClinic) : doctors;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Book Appointment</h1>

      <div className="flex items-center mb-8">
        {steps.map((s, i) => (
          <React.Fragment key={s}>
            <div className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${i <= step ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'}`}>{i < 3 ? <FiCheck size={14} /> : i + 1}</div>
              <span className={`ml-2 text-sm font-medium hidden sm:inline ${i <= step ? 'text-gray-900' : 'text-gray-400'}`}>{s}</span>
            </div>
            {i < steps.length - 1 && <div className={`flex-1 h-0.5 mx-3 ${i < step ? 'bg-blue-600' : 'bg-gray-200'}`} />}
          </React.Fragment>
        ))}
      </div>

      {step === 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Select Clinic</h2>
          {clinicList.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400">No clinics associated with your account. Please contact admin.</p>
          ) : (
            <div className="space-y-3">
              {clinicList.map(c => (
                <label key={typeof c === 'string' ? c : c.id} className={`block p-4 border-2 rounded-lg cursor-pointer transition-colors ${selectedClinic === (typeof c === 'string' ? c : c.id) ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'}`}>
                  <div className="flex items-center gap-3">
                    <input type="radio" name="clinic" className="text-blue-600" checked={selectedClinic === (typeof c === 'string' ? c : c.id)} onChange={() => setSelectedClinic(typeof c === 'string' ? c : c.id)} />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{typeof c === 'string' ? c : c.name || c.id}</p>
                      {typeof c !== 'string' && c.address && <p className="text-sm text-gray-500 dark:text-gray-400">{c.address}</p>}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
          <div className="flex justify-end mt-6">
            <button onClick={() => setStep(1)} disabled={!selectedClinic} className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
              Next <FiArrowRight />
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Select Doctor</h2>
          {filteredDoctors.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400">No doctors available.</p>
          ) : (
            <div className="space-y-3">
              {filteredDoctors.map(doc => (
                <label key={doc.id} className={`block p-4 border-2 rounded-lg cursor-pointer transition-colors ${selectedDoctor === doc.id ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'}`}>
                  <div className="flex items-center gap-3">
                    <input type="radio" name="doctor" className="text-blue-600" checked={selectedDoctor === doc.id} onChange={() => setSelectedDoctor(doc.id)} />
                    <FiUser className="text-gray-400 text-xl" />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">Dr. {doc.name || doc.displayName || 'Unknown'}</p>
                      {doc.specialization && <p className="text-sm text-gray-500 dark:text-gray-400">{doc.specialization}</p>}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
          <div className="flex justify-between mt-6">
            <button onClick={() => setStep(0)} className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2">
              <FiArrowLeft /> Back
            </button>
            <button onClick={() => setStep(2)} disabled={!selectedDoctor} className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
              Next <FiArrowRight />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Select Date</h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {getAvailableDates().map(d => {
              const dateStr = format(d, 'yyyy-MM-dd');
              const isWeekend = d.getDay() === 0;
              return (
                <button key={dateStr} disabled={isWeekend} onClick={() => { setSelectedDate(dateStr); setStep(3); }} className={`p-3 rounded-lg text-center transition-colors ${isWeekend ? 'bg-gray-100 dark:bg-gray-700 text-gray-400 cursor-not-allowed' : selectedDate === dateStr ? 'bg-blue-600 text-white' : 'bg-gray-50 dark:bg-gray-900 hover:bg-blue-50 dark:hover:bg-blue-900/20 border border-gray-200 dark:border-gray-600'}`}>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{format(d, 'EEE')}</p>
                  <p className="text-lg font-semibold text-gray-900 dark:text-white">{format(d, 'dd')}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{format(d, 'MMM')}</p>
                </button>
              );
            })}
          </div>
          <div className="flex justify-between mt-6">
            <button onClick={() => setStep(1)} className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2">
              <FiArrowLeft /> Back
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Select Time Slot</h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {TIME_SLOTS.map(slot => {
              const isBooked = bookedSlots.includes(slot);
              return (
                <button key={slot} disabled={isBooked} onClick={() => setSelectedTime(slot)} className={`p-3 rounded-lg text-sm font-medium transition-colors ${isBooked ? 'bg-red-50 dark:bg-red-900/20 text-red-400 cursor-not-allowed line-through' : selectedTime === slot ? 'bg-blue-600 text-white' : 'bg-gray-50 dark:bg-gray-900 hover:bg-blue-50 dark:hover:bg-blue-900/20 border border-gray-200 dark:border-gray-600'}`}>
                  {slot}
                </button>
              );
            })}
          </div>
          <div className="flex justify-between mt-6">
            <button onClick={() => setStep(2)} className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2">
              <FiArrowLeft /> Back
            </button>
            <button onClick={() => setStep(4)} disabled={!selectedTime} className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
              Confirm <FiArrowRight />
            </button>
          </div>
        </div>
      )}

      {step === 4 && !bookingResult && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Confirm Appointment</h2>
          <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6 space-y-4">
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Doctor</span><span className="font-medium text-gray-900 dark:text-white">Dr. {doctors.find(d => d.id === selectedDoctor)?.name || 'Doctor'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Date</span><span className="font-medium text-gray-900 dark:text-white">{selectedDate ? format(new Date(selectedDate + 'T00:00:00'), 'EEEE, MMM dd, yyyy') : 'N/A'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Time</span><span className="font-medium text-gray-900 dark:text-white">{selectedTime}</span></div>
          </div>
          <div className="flex justify-between mt-6">
            <button onClick={() => setStep(3)} className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2">
              <FiArrowLeft /> Back
            </button>
            <button onClick={handleBook} disabled={confirming} className="px-8 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 flex items-center gap-2">
              {confirming ? 'Booking...' : 'Book Appointment'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
