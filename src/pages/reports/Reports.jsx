import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { LoadingSpinner, EmptyState, StatCard, Modal } from '../../components/common/CommonComponents';
import toast from 'react-hot-toast';

export default function Reports() {
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('daily');
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [appointments, setAppointments] = useState([]);
  const [payments, setPayments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);

  const clinicId = userProfile?.clinicId;

  const tabs = [
    { id: 'daily', label: 'Daily Appointments' },
    { id: 'revenue', label: 'Revenue' },
    { id: 'doctor', label: 'Doctor-wise' },
    { id: 'medicine', label: 'Medicine Dispensing' },
    { id: 'followup', label: 'Follow-ups' },
  ];

  useEffect(() => {
    fetchReportData();
  }, [activeTab, date]);

  const fetchReportData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      if (activeTab === 'daily' || activeTab === 'doctor') {
        const snap = await getDocs(collection(db, 'appointments'));
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === clinicId && data.date === date) {
            list.push({ id: d.id, ...data });
          }
        });
        setAppointments(list);
      }

      if (activeTab === 'revenue') {
        const snap = await getDocs(collection(db, 'payments'));
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === clinicId && data.date === date) {
            list.push({ id: d.id, ...data });
          }
        });
        setPayments(list);
      }

      if (activeTab === 'medicine' || activeTab === 'followup') {
        const snap = await getDocs(collection(db, 'prescriptions'));
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === clinicId) {
            list.push({ id: d.id, ...data });
          }
        });
        setPrescriptions(list);
      }
    } catch (error) {
      toast.error('Failed to fetch report data');
    }
    setLoading(false);
  };

  const totalRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const doctorStats = appointments.reduce((acc, a) => {
    acc[a.doctorName || 'Unknown'] = (acc[a.doctorName || 'Unknown'] || 0) + 1;
    return acc;
  }, {});

  const statusStats = appointments.reduce((acc, a) => {
    acc[a.status] = (acc[a.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports</h1>
        <div className="flex items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-field w-auto"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="space-y-6">
          {/* Summary Stats */}
          {activeTab === 'daily' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard icon="📅" label="Total" value={appointments.length} color="blue" />
              <StatCard icon="✅" label="Completed" value={statusStats.completed || 0} color="green" />
              <StatCard icon="⏳" label="Waiting" value={statusStats.waiting || 0} color="yellow" />
              <StatCard icon="❌" label="Cancelled" value={statusStats.cancelled || 0} color="red" />
            </div>
          )}

          {activeTab === 'revenue' && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StatCard icon="💰" label="Total Revenue" value={`₹${totalRevenue}`} color="green" />
              <StatCard icon="📊" label="Transactions" value={payments.length} color="blue" />
              <StatCard icon="📈" label="Avg. Payment" value={payments.length ? `₹${Math.round(totalRevenue / payments.length)}` : '₹0'} color="purple" />
            </div>
          )}

          {/* Doctor-wise stats */}
          {activeTab === 'doctor' && Object.keys(doctorStats).length > 0 && (
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Doctor-wise Consultations</h3>
              <div className="space-y-3">
                {Object.entries(doctorStats).map(([doctor, count]) => (
                  <div key={doctor} className="flex items-center justify-between">
                    <span className="text-gray-700 dark:text-gray-300">{doctor}</span>
                    <div className="flex items-center gap-3">
                      <div className="w-48 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${(count / appointments.length) * 100}%` }}
                        />
                      </div>
                      <span className="font-medium text-gray-900 dark:text-white w-8 text-right">{count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Data Table */}
          <div className="card">
            {activeTab === 'daily' && (
              <>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Daily Appointments - {date}</h3>
                {appointments.length === 0 ? (
                  <EmptyState title="No Data" description="No appointments found for this date" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr>
                          <th className="table-header px-4 py-3">Token</th>
                          <th className="table-header px-4 py-3">Patient</th>
                          <th className="table-header px-4 py-3">Doctor</th>
                          <th className="table-header px-4 py-3">Time</th>
                          <th className="table-header px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {appointments.map(apt => (
                          <tr key={apt.id}>
                            <td className="px-4 py-3 text-sm font-medium">{apt.tokenNumber}</td>
                            <td className="px-4 py-3 text-sm">{apt.patientName}</td>
                            <td className="px-4 py-3 text-sm">{apt.doctorName}</td>
                            <td className="px-4 py-3 text-sm">{apt.timeSlot}</td>
                            <td className="px-4 py-3 text-sm">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                apt.status === 'completed' ? 'bg-green-100 text-green-800' :
                                apt.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {apt.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {activeTab === 'revenue' && (
              <>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Revenue Report - {date}</h3>
                {payments.length === 0 ? (
                  <EmptyState title="No Payments" description="No payments recorded for this date" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr>
                          <th className="table-header px-4 py-3">Receipt #</th>
                          <th className="table-header px-4 py-3">Patient</th>
                          <th className="table-header px-4 py-3">Amount</th>
                          <th className="table-header px-4 py-3">Method</th>
                          <th className="table-header px-4 py-3">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {payments.map(p => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 text-sm font-medium">{p.receiptNumber}</td>
                            <td className="px-4 py-3 text-sm">{p.patientName}</td>
                            <td className="px-4 py-3 text-sm font-semibold text-green-600">₹{p.amount}</td>
                            <td className="px-4 py-3 text-sm capitalize">{p.paymentMethod}</td>
                            <td className="px-4 py-3 text-sm">{p.time || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {activeTab === 'medicine' && (
              <>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Medicine Dispensing Report</h3>
                {prescriptions.filter(p => p.medicines?.length > 0).length === 0 ? (
                  <EmptyState title="No Data" description="No prescriptions with medicines found" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr>
                          <th className="table-header px-4 py-3">Date</th>
                          <th className="table-header px-4 py-3">Patient</th>
                          <th className="table-header px-4 py-3">Doctor</th>
                          <th className="table-header px-4 py-3">Medicines</th>
                          <th className="table-header px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {prescriptions.filter(p => p.medicines?.length > 0).slice(0, 50).map(p => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 text-sm">{p.date || '-'}</td>
                            <td className="px-4 py-3 text-sm">{p.patientName}</td>
                            <td className="px-4 py-3 text-sm">{p.doctorName}</td>
                            <td className="px-4 py-3 text-sm">{p.medicines?.length || 0} medicines</td>
                            <td className="px-4 py-3 text-sm">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                p.dispensed ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                              }`}>
                                {p.dispensed ? 'Dispensed' : 'Pending'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {activeTab === 'followup' && (
              <>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Upcoming Follow-ups</h3>
                {prescriptions.filter(p => p.followUpDate).length === 0 ? (
                  <EmptyState title="No Follow-ups" description="No upcoming follow-up appointments" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr>
                          <th className="table-header px-4 py-3">Patient</th>
                          <th className="table-header px-4 py-3">Doctor</th>
                          <th className="table-header px-4 py-3">Follow-up Date</th>
                          <th className="table-header px-4 py-3">Instructions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {prescriptions.filter(p => p.followUpDate).slice(0, 50).map(p => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 text-sm">{p.patientName}</td>
                            <td className="px-4 py-3 text-sm">{p.doctorName}</td>
                            <td className="px-4 py-3 text-sm font-medium">{p.followUpDate}</td>
                            <td className="px-4 py-3 text-sm">{p.followUpInstructions || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
