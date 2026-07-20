import React, { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { StatusBadge, LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FiFileText, FiUser, FiCalendar, FiAlertCircle, FiChevronDown, FiChevronUp, FiPrinter, FiX } from 'react-icons/fi';

export default function MyPrescriptions() {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [prescriptions, setPrescriptions] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    if (!currentUser) return;
    const load = async () => {
      try {
        let all = [];
        const existingIds = new Set();

        try {
          const snap = await getDocs(collection(db, 'prescriptions'));
          const allRx = snap.docs.map(d => ({ id: d.id, ...d.data() }));

          allRx.filter(p => p.userId === currentUser.uid).forEach(p => {
            if (!existingIds.has(p.id)) { existingIds.add(p.id); all.push(p); }
          });

          allRx.filter(p => p.patientId === currentUser.uid).forEach(p => {
            if (!existingIds.has(p.id)) { existingIds.add(p.id); all.push(p); }
          });

          const patientSnap = await getDocs(collection(db, 'patients'));
          const patientDoc = patientSnap.docs.find(d => d.data().userId === currentUser.uid);
          if (patientDoc) {
            const patientData = patientDoc.data();
            if (patientData.patientId) {
              allRx.filter(p => p.patientId === patientData.patientId).forEach(p => {
                if (!existingIds.has(p.id)) { existingIds.add(p.id); all.push(p); }
              });
            }
          }
        } catch { /* may not exist */ }

        all.sort((a, b) => {
          try {
            const aTime = a.createdAt?.seconds || 0;
            const bTime = b.createdAt?.seconds || 0;
            return bTime - aTime;
          } catch { return 0; }
        });
        setPrescriptions(all);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load prescriptions');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [currentUser]);

  const handlePrint = (rx) => {
    const printWindow = window.open('', '_blank');
    const medicines = rx.medicines || [];
    printWindow.document.write(`
      <html><head><title>Prescription</title><style>
        body{font-family:sans-serif;padding:40px;max-width:800px;margin:0 auto;} .header{text-align:center;margin-bottom:30px;border-bottom:2px solid #333;padding-bottom:20px;} .detail-row{display:flex;justify-content:space-between;padding:6px 0;} .label{color:#666;font-size:14px;} .value{font-weight:600;} table{width:100%;border-collapse:collapse;margin:20px 0;} th,td{border:1px solid #ddd;padding:10px;text-align:left;font-size:14px;} th{background:#f5f5f5;} .instructions{background:#f9f9f9;padding:15px;border-radius:8px;margin-top:20px;} .followup{color:#2563eb;font-weight:600;margin-top:15px;}
      </style></head><body>
        <div class="header"><h1>Medical Prescription</h1><p>Clinic Management System</p></div>
        <div class="detail-row"><span class="label">Patient</span><span class="value">${rx.patientName || 'Patient'}</span></div>
        <div class="detail-row"><span class="label">Doctor</span><span class="value">Dr. ${rx.doctorName || 'N/A'}</span></div>
        <div class="detail-row"><span class="label">Date</span><span class="value">${rx.createdAt?.seconds ? format(new Date(rx.createdAt.seconds * 1000), 'MMM dd, yyyy') : 'N/A'}</span></div>
        ${rx.diagnosis ? `<div class="detail-row"><span class="label">Diagnosis</span><span class="value">${rx.diagnosis}</span></div>` : ''}
        <h3 style="margin-top:25px;">Medications</h3>
        <table><thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead><tbody>
        ${medicines.map(m => `<tr><td>${m.name || ''}</td><td>${m.dosage || ''}</td><td>${m.frequency || ''}</td><td>${m.duration || ''}</td><td>${m.instructions || ''}</td></tr>`).join('')}
        </tbody></table>
        ${rx.instructions ? `<div class="instructions"><strong>General Instructions:</strong><p>${rx.instructions}</p></div>` : ''}
        ${rx.followUpDate ? `<p class="followup">Follow-up Date: ${format(new Date(rx.followUpDate), 'MMM dd, yyyy')}</p>` : ''}
      </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">My Prescriptions</h1>

      {prescriptions.length === 0 ? (
        <EmptyState icon="💊" title="No prescriptions found" description="Your prescriptions will appear here after a consultation" />
      ) : (
        <div className="space-y-4">
          {prescriptions.map(rx => {
            const isExpanded = expandedId === rx.id;
            return (
              <div key={rx.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <button onClick={() => setExpandedId(isExpanded ? null : rx.id)} className="w-full p-5 text-left flex items-center justify-between hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <FiFileText className="text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">Dr. {rx.doctorName || 'Unknown'}</p>
                      <div className="flex items-center gap-3 text-sm text-gray-500 mt-0.5">
                        <span className="flex items-center gap-1"><FiCalendar /> {rx.createdAt?.seconds ? format(new Date(rx.createdAt.seconds * 1000), 'MMM dd, yyyy') : 'N/A'}</span>
                        {rx.diagnosis && <span className="text-gray-400">|</span>}
                        {rx.diagnosis && <span>{rx.diagnosis}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {rx.followUpDate && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full hidden sm:inline">Follow-up: {format(new Date(rx.followUpDate), 'MMM dd')}</span>}
                    {isExpanded ? <FiChevronUp className="text-gray-400" /> : <FiChevronDown className="text-gray-400" />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 border-t border-gray-100">
                    {rx.diagnosis && (
                      <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                        <p className="text-sm font-medium text-gray-700">Diagnosis</p>
                        <p className="text-gray-900">{rx.diagnosis}</p>
                      </div>
                    )}

                    {rx.medicines && rx.medicines.length > 0 && (
                      <div className="mt-4">
                        <h4 className="text-sm font-semibold text-gray-700 mb-3">Medications</h4>
                        <div className="space-y-2">
                          {rx.medicines.map((med, idx) => (
                            <div key={idx} className="p-3 bg-blue-50 rounded-lg">
                              <div className="flex items-start justify-between">
                                <div>
                                  <p className="font-medium text-gray-900">{med.name}</p>
                                  <div className="text-sm text-gray-600 mt-1 space-x-3">
                                    {med.dosage && <span>Dosage: {med.dosage}</span>}
                                    {med.frequency && <span>Frequency: {med.frequency}</span>}
                                    {med.duration && <span>Duration: {med.duration}</span>}
                                  </div>
                                </div>
                              </div>
                              {med.instructions && <p className="text-sm text-gray-500 mt-1 italic">{med.instructions}</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {rx.instructions && (
                      <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <p className="text-sm font-medium text-yellow-800">General Instructions</p>
                        <p className="text-sm text-yellow-700 mt-1">{rx.instructions}</p>
                      </div>
                    )}

                    {rx.followUpDate && (
                      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2">
                        <FiAlertCircle className="text-blue-600" />
                        <p className="text-sm font-medium text-blue-800">Follow-up: {format(new Date(rx.followUpDate), 'EEEE, MMM dd, yyyy')}</p>
                      </div>
                    )}

                    <div className="flex gap-3 mt-4">
                      <button onClick={() => handlePrint(rx)} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors">
                        <FiPrinter /> Print Prescription
                      </button>
                      <button onClick={() => setDetailModal(rx)} className="flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
                        <FiFileText /> Full Details
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {detailModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setDetailModal(null)}>
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Prescription Details</h2>
              <button onClick={() => setDetailModal(null)} className="text-gray-400 hover:text-gray-600"><FiX size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <FiUser className="text-gray-400" />
                <div>
                  <p className="text-sm text-gray-500">Patient</p>
                  <p className="font-medium">{detailModal.patientName || 'Patient'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <FiUser className="text-gray-400" />
                <div>
                  <p className="text-sm text-gray-500">Doctor</p>
                  <p className="font-medium">Dr. {detailModal.doctorName || 'N/A'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <FiCalendar className="text-gray-400" />
                <div>
                  <p className="text-sm text-gray-500">Date</p>
                  <p className="font-medium">{detailModal.createdAt?.seconds ? format(new Date(detailModal.createdAt.seconds * 1000), 'MMM dd, yyyy') : 'N/A'}</p>
                </div>
              </div>
              {detailModal.diagnosis && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-700">Diagnosis</p>
                  <p>{detailModal.diagnosis}</p>
                </div>
              )}
              {detailModal.medicines?.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-700 mb-2">Medications</h4>
                  <table className="w-full text-sm">
                    <thead><tr className="border-b"><th className="text-left py-2">Medicine</th><th className="text-left py-2">Dosage</th><th className="text-left py-2">Frequency</th></tr></thead>
                    <tbody>
                      {detailModal.medicines.map((m, i) => (
                        <tr key={i} className="border-b"><td className="py-2">{m.name}</td><td className="py-2">{m.dosage}</td><td className="py-2">{m.frequency}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {detailModal.followUpDate && <p className="text-blue-600 font-medium">Follow-up: {format(new Date(detailModal.followUpDate), 'MMM dd, yyyy')}</p>}
            </div>
            <div className="sticky bottom-0 bg-white border-t border-gray-100 p-4 flex gap-3">
              <button onClick={() => handlePrint(detailModal)} className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2">
                <FiPrinter /> Print
              </button>
              <button onClick={() => setDetailModal(null)} className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
