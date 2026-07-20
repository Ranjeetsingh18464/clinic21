import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import {
  FiCheckCircle,
  FiCircle,
  FiPlus,
  FiPrinter,
  FiArrowLeft,
  FiActivity,
  FiX,
  FiEdit2,
  FiTrash2,
} from 'react-icons/fi';
import { format } from 'date-fns';
import { db } from '../../firebase';
import { LoadingSpinner, EmptyState, Modal } from '../../components/common/CommonComponents';
import { useAuth } from '../../contexts/AuthContext';

const PROCEDURE_TYPES = [
  { value: 'injection', label: 'Injection' },
  { value: 'dressing', label: 'Dressing' },
  { value: 'other', label: 'Other' },
];

const Procedures = () => {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const typeFilter = searchParams.get('type') || '';
  const [loading, setLoading] = useState(true);
  const [procedures, setProcedures] = useState([]);
  const [pendingProcedures, setPendingProcedures] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('pending');

  const getDefaultDateTime = () => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
  };

  const [formData, setFormData] = useState({
    patientId: '',
    patientName: '',
    type: 'injection',
    description: '',
    doctorId: '',
    doctorName: '',
    notes: '',
    ...getDefaultDateTime(),
  });

  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printProcedure, setPrintProcedure] = useState(null);
  const [editingProcedure, setEditingProcedure] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  useEffect(() => {
    if (!currentUser || !userProfile?.clinicId) return;
    setLoading(true);

    const cid = userProfile.clinicId;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const unsubProcedures = onSnapshot(
      collection(db, 'procedures'),
      (snap) => {
        const all = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => d.clinicId === cid);
        all.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
        setProcedures(all);

        const pending = all.filter(
          (p) => !p.completed && new Date(p.date) >= todayStart && new Date(p.date) <= todayEnd
        );
        setPendingProcedures(pending);
        setLoading(false);
      },
      (err) => {
        toast.error('Failed to load procedures');
        setLoading(false);
      }
    );

    return () => unsubProcedures();
  }, [currentUser, userProfile?.clinicId]);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const todayProcedures = procedures.filter(
    (p) => new Date(p.date) >= todayStart && new Date(p.date) <= todayEnd
      && (!typeFilter || p.type === typeFilter)
  );
  const completedToday = todayProcedures.filter((p) => p.completed);
  const upcomingProcedures = procedures.filter((p) => !p.completed && (!typeFilter || p.type === typeFilter));

  const handleFormChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const resetForm = () => {
    setFormData({
      patientId: '',
      patientName: '',
      type: 'injection',
      description: '',
      doctorId: '',
      doctorName: '',
      notes: '',
      ...getDefaultDateTime(),
    });
    setEditingProcedure(null);
    setShowForm(false);
  };

  const addProcedure = async (e) => {
    e.preventDefault();
    if (!formData.patientName.trim()) {
      toast.error('Patient name is required');
      return;
    }
    if (!formData.description.trim()) {
      toast.error('Description is required');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'procedures'), {
        patientId: formData.patientId,
        patientName: formData.patientName.trim(),
        type: formData.type,
        description: formData.description.trim(),
        doctorId: formData.doctorId,
        doctorName: formData.doctorName.trim(),
        notes: formData.notes.trim(),
        clinicId: userProfile?.clinicId,
        date: new Date(`${formData.date}T${formData.time}`).toISOString(),
        completed: false,
        createdBy: currentUser.uid,
        createdAt: new Date().toISOString(),
      });
      toast.success('Procedure added successfully');
      resetForm();
    } catch (err) {
      console.error('Add procedure error:', err);
      toast.error('Failed to add procedure');
    } finally {
      setSubmitting(false);
    }
  };

  const markCompleted = async (proc) => {
    try {
      await updateDoc(doc(db, 'procedures', proc.id), {
        completed: true,
        completedAt: new Date().toISOString(),
        completedBy: currentUser.uid,
      });
      toast.success('Procedure marked as completed');
    } catch (err) {
      toast.error('Failed to update procedure');
    }
  };

  const openPrint = (proc) => {
    setPrintProcedure(proc);
    setShowPrintModal(true);
  };

  const openEdit = (proc) => {
    setEditingProcedure(proc);
    const dt = proc.date ? new Date(proc.date) : new Date();
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    setFormData({
      patientId: proc.patientId || '',
      patientName: proc.patientName || '',
      type: proc.type || 'injection',
      description: proc.description || '',
      doctorId: proc.doctorId || '',
      doctorName: proc.doctorName || '',
      notes: proc.notes || '',
      date: `${yyyy}-${mm}-${dd}`,
      time: `${hh}:${min}`,
    });
    setShowForm(true);
  };

  const updateProcedure = async (e) => {
    e.preventDefault();
    if (!formData.patientName.trim() || !formData.description.trim()) {
      toast.error('Patient name and description are required');
      return;
    }
    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'procedures', editingProcedure.id), {
        patientId: formData.patientId,
        patientName: formData.patientName.trim(),
        type: formData.type,
        description: formData.description.trim(),
        doctorId: formData.doctorId,
        doctorName: formData.doctorName.trim(),
        notes: formData.notes.trim(),
        date: new Date(`${formData.date}T${formData.time}`).toISOString(),
      });
      toast.success('Procedure updated');
      setEditingProcedure(null);
      resetForm();
    } catch (err) {
      console.error('Update procedure error:', err);
      toast.error('Failed to update procedure');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteProcedure = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteDoc(doc(db, 'procedures', deleteConfirm.id));
      toast.success('Procedure deleted');
      setDeleteConfirm(null);
    } catch (err) {
      console.error('Delete procedure error:', err);
      toast.error('Failed to delete procedure');
    }
  };

  const handlePrint = () => {
    if (!printProcedure) return;
    const win = window.open('', '_blank');
    win.document.write(`
      <html>
        <head>
          <title>Procedure Record - ${printProcedure.patientName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h2 { margin-bottom: 5px; }
            .info { color: #666; margin-bottom: 15px; font-size: 14px; }
            .detail { margin: 8px 0; }
            .label { font-weight: bold; color: #333; }
            .value { color: #555; }
            .section { border: 1px solid #ddd; padding: 12px; border-radius: 6px; margin: 10px 0; }
            .footer { margin-top: 20px; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 10px; }
            .badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 12px; }
            .badge-completed { background: #d1fae5; color: #065f46; }
            .badge-pending { background: #fef3c7; color: #92400e; }
          </style>
        </head>
        <body>
          <h2>Procedure Record</h2>
          <div class="info">
            <p>Date: ${format(new Date(printProcedure.date), 'MMMM d, yyyy h:mm a')}</p>
          </div>
          <div class="section">
            <div class="detail">
              <span class="label">Patient:</span>
              <span class="value"> ${printProcedure.patientName || 'N/A'}</span>
            </div>
            <div class="detail">
              <span class="label">Type:</span>
              <span class="value"> ${
                printProcedure.type?.charAt(0).toUpperCase() + printProcedure.type?.slice(1) || 'N/A'
              }</span>
            </div>
            <div class="detail">
              <span class="label">Description:</span>
              <span class="value"> ${printProcedure.description || 'N/A'}</span>
            </div>
            ${printProcedure.doctorName ? `
            <div class="detail">
              <span class="label">Doctor:</span>
              <span class="value"> Dr. ${printProcedure.doctorName}</span>
            </div>
            ` : ''}
            ${printProcedure.notes ? `
            <div class="detail">
              <span class="label">Notes:</span>
              <span class="value"> ${printProcedure.notes}</span>
            </div>
            ` : ''}
            <div class="detail">
              <span class="label">Status:</span>
              <span class="badge ${printProcedure.completed ? 'badge-completed' : 'badge-pending'}">
                ${printProcedure.completed ? 'Completed' : 'Pending'}
              </span>
            </div>
            ${printProcedure.completedAt ? `
            <div class="detail">
              <span class="label">Completed At:</span>
              <span class="value"> ${format(new Date(printProcedure.completedAt), 'MMM d, yyyy h:mm a')}</span>
            </div>
            ` : ''}
          </div>
          <div class="footer">
            Printed by: ${currentUser?.displayName || 'Compounder'} | ${format(new Date(), 'MMM d, yyyy h:mm a')}
          </div>
        </body>
      </html>
    `);
    win.document.close();
    win.print();
    setShowPrintModal(false);
  };

  const getTypeBadge = (type) => {
    switch (type) {
      case 'injection':
        return 'bg-blue-100 text-blue-700';
      case 'dressing':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const displayProcedures =
    activeTab === 'pending'
      ? todayProcedures.filter((p) => !p.completed)
      : activeTab === 'completed'
      ? completedToday
      : upcomingProcedures;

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
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Procedures</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">
              {typeFilter ? `${typeFilter.charAt(0).toUpperCase() + typeFilter.slice(1)}s` : 'Manage injections, dressings, and other procedures'}
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <FiPlus size={18} /> Add Procedure
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          onClick={() => setActiveTab('pending')}
          className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border p-4 text-left transition-all hover:shadow-md hover:scale-[1.02] cursor-pointer ${
            activeTab === 'pending'
              ? 'border-yellow-400 dark:border-yellow-600'
              : 'border-gray-100 dark:border-gray-700'
          }`}
        >
          <p className="text-sm text-gray-500 dark:text-gray-400">Pending Today</p>
          <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
            {todayProcedures.filter((p) => !p.completed).length}
          </p>
        </button>
        <button
          onClick={() => setActiveTab('completed')}
          className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border p-4 text-left transition-all hover:shadow-md hover:scale-[1.02] cursor-pointer ${
            activeTab === 'completed'
              ? 'border-green-400 dark:border-green-600'
              : 'border-gray-100 dark:border-gray-700'
          }`}
        >
          <p className="text-sm text-gray-500 dark:text-gray-400">Completed Today</p>
          <p className="text-2xl font-bold text-green-600 dark:text-green-400">{completedToday.length}</p>
        </button>
        <button
          onClick={() => setActiveTab('upcoming')}
          className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border p-4 text-left transition-all hover:shadow-md hover:scale-[1.02] cursor-pointer ${
            activeTab === 'upcoming'
              ? 'border-blue-400 dark:border-blue-600'
              : 'border-gray-100 dark:border-gray-700'
          }`}
        >
          <p className="text-sm text-gray-500 dark:text-gray-400">All Pending</p>
          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{upcomingProcedures.length}</p>
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="border-b border-gray-100 dark:border-gray-700 flex">
          {[
            { key: 'pending', label: 'Pending Today', count: todayProcedures.filter((p) => !p.completed).length },
            { key: 'completed', label: 'Completed Today', count: completedToday.length },
            { key: 'upcoming', label: 'All Pending', count: upcomingProcedures.length },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                activeTab === tab.key
                  ? 'text-blue-600 dark:text-blue-400 border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                  : 'text-gray-500 dark:text-gray-400 border-transparent hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {displayProcedures.length === 0 ? (
            <div className="p-6"><EmptyState message="No procedures to display" /></div>
          ) : (
            displayProcedures.map((proc) => (
              <div key={proc.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => !proc.completed && markCompleted(proc)}
                      className="mt-0.5 flex-shrink-0"
                    >
                      {proc.completed ? (
                        <FiCheckCircle className="text-green-600" size={20} />
                      ) : (
                        <FiCircle className="text-gray-300 dark:text-gray-600 hover:text-green-500 cursor-pointer" size={20} />
                      )}
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <p
                          className={`font-medium ${
                            proc.completed ? 'text-gray-500 dark:text-gray-400 line-through' : 'text-gray-900 dark:text-white'
                          }`}
                        >
                          {proc.patientName}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getTypeBadge(
                            proc.type
                          )}`}
                        >
                          {proc.type}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-300 mt-0.5">{proc.description}</p>
                      <div className="flex items-center gap-3 mt-1 text-xs text-gray-400 dark:text-gray-500">
                        {proc.doctorName && <span>Dr. {proc.doctorName}</span>}
                        <span>
                          {proc.date ? format(new Date(proc.date), 'MMM d, h:mm a') : '—'}
                        </span>
                        {proc.notes && <span className="italic">{proc.notes}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!proc.completed && (
                      <button
                        onClick={() => markCompleted(proc)}
                        className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                        title="Mark Completed"
                      >
                        <FiCheckCircle size={16} />
                      </button>
                    )}
                    <button
                      onClick={() => openEdit(proc)}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <FiEdit2 size={16} />
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(proc)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <FiTrash2 size={16} />
                    </button>
                    <button
                      onClick={() => openPrint(proc)}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                      title="Print Record"
                    >
                      <FiPrinter size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {showForm && (
        <Modal isOpen={showForm} onClose={resetForm} title={editingProcedure ? 'Edit Procedure' : 'Add Procedure'} size="md">
          <form onSubmit={editingProcedure ? updateProcedure : addProcedure} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Patient Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="patientName"
                value={formData.patientName}
                onChange={handleFormChange}
                placeholder="Enter patient name"
                className="input-field"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleFormChange}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Time <span className="text-red-500">*</span>
                </label>
                <input
                  type="time"
                  name="time"
                  value={formData.time}
                  onChange={handleFormChange}
                  className="input-field"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Procedure Type <span className="text-red-500">*</span>
              </label>
              <select
                name="type"
                value={formData.type}
                onChange={handleFormChange}
                className="input-field"
              >
                {PROCEDURE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleFormChange}
                placeholder="Describe the procedure..."
                rows={3}
                className="input-field resize-none"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Doctor Name</label>
              <input
                type="text"
                name="doctorName"
                value={formData.doctorName}
                onChange={handleFormChange}
                placeholder="Enter doctor name"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <input
                type="text"
                name="notes"
                value={formData.notes}
                onChange={handleFormChange}
                placeholder="Additional notes (optional)"
                className="input-field"
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editingProcedure ? 'Update Procedure' : 'Add Procedure'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showPrintModal && printProcedure && (
        <Modal
          isOpen={showPrintModal}
          onClose={() => setShowPrintModal(false)}
          title="Print Procedure Record"
          size="sm"
        >
          <div className="space-y-4">
            <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Patient</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {printProcedure.patientName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Type</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white capitalize">
                  {printProcedure.type}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Description</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {printProcedure.description}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Date</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {printProcedure.date
                    ? format(new Date(printProcedure.date), 'MMM d, yyyy h:mm a')
                    : '—'}
                </span>
              </div>
              {printProcedure.doctorName && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Doctor</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    Dr. {printProcedure.doctorName}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Status</span>
                <span
                  className={`text-sm font-medium ${
                    printProcedure.completed ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'
                  }`}
                >
                  {printProcedure.completed ? 'Completed' : 'Pending'}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
              <button
                onClick={() => setShowPrintModal(false)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <FiPrinter size={16} /> Print
              </button>
            </div>
          </div>
        </Modal>
      )}

      {deleteConfirm && (
        <Modal
          isOpen={!!deleteConfirm}
          onClose={() => setDeleteConfirm(null)}
          title="Delete Procedure"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-gray-600 dark:text-gray-300">
              Are you sure you want to delete the procedure for <strong>{deleteConfirm.patientName}</strong>?
            </p>
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={deleteProcedure}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                <FiTrash2 size={16} /> Delete
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Procedures;
