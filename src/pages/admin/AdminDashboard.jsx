import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, getDocs } from 'firebase/firestore';
import { StatusBadge, LoadingSpinner, EmptyState, StatCard } from '../../components/common/CommonComponents';
import { FiUsers, FiUserPlus, FiCalendar, FiDollarSign, FiArrowUp, FiArrowDown } from 'react-icons/fi';

const AdminDashboard = () => {
  const { userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalStaff: 0,
    totalPatients: 0,
    todayAppointments: 0,
    revenue: 0,
  });
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userProfile?.clinicId) return;

    const fetchDashboardData = async () => {
      setLoading(true);
      setError('');
      try {
        const clinicId = userProfile.clinicId;

        let totalStaff = 0;
        let totalPatients = 0;
        let todayAppointments = 0;
        let revenue = 0;
        let recent = [];

        try {
          const staffSnap = await getDocs(collection(db, 'users'));
          staffSnap.forEach((d) => {
            if (d.data().clinicId === clinicId) totalStaff++;
          });
        } catch (e) {
          console.error('Staff query error:', e);
        }

        try {
          const patientsSnap = await getDocs(collection(db, 'patients'));
          patientsSnap.forEach((d) => {
            if (d.data().clinicId === clinicId) totalPatients++;
          });
        } catch (e) {
          console.error('Patients query error:', e);
        }

        try {
          const todayStr = format(new Date(), 'yyyy-MM-dd');
          const apptsSnap = await getDocs(collection(db, 'appointments'));
          apptsSnap.forEach((d) => {
            const data = d.data();
            if (data.clinicId === clinicId && data.date === todayStr) {
              todayAppointments++;
            }
          });
        } catch (e) {
          console.error('Appointments query error:', e);
        }

        try {
          const paymentsSnap = await getDocs(collection(db, 'payments'));
          paymentsSnap.forEach((d) => {
            const data = d.data();
            if (data.clinicId === clinicId && data.status === 'completed') {
              revenue += Number(data.amount) || 0;
            }
          });
        } catch (e) {
          console.error('Payments query error:', e);
        }

        try {
          const recentSnap = await getDocs(collection(db, 'appointments'));
          recentSnap.forEach((d) => {
            const data = d.data();
            if (data.clinicId === clinicId) {
              recent.push({ id: d.id, ...data });
            }
          });
          recent.sort((a, b) => {
            const dateA = a.createdAt || a.date || '';
            const dateB = b.createdAt || b.date || '';
            return dateB > dateA ? 1 : -1;
          });
          recent = recent.slice(0, 10);
        } catch (e) {
          console.error('Recent appointments query error:', e);
        }

        setStats({ totalStaff, totalPatients, todayAppointments, revenue });
        setRecentAppointments(recent);
      } catch (err) {
        console.error('Dashboard fetch error:', err);
        setError('Failed to load dashboard data. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [userProfile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner size="lg" />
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

  const statCards = [
    {
      title: 'Total Staff',
      value: stats.totalStaff,
      icon: <FiUsers className="h-6 w-6" />,
      color: 'bg-blue-500',
      bgColor: 'bg-blue-50',
      change: '+2 this month',
      trend: 'up',
    },
    {
      title: 'Total Patients',
      value: stats.totalPatients,
      icon: <FiUserPlus className="h-6 w-6" />,
      color: 'bg-green-500',
      bgColor: 'bg-green-50',
      change: '+12 this month',
      trend: 'up',
    },
    {
      title: "Today's Appointments",
      value: stats.todayAppointments,
      icon: <FiCalendar className="h-6 w-6" />,
      color: 'bg-yellow-500',
      bgColor: 'bg-yellow-50',
      change: 'View schedule',
      trend: 'up',
    },
    {
      title: 'Total Revenue',
      value: `₹${stats.revenue.toLocaleString()}`,
      icon: <FiDollarSign className="h-6 w-6" />,
      color: 'bg-purple-500',
      bgColor: 'bg-purple-50',
      change: 'All time',
      trend: 'up',
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Welcome back, {userProfile?.name || 'Admin'}. Here's your clinic overview.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, idx) => (
          <div
            key={idx}
            className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{card.title}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{card.value}</p>
                <div className="flex items-center mt-2">
                  {card.trend === 'up' ? (
                    <FiArrowUp className="h-4 w-4 text-green-500 mr-1" />
                  ) : (
                    <FiArrowDown className="h-4 w-4 text-red-500 mr-1" />
                  )}
                  <span className="text-xs text-gray-500 dark:text-gray-400">{card.change}</span>
                </div>
              </div>
              <div className={`${card.bgColor} p-3 rounded-full`}>
                <div className={`${card.color} text-white rounded-full p-2`}>{card.icon}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Appointments</h2>
        </div>
        {recentAppointments.length === 0 ? (
          <div className="p-6">
            <EmptyState message="No recent appointments found." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Patient
                  </th>
                  <th className="text-left py-3 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Doctor
                  </th>
                  <th className="text-left py-3 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="text-left py-3 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Time
                  </th>
                  <th className="text-left py-3 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {recentAppointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-6">
                      <p className="font-medium text-gray-900">{appt.patientName || 'N/A'}</p>
                    </td>
                    <td className="py-4 px-6">
                      <p className="text-gray-600">{appt.doctorName || 'N/A'}</p>
                    </td>
                    <td className="py-4 px-6">
                      <p className="text-gray-600">
                        {appt.date
                          ? format(new Date(appt.date), 'MMM dd, yyyy')
                          : 'N/A'}
                      </p>
                    </td>
                    <td className="py-4 px-6">
                      <p className="text-gray-600">{appt.time || 'N/A'}</p>
                    </td>
                    <td className="py-4 px-6">
                      <StatusBadge status={appt.status || 'pending'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
