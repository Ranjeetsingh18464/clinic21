import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { StatusBadge, LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { FiCalendar, FiClock, FiActivity, FiCheckCircle, FiRefreshCw, FiUserPlus, FiArrowRight } from 'react-icons/fi';
import toast from 'react-hot-toast';

const DoctorDashboard = () => {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [error, setError] = useState('');

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    setError('');

    const unsub = onSnapshot(collection(db, 'appointments'), (snap) => {
      try {
        const allAppts = [];
        const fuList = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.doctorId === currentUser.uid && data.date === todayStr) {
            allAppts.push({ id: docSnap.id, ...data });
          }
          if (data.doctorId === currentUser.uid && data.followUpDate >= todayStr && data.status === 'completed') {
            fuList.push({ id: docSnap.id, ...data });
          }
        });
        allAppts.sort((a, b) => (a.tokenNumber || 0) - (b.tokenNumber || 0));
        setAppointments(allAppts);
        fuList.sort((a, b) => (a.followUpDate > b.followUpDate ? 1 : a.followUpDate < b.followUpDate ? -1 : 0));
        setFollowUps(fuList.slice(0, 5));
      } catch (err) {
        console.error('Dashboard error:', err);
        setError('Failed to load dashboard data.');
      } finally {
        setLoading(false);
      }
    }, (err) => {
      console.error('Snapshot error:', err);
      setError('Failed to load dashboard data.');
      setLoading(false);
    });

    return () => unsub();
  }, [currentUser, todayStr]);

  const callNextPatient = async () => {
    const nextPatient = appointments.find((a) => a.status === 'waiting');
    if (!nextPatient) {
      toast.error('No waiting patients in queue.');
      return;
    }
    try {
      await updateDoc(doc(db, 'appointments', nextPatient.id), { status: 'called' });
      setAppointments((prev) =>
        prev.map((a) => (a.id === nextPatient.id ? { ...a, status: 'called' } : a))
      );
      toast.success(`Called: ${nextPatient.patientName || 'Patient'} (Token #${nextPatient.tokenNumber})`);
    } catch (err) {
      console.error('Error calling patient:', err);
      toast.error('Failed to call patient.');
    }
  };

  const stats = {
    total: appointments.length,
    waiting: appointments.filter((a) => a.status === 'waiting').length,
    inConsultation: appointments.filter((a) => a.status === 'in_consultation').length,
    completed: appointments.filter((a) => a.status === 'completed').length,
    followUps: followUps.length,
  };

  const statCards = [
    { label: "Today's Appointments", value: stats.total, icon: <FiCalendar className="h-6 w-6" />, color: 'blue' },
    { label: 'Waiting', value: stats.waiting, icon: <FiClock className="h-6 w-6" />, color: 'yellow' },
    { label: 'In Consultation', value: stats.inConsultation, icon: <FiActivity className="h-6 w-6" />, color: 'purple' },
    { label: 'Completed', value: stats.completed, icon: <FiCheckCircle className="h-6 w-6" />, color: 'green' },
    { label: 'Follow-ups', value: stats.followUps, icon: <FiRefreshCw className="h-6 w-6" />, color: 'orange' },
  ];

  const colorMap = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
    yellow: 'bg-yellow-50 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
    green: 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400',
    orange: 'bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Doctor Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Welcome back, Dr. {userProfile?.name || ''}. Here's your overview for{' '}
            {format(new Date(), 'dd MMM yyyy')}.
          </p>
        </div>
        <button
          onClick={callNextPatient}
          disabled={stats.waiting === 0}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
        >
          <FiUserPlus className="h-5 w-5" />
          Call Next Patient
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            onClick={() => navigate('/doctor/queue')}
            className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 cursor-pointer hover:shadow-md hover:scale-[1.02] transition-all duration-200"
          >
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${colorMap[card.color]}`}>
                {card.icon}
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{card.label}</p>
                <p className="text-xl font-bold text-gray-900 dark:text-white">{card.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Today's Patient Queue</h2>
            <button
              onClick={() => navigate('/doctor/queue')}
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              View All <FiArrowRight className="h-4 w-4" />
            </button>
          </div>
          {appointments.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No appointments today"
                description="You have no appointments scheduled for today."
              />
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-700 max-h-96 overflow-y-auto">
              {appointments.slice(0, 8).map((appt, idx) => (
                <div
                  key={appt.id}
                  className="flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/doctor/consultation/${appt.id}`)}
                >
                  <span className="text-xs font-bold text-white bg-blue-500 dark:bg-blue-600 rounded-full w-6 h-6 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900 dark:text-white truncate">
                        {appt.patientName || 'Unknown Patient'}
                      </p>
                      <span className="text-xs text-blue-600 dark:text-blue-400 font-mono shrink-0">
                        #{appt.tokenNumber || '—'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {appt.timeSlot || appt.time || ''}
                    </p>
                  </div>
                  <StatusBadge status={appt.status} />
                </div>
              ))}
              {appointments.length > 8 && (
                <div className="p-3 text-center">
                  <button
                    onClick={() => navigate('/doctor/queue')}
                    className="text-sm text-blue-600 hover:text-blue-700"
                  >
                    +{appointments.length - 8} more patients
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Upcoming Follow-ups</h2>
          </div>
          {followUps.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No follow-ups"
                description="No upcoming follow-up appointments."
              />
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {followUps.map((fu) => (
                <div key={fu.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                  <p className="font-medium text-gray-900 dark:text-white">{fu.patientName || 'Unknown'}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {fu.followUpDate ? format(new Date(fu.followUpDate), 'dd MMM yyyy') : 'No date'}
                  </p>
                  {fu.followUpInstructions && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 truncate">
                      {fu.followUpInstructions}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DoctorDashboard;
