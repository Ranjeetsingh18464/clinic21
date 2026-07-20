import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../../firebase';
import { StatCard, LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { FiHome, FiUsers, FiUserPlus } from 'react-icons/fi';
import { formatDate } from '../../utils/constants';

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ clinics: 0, admins: 0, users: 0 });
  const [recentClinics, setRecentClinics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [clinicsSnap, usersSnap, recentSnap] = await Promise.all([
        getDocs(collection(db, 'clinics')),
        getDocs(collection(db, 'users')),
        getDocs(query(collection(db, 'clinics'), orderBy('createdAt', 'desc'), limit(10))),
      ]);

      let adminCount = 0;
      usersSnap.forEach((doc) => {
        if (doc.data().role === 'admin') adminCount++;
      });

      setStats({
        clinics: clinicsSnap.size,
        admins: adminCount,
        users: usersSnap.size,
      });

      const clinics = [];
      recentSnap.forEach((doc) => {
        clinics.push({ id: doc.id, ...doc.data() });
      });
      setRecentClinics(clinics);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
    setLoading(false);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400">Overview of your clinic management system</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard icon={<FiHome />} label="Total Clinics" value={stats.clinics} color="blue" onClick={() => navigate('/super-admin/clinics')} />
        <StatCard icon={<FiUserPlus />} label="Total Admins" value={stats.admins} color="green" onClick={() => navigate('/super-admin/users?role=admin')} />
        <StatCard icon={<FiUsers />} label="Total Users" value={stats.users} color="purple" onClick={() => navigate('/super-admin/users')} />
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Clinics</h2>
        {recentClinics.length === 0 ? (
          <EmptyState
            icon={<FiHome className="mx-auto text-gray-400" />}
            title="No clinics yet"
            description="Clinics will appear here once they are created"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header px-6 py-3">Name</th>
                  <th className="table-header px-6 py-3">Email</th>
                  <th className="table-header px-6 py-3">Admin</th>
                  <th className="table-header px-6 py-3">Status</th>
                  <th className="table-header px-6 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {recentClinics.map((clinic) => (
                  <tr key={clinic.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white whitespace-nowrap">
                      {clinic.name}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {clinic.email || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {clinic.adminName || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          clinic.isActive
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                        }`}
                      >
                        {clinic.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {clinic.createdAt ? formatDate(clinic.createdAt) : '-'}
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
}
