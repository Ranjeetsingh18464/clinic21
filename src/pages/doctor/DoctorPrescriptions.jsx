import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, getDocs, doc, deleteDoc } from 'firebase/firestore';
import { StatusBadge, LoadingSpinner, EmptyState, Modal, SearchInput } from '../../components/common/CommonComponents';
import { INVESTIGATION_TYPES } from '../../utils/constants';
import { FiFileText, FiPrinter, FiEdit3, FiEye, FiArrowLeft, FiTrash2 } from 'react-icons/fi';
import toast from 'react-hot-toast';

const DoctorPrescriptions = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [prescriptions, setPrescriptions] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    fetchPrescriptions();
  }, [currentUser]);

  const fetchPrescriptions = async () => {
    setLoading(true);
    setError('');
    try {
      const [rxSnap, patientsSnap] = await Promise.all([
        getDocs(collection(db, 'prescriptions')),
        getDocs(collection(db, 'patients')),
      ]);

      const patientMap = {};
      patientsSnap.forEach((docSnap) => {
        const d = docSnap.data();
        patientMap[docSnap.id] = d;
        if (d.patientId) patientMap[d.patientId] = d;
        if (d.userId) patientMap[d.userId] = d;
      });

      const list = [];
      rxSnap.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.doctorId === currentUser.uid) {
          let patientName = data.patientName;
          if (!patientName) {
            const p = patientMap[data.patientId] || patientMap[data.userId];
            patientName = p?.name || p?.patientName || '';
          }
          list.push({ id: docSnap.id, ...data, patientName });
        }
      });
      list.sort((a, b) => (a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : 0));
      setPrescriptions(list);
    } catch (err) {
      console.error('Prescriptions fetch error:', err);
      setError('Failed to load prescriptions.');
    } finally {
      setLoading(false);
    }
  };

  const viewPrescription = (prescription) => {
    setSelectedPrescription(prescription);
    setShowDetail(true);
  };

  const deletePrescription = async (rx) => {
    if (!window.confirm('Are you sure you want to delete this prescription?')) return;
    try {
      await deleteDoc(doc(db, 'prescriptions', rx.id));
      setPrescriptions((prev) => prev.filter((p) => p.id !== rx.id));
      toast.success('Prescription deleted.');
    } catch (err) {
      console.error('Delete error:', err);
      toast.error('Failed to delete prescription.');
    }
  };

  const isToday = (dateStr) => {
    if (!dateStr) return false;
    return format(new Date(dateStr), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
  };

  const filtered = prescriptions.filter((p) => {
    if (!search) return true;
    return (
      (p.patientName || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.complaints || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.diagnosis || []).some((d) => d.toLowerCase().includes(search.toLowerCase()))
    );
  });

  const handlePrint = () => {
    const content = document.getElementById('prescription-detail-print');
    if (!content) return;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html><head><title>Prescription</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; color: #000; }
        h1 { font-size: 18px; margin-bottom: 4px; }
        h2 { font-size: 14px; border-bottom: 1px solid #000; padding-bottom: 4px; margin-top: 16px; }
        p, li { font-size: 13px; margin: 4px 0; }
        ul { padding-left: 20px; }
      </style></head><body>
      ${content.innerHTML}
      </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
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
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/doctor')}
          className="p-2 rounded-lg border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <FiArrowLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Prescriptions</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            View and manage prescriptions you've written
          </p>
        </div>
      </div>

      <div className="max-w-md">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by patient, complaint, or diagnosis..." />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="📝"
          title="No prescriptions found"
          description="You haven't written any prescriptions yet."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((rx) => (
            <div
              key={rx.id}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                    <FiFileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {rx.patientName || 'Unknown Patient'}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {rx.complaints
                        ? rx.complaints.length > 80
                          ? rx.complaints.slice(0, 80) + '...'
                          : rx.complaints
                        : 'No complaints recorded'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-xs text-gray-400 dark:text-gray-500">
                        {rx.createdAt ? format(new Date(rx.createdAt), 'dd MMM yyyy, hh:mm a') : '—'}
                      </span>
                      {rx.diagnosis?.length > 0 && (
                        <span className="text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full">
                          {rx.diagnosis[0]}
                          {rx.diagnosis.length > 1 && ` +${rx.diagnosis.length - 1} more`}
                        </span>
                      )}
                      {rx.medicines?.length > 0 && (
                        <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full">
                          {rx.medicines.length} medicine{rx.medicines.length !== 1 ? 's' : ''}
                        </span>
                      )}
                      {rx.followUpDate && (
                        <span className="text-xs bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 px-2 py-0.5 rounded-full">
                          Follow-up: {format(new Date(rx.followUpDate), 'dd MMM')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-9 sm:ml-0">
                  <button
                    onClick={() => viewPrescription(rx)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 transition-colors"
                  >
                    <FiEye className="h-4 w-4" />
                  </button>
                  {isToday(rx.createdAt) && rx.appointmentId && (
                    <button
                      onClick={() => navigate(`/doctor/consultation/${rx.appointmentId}`)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <FiEdit3 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={() => deletePrescription(rx)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 transition-colors"
                  >
                    <FiTrash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={showDetail} onClose={() => setShowDetail(false)} title="Prescription Details" size="lg">
        {selectedPrescription && (
          <div>
            <div id="prescription-detail-print" className="space-y-4">
              <div className="text-center border-b border-gray-200 dark:border-gray-600 pb-4">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Prescription</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {selectedPrescription.createdAt
                    ? format(new Date(selectedPrescription.createdAt), 'dd MMM yyyy, hh:mm a')
                    : '—'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-500 dark:text-gray-400">Patient:</span>{' '}
                  <span className="font-medium text-gray-900 dark:text-white">
                    {selectedPrescription.patientName || 'Unknown'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400">Doctor:</span>{' '}
                  <span className="font-medium text-gray-900 dark:text-white">
                    Dr. {currentUser?.displayName || '—'}
                  </span>
                </div>
              </div>

              {selectedPrescription.complaints && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Chief Complaints</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{selectedPrescription.complaints}</p>
                </div>
              )}

              {selectedPrescription.history && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">History</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{selectedPrescription.history}</p>
                </div>
              )}

              {selectedPrescription.examination && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Examination</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{selectedPrescription.examination}</p>
                </div>
              )}

              {selectedPrescription.diagnosis?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Diagnosis</h3>
                  <ul className="list-disc list-inside text-sm text-gray-700 dark:text-gray-300">
                    {selectedPrescription.diagnosis.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedPrescription.medicines?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Medicines</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg overflow-hidden">
                      <thead className="bg-gray-50 dark:bg-gray-900/50">
                        <tr>
                          <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400">#</th>
                          <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Medicine</th>
                          <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Dosage</th>
                          <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Frequency</th>
                          <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Duration</th>
                          <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Instructions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                        {selectedPrescription.medicines.map((med, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 text-gray-600 dark:text-gray-300">{i + 1}</td>
                            <td className="py-2 px-3 font-medium text-gray-900 dark:text-white">{med.name}</td>
                            <td className="py-2 px-3 text-gray-600 dark:text-gray-300">{med.dosage}</td>
                            <td className="py-2 px-3 text-gray-600 dark:text-gray-300">{med.frequency}</td>
                            <td className="py-2 px-3 text-gray-600 dark:text-gray-300">{med.duration} days</td>
                            <td className="py-2 px-3 text-gray-600 dark:text-gray-300">{med.instructions}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {selectedPrescription.injections && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Injections / Special Instructions</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{selectedPrescription.injections}</p>
                </div>
              )}

              {selectedPrescription.investigations && Object.keys(selectedPrescription.investigations).some((k) => selectedPrescription.investigations[k]) && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Investigations</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(selectedPrescription.investigations)
                      .filter(([, v]) => v)
                      .map(([key]) => (
                        <span
                          key={key}
                          className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-xs"
                        >
                          {key}
                        </span>
                      ))}
                  </div>
                  {selectedPrescription.investigationNotes && (
                    <p className="text-sm text-gray-700 dark:text-gray-300 mt-1 whitespace-pre-wrap">
                      {selectedPrescription.investigationNotes}
                    </p>
                  )}
                </div>
              )}

              {selectedPrescription.followUpDate && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Follow-up</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300">
                    {format(new Date(selectedPrescription.followUpDate), 'dd MMM yyyy')}
                    {selectedPrescription.followUpInstructions && (
                      <span className="ml-2">&mdash; {selectedPrescription.followUpInstructions}</span>
                    )}
                  </p>
                </div>
              )}

              {selectedPrescription.notes && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Notes</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{selectedPrescription.notes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-gray-200 dark:border-gray-600">
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium"
              >
                <FiPrinter className="h-4 w-4" /> Print
              </button>
              {isToday(selectedPrescription.createdAt) && selectedPrescription.appointmentId && (
                <button
                  onClick={() => {
                    setShowDetail(false);
                    navigate(`/doctor/consultation/${selectedPrescription.appointmentId}`);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                >
                  <FiEdit3 className="h-4 w-4" /> Edit
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DoctorPrescriptions;
