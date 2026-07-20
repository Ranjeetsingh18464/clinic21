import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  onSnapshot,
  orderBy,
  doc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import { FiEye, FiCheckCircle, FiFilter, FiX, FiPrinter, FiArrowLeft } from 'react-icons/fi';
import { format } from 'date-fns';
import { db } from '../../firebase';
import { StatusBadge, Modal, LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { useAuth } from '../../contexts/AuthContext';

const PrescriptionList = () => {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [prescriptions, setPrescriptions] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [selectedRx, setSelectedRx] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    dateFrom: '',
    dateTo: '',
  });

  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (!currentUser || !userProfile?.clinicId) return;
    setLoading(true);

    const cid = userProfile.clinicId;
    const unsub = onSnapshot(
      collection(db, 'prescriptions'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((rx) => rx.clinicId === cid);
        list.sort((a, b) => (a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : 0));
        setPrescriptions(list);
        setLoading(false);
      },
      (err) => {
        toast.error('Failed to load prescriptions');
        setLoading(false);
      }
    );

    return () => unsub();
  }, [currentUser, userProfile?.clinicId]);

  useEffect(() => {
    let result = [...prescriptions];

    if (filters.status !== 'all') {
      result = result.filter((rx) => rx.status === filters.status);
    }

    if (filters.search.trim()) {
      const s = filters.search.toLowerCase();
      result = result.filter(
        (rx) =>
          (rx.patientName && rx.patientName.toLowerCase().includes(s)) ||
          (rx.doctorName && rx.doctorName.toLowerCase().includes(s))
      );
    }

    if (filters.dateFrom) {
      const from = new Date(filters.dateFrom);
      from.setHours(0, 0, 0, 0);
      result = result.filter((rx) => rx.createdAt && new Date(rx.createdAt) >= from);
    }

    if (filters.dateTo) {
      const to = new Date(filters.dateTo);
      to.setHours(23, 59, 59, 999);
      result = result.filter((rx) => rx.createdAt && new Date(rx.createdAt) <= to);
    }

    setFiltered(result);
  }, [prescriptions, filters]);

  const markAsDispensed = async (rx) => {
    try {
      await updateDoc(doc(db, 'prescriptions', rx.id), {
        status: 'dispensed',
        dispensedAt: Timestamp.now().toISOString(),
        dispensedBy: currentUser.uid,
      });
      toast.success('Prescription marked as dispensed');
      setShowDetailModal(false);
    } catch (err) {
      toast.error('Failed to update prescription');
    }
  };

  const openDetail = (rx) => {
    setSelectedRx(rx);
    setShowDetailModal(true);
  };

  const clearFilters = () => {
    setFilters({ search: '', status: 'all', dateFrom: '', dateTo: '' });
  };

  const hasActiveFilters = filters.status !== 'all' || filters.search || filters.dateFrom || filters.dateTo;

  const getStatusStyle = (status) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300';
      case 'dispensed':
        return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300';
      case 'completed':
        return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300';
      default:
        return 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300';
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <button
          onClick={() => navigate('/compounder')}
          className="flex items-center gap-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 mb-3"
        >
          <FiArrowLeft size={16} /> Back to Dashboard
        </button>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Prescriptions</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">View and manage all prescriptions</p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="p-4 flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search by patient or doctor..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              className="input-field"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors ${
              hasActiveFilters
                ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
            }`}
          >
            <FiFilter size={16} />
            Filters
            {hasActiveFilters && (
              <span className="ml-1 w-2 h-2 bg-blue-500 rounded-full" />
            )}
          </button>
        </div>

        {showFilters && (
          <div className="p-4 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 rounded-b-xl">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                  className="input-field"
                >
                  <option value="all">All</option>
                  <option value="pending">Pending</option>
                  <option value="dispensed">Dispensed</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">From Date</label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">To Date</label>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                  className="input-field"
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
              >
                <FiX size={14} /> Clear filters
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
        {filtered.length === 0 ? (
          <div className="p-6"><EmptyState message="No prescriptions found" /></div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.map((rx) => (
              <div key={rx.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white truncate">{rx.patientName || 'Unknown'}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                      Dr. {rx.doctorName || 'Unknown'} &middot; {rx.medicines?.length || 0} medicine(s)
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      {rx.createdAt ? format(new Date(rx.createdAt), 'MMM d, yyyy') : '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${getStatusStyle(rx.status)}`}>
                      {rx.status || 'unknown'}
                    </span>
                    <button
                      onClick={() => openDetail(rx)}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                      title="View Details"
                    >
                      <FiEye size={16} />
                    </button>
                    {rx.status === 'pending' && (
                      <button
                        onClick={() => markAsDispensed(rx)}
                        className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                        title="Mark as Dispensed"
                      >
                        <FiCheckCircle size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showDetailModal && selectedRx && (
        <Modal
          isOpen={showDetailModal}
          onClose={() => setShowDetailModal(false)}
          title="Prescription Details"
          size="lg"
        >
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Patient</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedRx.patientName || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Doctor</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  Dr. {selectedRx.doctorName || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Date</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedRx.createdAt
                    ? format(new Date(selectedRx.createdAt), 'MMM d, yyyy h:mm a')
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Status</p>
                <span
                  className={`inline-block px-2 py-1 rounded-full text-xs font-medium capitalize ${getStatusStyle(
                    selectedRx.status
                  )}`}
                >
                  {selectedRx.status || 'unknown'}
                </span>
              </div>
            </div>

            {selectedRx.diagnosis && (
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Diagnosis</p>
                <p className="text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900 p-3 rounded-lg">
                  {selectedRx.diagnosis}
                </p>
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Medicines</h3>
              {selectedRx.medicines && selectedRx.medicines.length > 0 ? (
                <div className="space-y-2">
                  {selectedRx.medicines.map((med, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{med.name}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {med.dosage} &middot; {med.frequency} &middot; {med.duration}
                        </p>
                        {med.instructions && (
                          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1 italic">
                            {med.instructions}
                          </p>
                        )}
                      </div>
                      {med.quantity && (
                        <span className="text-sm text-gray-500 dark:text-gray-400">Qty: {med.quantity}</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 dark:text-gray-500 text-sm">No medicines prescribed</p>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
              <button
                onClick={() => {
                  setShowDetailModal(false);
                  window.print();
                }}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <FiPrinter size={16} /> Print
              </button>
              {selectedRx.status === 'pending' && (
                <button
                  onClick={() => markAsDispensed(selectedRx)}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  <FiCheckCircle size={16} /> Mark Dispensed
                </button>
              )}
              {selectedRx.status === 'pending' && (
                <button
                  onClick={() => {
                    setShowDetailModal(false);
                    navigate(`/compounder/dispensing?prescriptionId=${selectedRx.id}`);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Dispense Now
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default PrescriptionList;
