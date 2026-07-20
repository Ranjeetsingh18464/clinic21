import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { StatusBadge, LoadingSpinner, EmptyState, StatCard } from '../../components/common/CommonComponents';
import { format, isAfter, parseISO } from 'date-fns';
import { FiCalendar, FiClock, FiCheckCircle, FiFileText, FiPlus, FiAlertCircle } from 'react-icons/fi';

export default function PatientDashboard() {
  const { currentUser, userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, upcoming: 0, completed: 0, prescriptions: 0 });
  const [upcomingAppointments, setUpcomingAppointments] = useState([]);
  const [recentPrescriptions, setRecentPrescriptions] = useState([]);
  const [followUpReminders, setFollowUpReminders] = useState([]);

  const patientName = userProfile?.name || currentUser?.displayName || 'Patient';

  useEffect(() => {
    if (!currentUser) return;
    const fetchData = async () => {
      try {
        const appointmentsRef = collection(db, 'appointments');
        let appointments = [];
        const existingIds = new Set();

        try {
          const snap = await getDocs(appointmentsRef);
          const allAppts = snap.docs.map(d => ({ id: d.id, ...d.data() }));

          allAppts.filter(a => a.userId === currentUser.uid).forEach(a => {
            if (!existingIds.has(a.id)) { existingIds.add(a.id); appointments.push(a); }
          });

          allAppts.filter(a => a.patientId === currentUser.uid).forEach(a => {
            if (!existingIds.has(a.id)) { existingIds.add(a.id); appointments.push(a); }
          });

          const patientsSnap = await getDocs(collection(db, 'patients'));
          const patientDoc = patientsSnap.docs.find(d => d.data().userId === currentUser.uid);
          if (patientDoc) {
            const patientData = patientDoc.data();
            if (patientData.patientId) {
              allAppts.filter(a => a.patientId === patientData.patientId).forEach(a => {
                if (!existingIds.has(a.id)) { existingIds.add(a.id); appointments.push(a); }
              });
            }
          }
        } catch { /* may not exist */ }

        // Sort by date descending
        appointments.sort((a, b) => {
          try { return parseISO(b.date) - parseISO(a.date); } catch { return 0; }
        });

        const now = new Date();
        const upcoming = appointments.filter(a => {
          try { return isAfter(parseISO(a.date), now) && a.status !== 'cancelled'; } catch { return false; }
        });
        const completed = appointments.filter(a => a.status === 'completed');

        setStats({ total: appointments.length, upcoming: upcoming.length, completed: completed.length, prescriptions: 0 });
        setUpcomingAppointments(upcoming.slice(0, 5));

        const prescriptionsRef = collection(db, 'prescriptions');
        let prescriptions = [];

        try {
          const rxSnap = await getDocs(prescriptionsRef);
          const allRx = rxSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          const rxIds = new Set();

          allRx.filter(p => p.userId === currentUser.uid).forEach(p => {
            if (!rxIds.has(p.id)) { rxIds.add(p.id); prescriptions.push(p); }
          });

          allRx.filter(p => p.patientId === currentUser.uid).forEach(p => {
            if (!rxIds.has(p.id)) { rxIds.add(p.id); prescriptions.push(p); }
          });

          const patientsSnap = await getDocs(collection(db, 'patients'));
          const patientDoc = patientsSnap.docs.find(d => d.data().userId === currentUser.uid);
          if (patientDoc) {
            const patientData = patientDoc.data();
            if (patientData.patientId) {
              allRx.filter(p => p.patientId === patientData.patientId).forEach(p => {
                if (!rxIds.has(p.id)) { rxIds.add(p.id); prescriptions.push(p); }
              });
            }
          }
        } catch { /* may not exist */ }

        prescriptions.sort((a, b) => {
          try {
            const aTime = a.createdAt?.seconds ? a.createdAt.seconds : 0;
            const bTime = b.createdAt?.seconds ? b.createdAt.seconds : 0;
            return bTime - aTime;
          } catch { return 0; }
        });

        setStats(prev => ({ ...prev, prescriptions: prescriptions.length }));
        setRecentPrescriptions(prescriptions.slice(0, 3));

        const followUps = prescriptions.filter(p => {
          try { return p.followUpDate && isAfter(parseISO(p.followUpDate), now); } catch { return false; }
        });
        setFollowUpReminders(followUps.slice(0, 3));
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [currentUser]);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Patient Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Welcome back, {patientName}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon="📅" label="Total Appointments" value={stats.total} color="blue" />
        <StatCard icon="⏰" label="Upcoming" value={stats.upcoming} color="orange" />
        <StatCard icon="✅" label="Completed" value={stats.completed} color="green" />
        <StatCard icon="📝" label="Prescriptions" value={stats.prescriptions} color="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Upcoming Appointments</h2>
              <Link to="/patient/book" className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
                <FiPlus /> Book Appointment
              </Link>
            </div>
            {upcomingAppointments.length === 0 ? (
              <EmptyState
                icon="📭"
                title="No upcoming appointments"
                description="Book an appointment to get started"
              />
            ) : (
              <div className="space-y-3">
                {upcomingAppointments.map(appt => (
                  <div key={appt.id} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{appt.doctorName || 'Doctor'}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {appt.date ? format(parseISO(appt.date), 'MMM dd, yyyy') : 'N/A'} at {appt.timeSlot || 'N/A'}
                      </p>
                      <p className="text-sm text-gray-400 dark:text-gray-500">Token: {appt.tokenNumber || 'N/A'}</p>
                    </div>
                    <StatusBadge status={appt.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Prescriptions</h2>
            {recentPrescriptions.length === 0 ? (
              <EmptyState
                icon="💊"
                title="No prescriptions yet"
                description="Your prescriptions will appear here"
              />
            ) : (
              <div className="space-y-3">
                {recentPrescriptions.map(rx => (
                  <div key={rx.id} className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{rx.doctorName || 'Doctor'}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {rx.createdAt?.seconds
                            ? format(new Date(rx.createdAt.seconds * 1000), 'MMM dd, yyyy')
                            : rx.date || 'N/A'}
                        </p>
                        {rx.diagnosis && (
                          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{rx.diagnosis}</p>
                        )}
                      </div>
                      <Link to="/patient/prescriptions" className="text-blue-600 dark:text-blue-400 text-sm font-medium hover:underline">
                        View
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <Link to="/patient/book" className="block w-full text-center bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors">
                Book Appointment
              </Link>
              <Link to="/patient/appointments" className="block w-full text-center border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 py-3 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                View Appointments
              </Link>
              <Link to="/patient/prescriptions" className="block w-full text-center border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 py-3 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                View Prescriptions
              </Link>
              <Link to="/patient/profile" className="block w-full text-center border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 py-3 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                Edit Profile
              </Link>
            </div>
          </div>

          {followUpReminders.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <FiAlertCircle className="text-orange-500" /> Follow-up Reminders
              </h2>
              <div className="space-y-3">
                {followUpReminders.map(rx => (
                  <div key={rx.id} className="p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                    <p className="text-sm font-medium text-orange-800 dark:text-orange-300">Dr. {rx.doctorName || 'Doctor'}</p>
                    <p className="text-sm text-orange-600 dark:text-orange-400">
                      Follow-up: {format(parseISO(rx.followUpDate), 'MMM dd, yyyy')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
