import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { StatusBadge, LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { QRCodeSVG } from 'qrcode.react';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import { FiSearch, FiFilter, FiX, FiPrinter, FiCalendar, FiClock, FiHash, FiUser, FiTrash2, FiRefreshCw, FiChevronDown } from 'react-icons/fi';

export default function MyAppointments() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const printRef = useRef();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [qrModal, setQrModal] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    const load = async () => {
      try {
        let all = [];
        const existingIds = new Set();

        // Query by userId field
        try {
          const snap = await getDocs(collection(db, 'appointments'));
          const allAppts = snap.docs.map(d => ({ id: d.id, ...d.data() }));

          allAppts.filter(a => a.userId === currentUser.uid).forEach(a => {
            if (!existingIds.has(a.id)) { existingIds.add(a.id); all.push(a); }
          });

          allAppts.filter(a => a.patientId === currentUser.uid).forEach(a => {
            if (!existingIds.has(a.id)) { existingIds.add(a.id); all.push(a); }
          });

          const patientSnap = await getDocs(collection(db, 'patients'));
          const patientDoc = patientSnap.docs.find(d => d.data().userId === currentUser.uid);
          if (patientDoc) {
            const patientData = patientDoc.data();
            if (patientData.patientId) {
              allAppts.filter(a => a.patientId === patientData.patientId).forEach(a => {
                if (!existingIds.has(a.id)) { existingIds.add(a.id); all.push(a); }
              });
            }
          }
        } catch { /* may not exist */ }

        all.sort((a, b) => {
          try { return parseISO(b.date) - parseISO(a.date); } catch { return 0; }
        });
        setAppointments(all);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load appointments');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [currentUser]);

  useEffect(() => {
    let result = [...appointments];
    if (statusFilter !== 'all') result = result.filter(a => a.status === statusFilter);
    if (dateFilter) result = result.filter(a => a.date === dateFilter);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(a => (a.doctorName || '').toLowerCase().includes(q) || String(a.tokenNumber).includes(q));
    }
    setFiltered(result);
  }, [appointments, statusFilter, dateFilter, searchQuery]);

  const handleCancel = async (id) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    setCancelling(id);
    try {
      await updateDoc(doc(db, 'appointments', id), { status: 'cancelled' });
      setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: 'cancelled' } : a));
      toast.success('Appointment cancelled');
    } catch (err) {
      toast.error('Failed to cancel');
    } finally {
      setCancelling(null);
    }
  };

  const handlePrint = (appt) => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html><head><title>Appointment Slip</title><style>
        body{font-family:sans-serif;padding:40px;} .header{text-align:center;margin-bottom:30px;} .detail{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee;} .label{color:#666;} .value{font-weight:600;} .qr{text-align:center;margin-top:20px;} .token{font-size:24px;font-weight:bold;text-align:center;color:#2563eb;margin:10px 0;}
      </style></head><body>
        <div class="header"><h1>Appointment Slip</h1><p>Clinic Management System</p></div>
        <div class="token">Token #${appt.tokenNumber}</div>
        <div class="detail"><span class="label">Doctor</span><span class="value">Dr. ${appt.doctorName || 'N/A'}</span></div>
        <div class="detail"><span class="label">Date</span><span class="value">${appt.date ? format(parseISO(appt.date), 'MMM dd, yyyy') : 'N/A'}</span></div>
        <div class="detail"><span class="label">Time</span><span class="value">${appt.time || 'N/A'}</span></div>
        <div class="detail"><span class="label">Status</span><span class="value">${appt.status || 'N/A'}</span></div>
        <div class="qr"><p>Show this at the reception</p></div>
      </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Appointments</h1>
        <button onClick={() => navigate('/patient/book-appointment')} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
          + Book New
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Search by doctor or token..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
            <FiFilter /> Filters <FiChevronDown className={`transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
        </div>
        {showFilters && (
          <div className="flex flex-col sm:flex-row gap-3 mt-3 pt-3 border-t border-gray-100">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">All Status</option>
              <option value="waiting">Waiting</option>
              <option value="confirmed">Confirmed</option>
              <option value="in-progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            {(statusFilter !== 'all' || dateFilter) && (
              <button onClick={() => { setStatusFilter('all'); setDateFilter(''); }} className="flex items-center gap-1 text-sm text-red-600 hover:underline">
                <FiX /> Clear
              </button>
            )}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon="📭" title="No appointments found" description="Book an appointment to get started" />
      ) : (
        <div className="space-y-4">
          {filtered.map(appt => (
            <div key={appt.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <StatusBadge status={appt.status} />
                    <span className="text-sm text-gray-400">Token #{appt.tokenNumber}</span>
                  </div>
                  <h3 className="font-semibold text-gray-900">Dr. {appt.doctorName || 'Unknown'}</h3>
                  <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-500">
                    <span className="flex items-center gap-1"><FiCalendar /> {appt.date ? format(parseISO(appt.date), 'MMM dd, yyyy') : 'N/A'}</span>
                    <span className="flex items-center gap-1"><FiClock /> {appt.time || 'N/A'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => setQrModal(appt)} className="p-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50" title="QR Code">
                    <FiHash />
                  </button>
                  <button onClick={() => handlePrint(appt)} className="p-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50" title="Print">
                    <FiPrinter />
                  </button>
                  {appt.status === 'waiting' && (
                    <>
                      <button onClick={() => handleCancel(appt.id)} disabled={cancelling === appt.id} className="p-2 border border-red-200 rounded-lg text-red-600 hover:bg-red-50" title="Cancel">
                        <FiTrash2 />
                      </button>
                      <button onClick={() => { handleCancel(appt.id).then(() => navigate('/patient/book-appointment')); }} className="p-2 border border-orange-200 rounded-lg text-orange-600 hover:bg-orange-50" title="Reschedule">
                        <FiRefreshCw />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {qrModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setQrModal(null)}>
          <div className="bg-white rounded-xl p-6 max-w-sm w-full" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Appointment QR Code</h3>
              <button onClick={() => setQrModal(null)} className="text-gray-400 hover:text-gray-600"><FiX size={20} /></button>
            </div>
            <div className="text-center">
              <QRCodeSVG value={`APPT:${qrModal.id}|TOKEN:${qrModal.tokenNumber}|DR:${qrModal.doctorName}|DATE:${qrModal.date}|TIME:${qrModal.time}`} size={200} className="mx-auto" />
              <p className="mt-3 font-medium text-gray-900">Token #{qrModal.tokenNumber}</p>
              <p className="text-sm text-gray-500">Dr. {qrModal.doctorName}</p>
              <p className="text-sm text-gray-500">{qrModal.date ? format(parseISO(qrModal.date), 'MMM dd, yyyy') : 'N/A'} at {qrModal.time}</p>
            </div>
            <button onClick={() => setQrModal(null)} className="w-full mt-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
