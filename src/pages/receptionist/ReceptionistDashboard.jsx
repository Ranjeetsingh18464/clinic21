import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { StatusBadge, LoadingSpinner, EmptyState, StatCard } from '../../components/common/CommonComponents';
import { FiCalendar, FiClock, FiActivity, FiCheckCircle, FiDollarSign, FiUserPlus, FiPlus } from 'react-icons/fi';
import toast from 'react-hot-toast';

const ReceptionistDashboard = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);

  useEffect(() => {
    if (!userProfile?.clinicId) return;

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const unsubscribe = onSnapshot(collection(db, 'appointments'), (snapshot) => {
      const items = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.clinicId === userProfile.clinicId && data.date === todayStr) {
          items.push({ id: doc.id, ...data });
        }
      });
      items.sort((a, b) => (a.tokenNumber || '').localeCompare(b.tokenNumber || ''));
      setAppointments(items);
      setLoading(false);
    }, (err) => {
      console.error('Real-time fetch error:', err);
      toast.error('Failed to load appointments');
      setLoading(false);
    });

    return unsubscribe;
  }, [userProfile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner />
      </div>
    );
  }

  const waiting = appointments.filter((a) => a.status === 'waiting');
  const inConsultation = appointments.filter((a) => a.status === 'in_consultation');
  const completed = appointments.filter((a) => a.status === 'completed');
  const called = appointments.filter((a) => a.status === 'called');

  const todayRevenue = completed.reduce((sum, a) => sum + (Number(a.fee) || 0), 0);

  const queueList = [
    ...called.map((a) => ({ ...a, statusGroup: 'Called' })),
    ...inConsultation.map((a) => ({ ...a, statusGroup: 'In Consultation' })),
    ...waiting.map((a) => ({ ...a, statusGroup: 'Waiting' })),
  ];

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Receptionist Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Welcome back, {userProfile?.name || 'Receptionist'}. Here's today's overview.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={<FiCalendar className="h-6 w-6" />} label="Today's Appointments" value={appointments.length} color="blue" onClick={() => navigate('/receptionist/queue')} />
        <StatCard icon={<FiClock className="h-6 w-6" />} label="Waiting" value={waiting.length} color="yellow" onClick={() => navigate('/receptionist/queue')} />
        <StatCard icon={<FiActivity className="h-6 w-6" />} label="In Consultation" value={inConsultation.length} color="purple" onClick={() => navigate('/receptionist/queue')} />
        <StatCard icon={<FiCheckCircle className="h-6 w-6" />} label="Completed" value={completed.length} color="green" onClick={() => navigate('/receptionist/queue')} />
        <StatCard icon={<FiDollarSign className="h-6 w-6" />} label="Revenue" value={`₹${todayRevenue.toLocaleString()}`} color="green" onClick={() => navigate('/receptionist/payments')} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Live Queue</h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">{queueList.length} in queue</span>
          </div>
          <div className="p-4 max-h-[500px] overflow-y-auto">
            {queueList.length === 0 ? (
              <EmptyState title="Queue Empty" description="No patients in queue right now." />
            ) : (
              <div className="space-y-3">
                {queueList.map((apt, idx) => (
                  <div
                    key={apt.id}
                    className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${
                      apt.status === 'called'
                        ? 'border-blue-300 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-700 animate-pulse'
                        : apt.status === 'in_consultation'
                        ? 'border-purple-300 bg-purple-50 dark:bg-purple-900/20 dark:border-purple-700'
                        : 'border-gray-200 bg-gray-50 dark:bg-gray-700/50 dark:border-gray-600'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-gray-900 dark:text-white w-24 truncate">
                        {apt.tokenNumber}
                      </span>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{apt.patientName}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{apt.doctorName} &middot; {apt.timeSlot}</p>
                      </div>
                    </div>
                    <StatusBadge status={apt.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/receptionist/register')}
                className="w-full flex items-center gap-3 p-3 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-400 transition-colors"
              >
                <FiUserPlus className="h-5 w-5" />
                <span className="font-medium">Register Patient</span>
              </button>
              <button
                onClick={() => navigate('/receptionist/appointments')}
                className="w-full flex items-center gap-3 p-3 rounded-lg bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/40 text-green-700 dark:text-green-400 transition-colors"
              >
                <FiPlus className="h-5 w-5" />
                <span className="font-medium">Book Appointment</span>
              </button>
              <button
                onClick={() => navigate('/receptionist/payments')}
                className="w-full flex items-center gap-3 p-3 rounded-lg bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/20 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-400 transition-colors"
              >
                <FiDollarSign className="h-5 w-5" />
                <span className="font-medium">Collect Payment</span>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Queue Summary</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Waiting</span>
                <span className="font-medium text-yellow-600 dark:text-yellow-400">{waiting.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Called</span>
                <span className="font-medium text-blue-600 dark:text-blue-400">{called.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">In Consultation</span>
                <span className="font-medium text-purple-600 dark:text-purple-400">{inConsultation.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Completed</span>
                <span className="font-medium text-green-600 dark:text-green-400">{completed.length}</span>
              </div>
              <hr className="border-gray-200 dark:border-gray-700" />
              <div className="flex justify-between text-sm font-medium">
                <span className="text-gray-700 dark:text-gray-300">Est. Wait</span>
                <span className="text-gray-900 dark:text-white">{waiting.length * 15} min</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReceptionistDashboard;
