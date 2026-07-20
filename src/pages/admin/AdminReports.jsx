import { useState, useEffect } from 'react';
import { format, subDays, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import {
  collection,
  getDocs,
  orderBy,
} from 'firebase/firestore';
import { LoadingSpinner, EmptyState, StatCard } from '../../components/common/CommonComponents';
import {
  FiCalendar,
  FiDollarSign,
  FiUsers,
  FiUser,
  FiDownload,
  FiFilter,
  FiBarChart2,
} from 'react-icons/fi';

const TABS = [
  { id: 'daily', label: 'Daily Appointments', icon: <FiCalendar className="h-4 w-4" /> },
  { id: 'revenue', label: 'Revenue Report', icon: <FiDollarSign className="h-4 w-4" /> },
  { id: 'doctor', label: 'Doctor-wise Stats', icon: <FiUser className="h-4 w-4" /> },
  { id: 'patient', label: 'Patient Stats', icon: <FiUsers className="h-4 w-4" /> },
];

const AdminReports = () => {
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('daily');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dateFrom, setDateFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));

  const [appointments, setAppointments] = useState([]);
  const [payments, setPayments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [staff, setStaff] = useState([]);

  useEffect(() => {
    if (!userProfile?.clinicId) return;
    fetchAllData();
  }, [userProfile]);

  const fetchAllData = async () => {
    setLoading(true);
    setError('');
    try {
      const clinicId = userProfile.clinicId;

      const apptSnap = await getDocs(collection(db, 'appointments'));
      const apptList = [];
      apptSnap.forEach((d) => apptList.push({ id: d.id, ...d.data() }));
      const filteredApptList = apptList.filter((a) => a.clinicId === clinicId);
      filteredApptList.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
      setAppointments(filteredApptList);

      const paySnap = await getDocs(collection(db, 'payments'));
      const payList = [];
      paySnap.forEach((d) => payList.push({ id: d.id, ...d.data() }));
      const filteredPayList = payList.filter((p) => p.clinicId === clinicId);
      filteredPayList.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
      setPayments(filteredPayList);

      const patSnap = await getDocs(collection(db, 'patients'));
      const patList = [];
      patSnap.forEach((d) => patList.push({ id: d.id, ...d.data() }));
      const filteredPatList = patList.filter((p) => p.clinicId === clinicId);
      setPatients(filteredPatList);

      const staffSnap = await getDocs(collection(db, 'users'));
      const staffList = [];
      staffSnap.forEach((d) => staffList.push({ id: d.id, ...d.data() }));
      const filteredStaffList = staffList.filter((s) => s.clinicId === clinicId);
      setStaff(filteredStaffList);
    } catch (err) {
      console.error('Fetch reports error:', err);
      setError('Failed to load report data.');
    } finally {
      setLoading(false);
    }
  };

  const filterByDateRange = (items, dateField = 'date') => {
    return items.filter((item) => {
      const itemDate = item[dateField];
      if (!itemDate) return false;
      const d = typeof itemDate === 'string' ? itemDate : itemDate;
      return d >= dateFrom && d <= dateTo;
    });
  };

  const getDailyAppointments = () => {
    return filterByDateRange(appointments);
  };

  const getRevenueData = () => {
    const filtered = filterByDateRange(payments);
    const completed = filtered.filter((p) => p.status === 'completed');
    const totalRevenue = completed.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const pendingAmount = filtered
      .filter((p) => p.status === 'pending' || p.status === 'unpaid')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const dailyRevenue = {};
    completed.forEach((p) => {
      const date = typeof p.date === 'string' ? p.date : 'unknown';
      if (!dailyRevenue[date]) {
        dailyRevenue[date] = 0;
      }
      dailyRevenue[date] += Number(p.amount) || 0;
    });

    return { totalRevenue, pendingAmount, completedCount: completed.length, dailyRevenue };
  };

  const getDoctorStats = () => {
    const doctorStaff = staff.filter((s) => s.role === 'doctor');
    const filtered = filterByDateRange(appointments);

    return doctorStaff.map((doc) => {
      const docAppts = filtered.filter(
        (a) => a.doctorId === doc.id || a.doctorName === doc.name
      );
      return {
        doctorId: doc.id,
        name: doc.name,
        specialization: doc.specialization || 'General',
        totalAppointments: docAppts.length,
        completed: docAppts.filter((a) => a.status === 'completed').length,
        cancelled: docAppts.filter((a) => a.status === 'cancelled').length,
        pending: docAppts.filter((a) => a.status === 'pending' || a.status === 'scheduled')
          .length,
      };
    });
  };

  const getPatientStats = () => {
    const totalPatients = patients.length;
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const newPatientsThisMonth = patients.filter((p) => {
      if (!p.createdAt) return false;
      try {
        const created = p.createdAt.toDate ? p.createdAt.toDate() : new Date(p.createdAt);
        const monthStart = startOfMonth(new Date());
        return created >= monthStart;
      } catch {
        return false;
      }
    }).length;

    const maleCount = patients.filter((p) => p.gender?.toLowerCase() === 'male').length;
    const femaleCount = patients.filter((p) => p.gender?.toLowerCase() === 'female').length;
    const otherCount = totalPatients - maleCount - femaleCount;

    const ageGroups = { child: 0, adult: 0, senior: 0 };
    patients.forEach((p) => {
      if (p.dob) {
        try {
          const birth = new Date(p.dob);
          const age = Math.floor((new Date() - birth) / (365.25 * 24 * 60 * 60 * 1000));
          if (age < 18) ageGroups.child++;
          else if (age < 60) ageGroups.adult++;
          else ageGroups.senior++;
        } catch {
          ageGroups.adult++;
        }
      }
    });

    const filteredAppts = filterByDateRange(appointments);
    const uniquePatientIds = new Set(filteredAppts.map((a) => a.patientId).filter(Boolean));

    return {
      totalPatients,
      newPatientsThisMonth,
      genderDistribution: { male: maleCount, female: femaleCount, other: otherCount },
      ageGroups,
      activePatientsCount: uniquePatientIds.size,
    };
  };

  const handleExport = (type) => {
    let data = [];
    let filename = '';

    if (type === 'appointments') {
      data = getDailyAppointments();
      filename = `appointments_${dateFrom}_to_${dateTo}.csv`;
    } else if (type === 'revenue') {
      const rev = getRevenueData();
      data = Object.entries(rev.dailyRevenue).map(([date, amount]) => ({ date, amount }));
      filename = `revenue_${dateFrom}_to_${dateTo}.csv`;
    } else if (type === 'doctor') {
      data = getDoctorStats();
      filename = `doctor_stats_${dateFrom}_to_${dateTo}.csv`;
    } else if (type === 'patients') {
      data = patients.map((p) => ({
        name: p.name,
        phone: p.phone,
        email: p.email,
        gender: p.gender,
        dob: p.dob,
        patientId: p.patientId,
      }));
      filename = `patients_report.csv`;
    }

    if (data.length === 0) {
      alert('No data to export.');
      return;
    }

    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(','),
      ...data.map((row) =>
        headers.map((h) => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const renderTabContent = () => {
    if (error) {
      return (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
          {error}
        </div>
      );
    }

    switch (activeTab) {
      case 'daily':
        return renderDailyReport();
      case 'revenue':
        return renderRevenueReport();
      case 'doctor':
        return renderDoctorReport();
      case 'patient':
        return renderPatientReport();
      default:
        return null;
    }
  };

  const renderDailyReport = () => {
    const dailyAppts = getDailyAppointments();

    const statusCounts = {
      completed: dailyAppts.filter((a) => a.status === 'completed').length,
      pending: dailyAppts.filter((a) => a.status === 'pending' || a.status === 'scheduled').length,
      cancelled: dailyAppts.filter((a) => a.status === 'cancelled').length,
      total: dailyAppts.length,
    };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-sm text-gray-500">Total</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{statusCounts.total}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-sm text-gray-500">Completed</p>
            <p className="text-2xl font-bold text-green-600">{statusCounts.completed}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-sm text-gray-500">Pending</p>
            <p className="text-2xl font-bold text-yellow-600">{statusCounts.pending}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-sm text-gray-500">Cancelled</p>
            <p className="text-2xl font-bold text-red-600">{statusCounts.cancelled}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900">Appointments List</h3>
            <button
              onClick={() => handleExport('appointments')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <FiDownload className="h-4 w-4" />
              Export CSV
            </button>
          </div>
          {dailyAppts.length === 0 ? (
            <div className="p-6">
              <EmptyState message="No appointments found for the selected date range." />
            </div>
          ) : (
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-gray-50">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Date
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Patient
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Doctor
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Time
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {dailyAppts.map((appt) => (
                    <tr key={appt.id} className="hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm text-gray-900">
                        {appt.date ? format(new Date(appt.date), 'MMM dd, yyyy') : 'N/A'}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-700">
                        {appt.patientName || 'N/A'}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-700">
                        {appt.doctorName || 'N/A'}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-700">{appt.time || 'N/A'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            appt.status === 'completed'
                              ? 'bg-green-100 text-green-800'
                              : appt.status === 'cancelled'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          {appt.status || 'pending'}
                        </span>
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

  const renderRevenueReport = () => {
    const revData = getRevenueData();

    const sortedDaily = Object.entries(revData.dailyRevenue)
      .sort(([a], [b]) => a.localeCompare(b));

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <p className="text-sm text-gray-500">Total Revenue</p>
            <p className="text-3xl font-bold text-green-600 mt-1">
              ₹{revData.totalRevenue.toLocaleString()}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <p className="text-sm text-gray-500">Pending Payments</p>
            <p className="text-3xl font-bold text-yellow-600 mt-1">
              ₹{revData.pendingAmount.toLocaleString()}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <p className="text-sm text-gray-500">Completed Transactions</p>
            <p className="text-3xl font-bold text-blue-600 mt-1">{revData.completedCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900">Daily Revenue Breakdown</h3>
            <button
              onClick={() => handleExport('revenue')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <FiDownload className="h-4 w-4" />
              Export CSV
            </button>
          </div>
          {sortedDaily.length === 0 ? (
            <div className="p-6">
              <EmptyState message="No revenue data for the selected date range." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Date
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Revenue
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {sortedDaily.map(([date, amount]) => (
                    <tr key={date} className="hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm text-gray-900">
                        {format(new Date(date), 'MMM dd, yyyy')}
                      </td>
                      <td className="py-3 px-4 text-sm font-medium text-right text-green-600">
                        ₹{amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-50 font-semibold">
                    <td className="py-3 px-4 text-sm text-gray-900">Total</td>
                    <td className="py-3 px-4 text-sm text-right text-green-600">
                      ₹{revData.totalRevenue.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderDoctorReport = () => {
    const doctorStats = getDoctorStats();

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900">Doctor-wise Consultation Count</h3>
            <button
              onClick={() => handleExport('doctor')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <FiDownload className="h-4 w-4" />
              Export CSV
            </button>
          </div>
          {doctorStats.length === 0 ? (
            <div className="p-6">
              <EmptyState message="No doctors found in the system." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Doctor
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Specialization
                    </th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Total
                    </th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Completed
                    </th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Pending
                    </th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase">
                      Cancelled
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {doctorStats.map((doc) => (
                    <tr key={doc.doctorId} className="hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-sm">
                            {doc.name?.charAt(0)?.toUpperCase() || '?'}
                          </div>
                          <span className="text-sm font-medium text-gray-900">{doc.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">{doc.specialization}</td>
                      <td className="py-3 px-4 text-sm font-medium text-center text-gray-900">
                        {doc.totalAppointments}
                      </td>
                      <td className="py-3 px-4 text-sm text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          {doc.completed}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                          {doc.pending}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          {doc.cancelled}
                        </span>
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

  const renderPatientReport = () => {
    const stats = getPatientStats();

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <p className="text-sm text-gray-500">Total Patients</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalPatients}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <p className="text-sm text-gray-500">New This Month</p>
            <p className="text-3xl font-bold text-blue-600 mt-1">{stats.newPatientsThisMonth}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <p className="text-sm text-gray-500">Active (with appointments)</p>
            <p className="text-3xl font-bold text-green-600 mt-1">{stats.activePatientsCount}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-100 p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Gender Distribution</h3>
            <div className="space-y-3">
              {[
                { label: 'Male', count: stats.genderDistribution.male, color: 'bg-blue-500' },
                { label: 'Female', count: stats.genderDistribution.female, color: 'bg-pink-500' },
                { label: 'Other', count: stats.genderDistribution.other, color: 'bg-gray-500' },
              ].map((item) => {
                const percentage =
                  stats.totalPatients > 0
                    ? ((item.count / stats.totalPatients) * 100).toFixed(1)
                    : 0;
                return (
                  <div key={item.label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-700">{item.label}</span>
                      <span className="text-gray-500">
                        {item.count} ({percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div
                        className={`${item.color} h-2 rounded-full transition-all`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Age Groups</h3>
            <div className="space-y-3">
              {[
                { label: 'Children (< 18)', count: stats.ageGroups.child, color: 'bg-yellow-500' },
                { label: 'Adults (18-59)', count: stats.ageGroups.adult, color: 'bg-green-500' },
                { label: 'Seniors (60+)', count: stats.ageGroups.senior, color: 'bg-purple-500' },
              ].map((item) => {
                const percentage =
                  stats.totalPatients > 0
                    ? ((item.count / stats.totalPatients) * 100).toFixed(1)
                    : 0;
                return (
                  <div key={item.label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-700">{item.label}</span>
                      <span className="text-gray-500">
                        {item.count} ({percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div
                        className={`${item.color} h-2 rounded-full transition-all`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900">All Patients</h3>
            <button
              onClick={() => handleExport('patients')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <FiDownload className="h-4 w-4" />
              Export CSV
            </button>
          </div>
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            <table className="w-full">
              <thead className="sticky top-0 bg-gray-50">
                <tr>
                  <th className="text-left py-2 px-4 text-xs font-semibold text-gray-500 uppercase">
                    Name
                  </th>
                  <th className="text-left py-2 px-4 text-xs font-semibold text-gray-500 uppercase">
                    Phone
                  </th>
                  <th className="text-left py-2 px-4 text-xs font-semibold text-gray-500 uppercase">
                    Gender
                  </th>
                  <th className="text-left py-2 px-4 text-xs font-semibold text-gray-500 uppercase">
                    Patient ID
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {patients.slice(0, 20).map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="py-2 px-4 text-sm text-gray-900">{p.name || 'N/A'}</td>
                    <td className="py-2 px-4 text-sm text-gray-600">{p.phone || 'N/A'}</td>
                    <td className="py-2 px-4 text-sm text-gray-600 capitalize">
                      {p.gender || 'N/A'}
                    </td>
                    <td className="py-2 px-4 text-sm text-gray-500 font-mono">
                      {p.patientId || 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">View and analyze your clinic data</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        <div className="flex border-b border-gray-100 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600 bg-blue-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex items-center gap-2">
              <FiFilter className="h-4 w-4 text-gray-400" />
              <span className="text-sm font-medium text-gray-700">Date Range:</span>
            </div>
            <div className="flex gap-3">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              />
              <span className="flex items-center text-gray-400">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              />
            </div>
          </div>

          {renderTabContent()}
        </div>
      </div>
    </div>
  );
};

export default AdminReports;
