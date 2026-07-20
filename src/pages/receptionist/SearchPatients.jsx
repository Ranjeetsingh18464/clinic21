import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, getDocs } from 'firebase/firestore';
import { SearchInput, LoadingSpinner, EmptyState, Modal } from '../../components/common/CommonComponents';
import { QRCodeSVG } from 'qrcode.react';
import { FiPhone, FiUser, FiCalendar, FiFileText } from 'react-icons/fi';
import toast from 'react-hot-toast';

const SearchPatients = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [allPatients, setAllPatients] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [showDetail, setShowDetail] = useState(false);

  useEffect(() => {
    if (!userProfile?.clinicId) return;
    const fetchAll = async () => {
      setLoading(true);
      try {
        const snap = await getDocs(collection(db, 'patients'));
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === userProfile.clinicId) {
            list.push({ id: d.id, ...data });
          }
        });
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setAllPatients(list);
        setResults(list);
      } catch (err) {
        console.error('Fetch patients error:', err);
        toast.error('Failed to load patients');
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [userProfile]);

  const handleSearch = (term) => {
    setSearchTerm(term);
    if (!term.trim()) {
      setResults(allPatients);
      return;
    }
    const lower = term.trim().toLowerCase();
    setResults(
      allPatients.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(lower) ||
          (p.phone || '').includes(term.trim()) ||
          (p.patientId || '').toLowerCase().includes(lower)
      )
    );
  };

  const viewPatient = async (patient) => {
    setSelectedPatient(patient);
    setShowDetail(true);
    setLoadingAppointments(true);
    try {
      const snap = await getDocs(collection(db, 'appointments'));
      const appts = [];
      snap.forEach((doc) => {
        const data = doc.data();
        if (data.patientId === patient.patientId) {
          appts.push({ id: doc.id, ...data });
        }
      });
      appts.sort((a, b) => (a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : 0));
      setAppointments(appts);
    } catch (err) {
      console.error('Error fetching appointments:', err);
      toast.error('Failed to load appointment history');
    } finally {
      setLoadingAppointments(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-96"><LoadingSpinner /></div>;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Search Patients</h1>
      <p className="text-gray-500 dark:text-gray-400">{allPatients.length} patients registered</p>

      <div className="max-w-xl">
        <SearchInput value={searchTerm} onChange={handleSearch} placeholder="Search by name, phone, or patient ID..." />
      </div>

      {results.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {results.map((patient) => (
            <div
              key={patient.id}
              onClick={() => viewPatient(patient)}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                  <FiUser className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-gray-900 dark:text-white truncate">{patient.name}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{patient.patientId}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-1">
                    <FiPhone className="h-3 w-3" /> {patient.phone}
                  </p>
                </div>
                <div className="flex-shrink-0">
                  <QRCodeSVG value={patient.patientId} size={48} />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="No Patients Found" description={searchTerm ? 'No patients match your search.' : 'No patients registered for this clinic yet.'} />
      )}

      <Modal isOpen={showDetail} onClose={() => { setShowDetail(false); setSelectedPatient(null); setAppointments([]); }} title="Patient Details" size="lg">
        {selectedPatient && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <QRCodeSVG value={selectedPatient.patientId} size={80} />
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">{selectedPatient.name}</h3>
                <p className="text-gray-500 dark:text-gray-400">{selectedPatient.patientId}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-gray-500 dark:text-gray-400">Phone: </span><span className="text-gray-900 dark:text-white">{selectedPatient.phone}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Email: </span><span className="text-gray-900 dark:text-white">{selectedPatient.email || '-'}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">DOB: </span><span className="text-gray-900 dark:text-white">{selectedPatient.dob || '-'}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Gender: </span><span className="text-gray-900 dark:text-white">{selectedPatient.gender || '-'}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Blood Group: </span><span className="text-gray-900 dark:text-white">{selectedPatient.bloodGroup || '-'}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Allergies: </span><span className="text-gray-900 dark:text-white">{selectedPatient.allergies || 'None'}</span></div>
              <div className="col-span-2"><span className="text-gray-500 dark:text-gray-400">Address: </span><span className="text-gray-900 dark:text-white">{selectedPatient.address || '-'}</span></div>
              <div className="col-span-2"><span className="text-gray-500 dark:text-gray-400">Emergency Contact: </span><span className="text-gray-900 dark:text-white">{selectedPatient.emergencyContact || '-'}</span></div>
            </div>

            <hr className="border-gray-200 dark:border-gray-700" />

            <h4 className="font-medium text-gray-900 dark:text-white">Appointment History</h4>
            {loadingAppointments ? (
              <LoadingSpinner />
            ) : appointments.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">No appointments found.</p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-2">
                {appointments.map((apt) => (
                  <div key={apt.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg text-sm">
                    <div>
                      <p className="text-gray-900 dark:text-white font-medium">{apt.doctorName}</p>
                      <p className="text-gray-500 dark:text-gray-400">{apt.date} &middot; {apt.timeSlot}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      apt.status === 'completed' ? 'bg-green-100 text-green-800' :
                      apt.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>{apt.status}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button onClick={() => { setShowDetail(false); navigate('/receptionist/appointments'); }} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                <FiCalendar className="h-4 w-4" /> Book Appointment
              </button>
              <button onClick={() => { setShowDetail(false); navigate('/receptionist/search'); }} className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-sm">
                <FiFileText className="h-4 w-4" /> View Prescriptions
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SearchPatients;
