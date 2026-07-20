import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import {
  FiCheckCircle,
  FiCircle,
  FiPrinter,
  FiAlertTriangle,
  FiArrowLeft,
  FiPackage,
} from 'react-icons/fi';
import { format } from 'date-fns';
import { db } from '../../firebase';
import { LoadingSpinner, EmptyState, Modal } from '../../components/common/CommonComponents';
import { useAuth } from '../../contexts/AuthContext';

const Dispensing = () => {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRxId = searchParams.get('prescriptionId');

  const [loading, setLoading] = useState(true);
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedRx, setSelectedRx] = useState(null);
  const [dispensedMedicines, setDispensedMedicines] = useState({});
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const printRef = useRef(null);

  useEffect(() => {
    if (!currentUser || !userProfile?.clinicId) return;
    setLoading(true);

    const cid = userProfile.clinicId;
    const unsub = onSnapshot(
      collection(db, 'prescriptions'),
      (snap) => {
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === cid && data.status === 'pending') {
            list.push({ id: d.id, ...data });
          }
        });
        list.sort((a, b) => (a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : 0));
        setPrescriptions(list);

        if (initialRxId) {
          const found = list.find((rx) => rx.id === initialRxId);
          if (found) selectPrescription(found);
        }

        setLoading(false);
      },
      (err) => {
        toast.error('Failed to load prescriptions');
        setLoading(false);
      }
    );

    return () => unsub();
  }, [currentUser, userProfile?.clinicId, initialRxId]);

  const selectPrescription = (rx) => {
    setSelectedRx(rx);
    const dispensed = {};
    (rx.medicines || []).forEach((med, idx) => {
      dispensed[idx] = {
        checked: false,
        quantityDispensed: med.quantity || '',
      };
    });
    setDispensedMedicines(dispensed);
  };

  const toggleMedicine = (idx) => {
    setDispensedMedicines((prev) => ({
      ...prev,
      [idx]: {
        ...prev[idx],
        checked: !prev[idx]?.checked,
      },
    }));
  };

  const updateQuantity = (idx, qty) => {
    setDispensedMedicines((prev) => ({
      ...prev,
      [idx]: {
        ...prev[idx],
        quantityDispensed: qty,
      },
    }));
  };

  const allDispensed =
    selectedRx &&
    selectedRx.medicines &&
    selectedRx.medicines.length > 0 &&
    Object.keys(dispensedMedicines).length === selectedRx.medicines.length &&
    Object.values(dispensedMedicines).every((m) => m.checked);

  const dispensedCount =
    selectedRx && selectedRx.medicines
      ? Object.values(dispensedMedicines).filter((m) => m.checked).length
      : 0;

  const completeDispensing = async () => {
    if (!selectedRx || !allDispensed) return;
    setSubmitting(true);

    try {
      const dispensedAt = new Date().toISOString();
      const dispensedDetails = selectedRx.medicines.map((med, idx) => ({
        name: med.name,
        dosage: med.dosage,
        quantityDispensed: dispensedMedicines[idx]?.quantityDispensed || med.quantity || '',
        dispensedAt,
        dispensedBy: currentUser.uid,
      }));

      await updateDoc(doc(db, 'prescriptions', selectedRx.id), {
        status: 'dispensed',
        dispensedAt,
        dispensedBy: currentUser.uid,
        dispensedMedicines: dispensedDetails,
      });

      toast.success('All medicines dispensed successfully');
      setShowConfirmModal(false);
      setSelectedRx(null);
      setDispensedMedicines({});
    } catch (err) {
      toast.error('Failed to complete dispensing');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;
    const win = window.open('', '_blank');
    win.document.write(`
      <html>
        <head>
          <title>Medicine Instructions - ${selectedRx?.patientName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h2 { margin-bottom: 5px; }
            .info { color: #666; margin-bottom: 15px; font-size: 14px; }
            .medicine { border: 1px solid #ddd; padding: 10px; margin-bottom: 10px; border-radius: 6px; }
            .medicine h3 { margin: 0 0 5px 0; font-size: 15px; }
            .medicine p { margin: 2px 0; font-size: 13px; color: #444; }
            .label { font-weight: bold; }
            .footer { margin-top: 20px; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 10px; }
          </style>
        </head>
        <body>
          <h2>Medicine Label</h2>
          <div class="info">
            <p><strong>Patient:</strong> ${selectedRx?.patientName || 'N/A'}</p>
            <p><strong>Doctor:</strong> Dr. ${selectedRx?.doctorName || 'N/A'}</p>
            <p><strong>Date:</strong> ${format(new Date(), 'MMM d, yyyy h:mm a')}</p>
          </div>
          ${selectedRx?.medicines
            ?.map(
              (med, idx) => `
            <div class="medicine">
              <h3>${med.name}</h3>
              <p><span class="label">Dosage:</span> ${med.dosage || '—'}</p>
              <p><span class="label">Frequency:</span> ${med.frequency || '—'}</p>
              <p><span class="label">Duration:</span> ${med.duration || '—'}</p>
              ${med.instructions ? `<p><span class="label">Instructions:</span> ${med.instructions}</p>` : ''}
              <p><span class="label">Quantity:</span> ${dispensedMedicines[idx]?.quantityDispensed || med.quantity || '—'}</p>
            </div>
          `
            )
            .join('')}
          <div class="footer">
            Dispensed by: ${currentUser?.displayName || 'Compounder'} | ${format(
              new Date(),
              'MMM d, yyyy h:mm a'
            )}
          </div>
        </body>
      </html>
    `);
    win.document.close();
    win.print();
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
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dispense Medicines</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Select a prescription to dispense medicines</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700">
            <h2 className="font-semibold text-gray-900 dark:text-white">Pending Prescriptions</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">{prescriptions.length} prescription(s)</p>
          </div>
          <div className="max-h-[600px] overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
            {prescriptions.length === 0 ? (
              <div className="p-4"><EmptyState title="No pending prescriptions" /></div>
            ) : (
              prescriptions.map((rx) => (
                <button
                  key={rx.id}
                  onClick={() => selectPrescription(rx)}
                  className={`w-full p-4 text-left transition-colors ${
                    selectedRx?.id === rx.id
                      ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-700/50 border-l-4 border-transparent'
                  }`}
                >
                  <p className="font-medium text-gray-900 dark:text-white text-sm truncate">
                    {rx.patientName || 'Unknown Patient'}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
                    Dr. {rx.doctorName} &middot; {rx.medicines?.length || 0} medicine(s)
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                    {rx.createdAt ? format(new Date(rx.createdAt), 'MMM d, h:mm a') : ''}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          {!selectedRx ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-12">
              <EmptyState title="Select a prescription from the list to dispense medicines" />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {selectedRx.patientName}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Dr. {selectedRx.doctorName} &middot;{' '}
                      {selectedRx.createdAt
                        ? format(new Date(selectedRx.createdAt), 'MMM d, yyyy')
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {dispensedCount}/{selectedRx.medicines?.length || 0} dispensed
                    </span>
                    <div className="w-32 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-green-500 rounded-full transition-all duration-300"
                        style={{
                          width: `${
                            selectedRx.medicines?.length
                              ? (dispensedCount / selectedRx.medicines.length) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {selectedRx.medicines?.map((med, idx) => {
                    const isDispensed = dispensedMedicines[idx]?.checked;
                    const isLowStock = med.stock !== undefined && med.stock <= 5;
                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-lg border transition-colors ${
                          isDispensed
                            ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-700'
                            : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            onClick={() => toggleMedicine(idx)}
                            className="mt-1 flex-shrink-0"
                          >
                            {isDispensed ? (
                              <FiCheckCircle className="text-green-600" size={20} />
                            ) : (
                              <FiCircle className="text-gray-300 dark:text-gray-600 hover:text-gray-400" size={20} />
                            )}
                          </button>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p
                                className={`font-medium ${
                                  isDispensed ? 'text-green-800 dark:text-green-300' : 'text-gray-900 dark:text-white'
                                }`}
                              >
                                {med.name}
                              </p>
                              {isLowStock && (
                                <span className="flex items-center gap-1 px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded text-xs">
                                  <FiAlertTriangle size={10} /> Low Stock ({med.stock})
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                              {med.dosage && `${med.dosage}`}
                              {med.frequency && ` • ${med.frequency}`}
                              {med.duration && ` • ${med.duration}`}
                            </p>
                            {med.instructions && (
                              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 italic">
                                {med.instructions}
                              </p>
                            )}
                          </div>
                          <div className="flex-shrink-0 w-32">
                            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Qty</label>
                            <input
                              type="text"
                              value={dispensedMedicines[idx]?.quantityDispensed || ''}
                              onChange={(e) => updateQuantity(idx, e.target.value)}
                              placeholder={med.quantity || 'Qty'}
                              className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-between items-center">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <FiPrinter size={16} /> Print Label
                </button>
                <button
                  onClick={() => setShowConfirmModal(true)}
                  disabled={!allDispensed}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-colors ${
                    allDispensed
                      ? 'bg-green-600 text-white hover:bg-green-700'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  <FiPackage size={16} /> Complete Dispensing
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div ref={printRef} className="hidden">
        {selectedRx && (
          <div>
            <h2>Medicine Instructions</h2>
            <p>Patient: {selectedRx.patientName}</p>
            <p>Doctor: Dr. {selectedRx.doctorName}</p>
            <p>Date: {format(new Date(), 'MMM d, yyyy h:mm a')}</p>
            {selectedRx.medicines?.map((med, idx) => (
              <div key={idx}>
                <h3>{med.name}</h3>
                <p>Dosage: {med.dosage}</p>
                <p>Frequency: {med.frequency}</p>
                <p>Duration: {med.duration}</p>
                <p>Instructions: {med.instructions}</p>
                <p>Qty: {dispensedMedicines[idx]?.quantityDispensed || med.quantity}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {showConfirmModal && (
        <Modal
          isOpen={showConfirmModal}
          onClose={() => setShowConfirmModal(false)}
          title="Confirm Dispensing"
        >
          <div className="space-y-4">
            <p className="text-gray-600 dark:text-gray-300">
              You are about to dispense all medicines for{' '}
              <strong>{selectedRx?.patientName}</strong>. This action cannot be undone.
            </p>
            <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-3 max-h-40 overflow-y-auto">
              {selectedRx?.medicines?.map((med, idx) => (
                <div key={idx} className="flex items-center gap-2 py-1">
                  <FiCheckCircle className="text-green-500" size={14} />
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    {med.name} &mdash; Qty: {dispensedMedicines[idx]?.quantityDispensed || '—'}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={completeDispensing}
                disabled={submitting}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Dispensing...' : 'Confirm & Dispense'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Dispensing;
