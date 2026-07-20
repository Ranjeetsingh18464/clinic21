import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import {
  doc, getDoc, getDocs, collection, addDoc, updateDoc, Timestamp,
} from 'firebase/firestore';
import { LoadingSpinner } from '../../components/common/CommonComponents';
import { INVESTIGATION_TYPES } from '../../utils/constants';
import {
  FiUser, FiFileText, FiSearch, FiActivity, FiEdit3, FiCalendar, FiPrinter,
  FiSave, FiArrowLeft, FiPlus, FiTrash2, FiCheck,
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const TABS = [
  { id: 'complaints', label: 'Complaints & History', icon: FiFileText },
  { id: 'examination', label: 'Examination', icon: FiSearch },
  { id: 'diagnosis', label: 'Diagnosis', icon: FiActivity },
  { id: 'prescription', label: 'Prescription', icon: FiEdit3 },
  { id: 'followup', label: 'Follow-up', icon: FiCalendar },
];

const FREQUENCIES = ['BD', 'TDS', 'QID', 'HS', 'PRN', 'Once daily', 'Twice daily', 'At bedtime'];

const Consultation = () => {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { currentUser, userProfile } = useAuth();
  const printRef = useRef();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [appointment, setAppointment] = useState(null);
  const [patientInfo, setPatientInfo] = useState(null);
  const [pastCount, setPastCount] = useState(0);
  const [activeTab, setActiveTab] = useState('complaints');
  const [medicineSuggestions, setMedicineSuggestions] = useState([]);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    complaints: '',
    history: '',
    examination: '',
    diagnosisItems: [''],
    medicines: [{ name: '', dosage: '', frequency: 'BD', duration: '', instructions: '' }],
    injections: '',
    investigations: {},
    investigationNotes: '',
    followUpDate: '',
    followUpInstructions: '',
    notes: '',
  });

  useEffect(() => {
    if (!appointmentId) return;
    loadAppointment();
    loadMedicineSuggestions();
  }, [appointmentId]);

  const loadAppointment = async () => {
    setLoading(true);
    setError('');
    try {
      const snap = await getDoc(doc(db, 'appointments', appointmentId));
      if (!snap.exists()) {
        setError('Appointment not found.');
        setLoading(false);
        return;
      }
      const data = { id: snap.id, ...snap.data() };
      setAppointment(data);

      if (data.patientId) {
        const patSnap = await getDoc(doc(db, 'patients', data.patientId));
        if (patSnap.exists()) {
          setPatientInfo({ id: patSnap.id, ...patSnap.data() });
        }
        const allAppts = await getDocs(collection(db, 'appointments'));
        let count = 0;
        allAppts.forEach((docSnap) => {
          const d = docSnap.data();
          if (d.patientId === data.patientId && d.doctorId === currentUser.uid) {
            count++;
          }
        });
        setPastCount(count - 1);
      }

      if (data.complaints || data.diagnosis || data.medicines) {
        setForm((prev) => ({
          ...prev,
          complaints: data.complaints || '',
          history: data.history || '',
          examination: data.examination || '',
          diagnosisItems: data.diagnosis?.length ? data.diagnosis : [''],
          medicines: data.medicines?.length
            ? data.medicines
            : [{ name: '', dosage: '', frequency: 'BD', duration: '', instructions: '' }],
          injections: data.injections || '',
          investigations: data.investigations || {},
          investigationNotes: data.investigationNotes || '',
          followUpDate: data.followUpDate || '',
          followUpInstructions: data.followUpInstructions || '',
          notes: data.notes || '',
        }));
      }

      if (data.prescriptionId) {
        const presSnap = await getDoc(doc(db, 'prescriptions', data.prescriptionId));
        if (presSnap.exists()) {
          const pd = presSnap.data();
          setForm({
            complaints: pd.complaints || '',
            history: pd.history || '',
            examination: pd.examination || '',
            diagnosisItems: pd.diagnosis?.length ? pd.diagnosis : [''],
            medicines: pd.medicines?.length
              ? pd.medicines
              : [{ name: '', dosage: '', frequency: 'BD', duration: '', instructions: '' }],
            injections: pd.injections || '',
            investigations: pd.investigations || {},
            investigationNotes: pd.investigationNotes || '',
            followUpDate: pd.followUpDate || '',
            followUpInstructions: pd.followUpInstructions || '',
            notes: pd.notes || '',
          });
        }
      }
    } catch (err) {
      console.error('Error loading appointment:', err);
      setError('Failed to load appointment data.');
    } finally {
      setLoading(false);
    }
  };

  const loadMedicineSuggestions = async () => {
    try {
      const snap = await getDocs(collection(db, 'medicines'));
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      setMedicineSuggestions(list);
    } catch (err) {
      console.error('Error loading medicines:', err);
    }
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const addDiagnosisItem = () => {
    setForm((prev) => ({ ...prev, diagnosisItems: [...prev.diagnosisItems, ''] }));
  };

  const removeDiagnosisItem = (index) => {
    setForm((prev) => ({
      ...prev,
      diagnosisItems: prev.diagnosisItems.filter((_, i) => i !== index),
    }));
  };

  const updateDiagnosisItem = (index, value) => {
    setForm((prev) => ({
      ...prev,
      diagnosisItems: prev.diagnosisItems.map((d, i) => (i === index ? value : d)),
    }));
  };

  const addMedicine = () => {
    setForm((prev) => ({
      ...prev,
      medicines: [...prev.medicines, { name: '', dosage: '', frequency: 'BD', duration: '', instructions: '' }],
    }));
  };

  const removeMedicine = (index) => {
    setForm((prev) => ({
      ...prev,
      medicines: prev.medicines.filter((_, i) => i !== index),
    }));
  };

  const updateMedicine = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m, i) => (i === index ? { ...m, [field]: value } : m)),
    }));
  };

  const toggleInvestigation = (type) => {
    setForm((prev) => ({
      ...prev,
      investigations: { ...prev.investigations, [type]: !prev.investigations[type] },
    }));
  };

  const handleSave = async () => {
    if (!form.complaints.trim()) {
      toast.error('Please enter at least the chief complaint.');
      setActiveTab('complaints');
      return;
    }
    setSaving(true);
    try {
      const prescriptionData = {
        appointmentId,
        patientId: appointment?.patientId || '',
        patientName: appointment?.patientName || '',
        userId: appointment?.userId || '',
        doctorId: currentUser.uid,
        doctorName: userProfile?.name || '',
        clinicId: userProfile?.clinicId || '',
        complaints: form.complaints,
        history: form.history,
        examination: form.examination,
        diagnosis: form.diagnosisItems.filter((d) => d.trim()),
        medicines: form.medicines.filter((m) => m.name.trim()),
        injections: form.injections,
        investigations: form.investigations,
        investigationNotes: form.investigationNotes,
        followUpDate: form.followUpDate || null,
        followUpInstructions: form.followUpInstructions,
        notes: form.notes,
        createdAt: new Date().toISOString(),
      };

      let prescriptionId = appointment?.prescriptionId;
      if (prescriptionId) {
        await updateDoc(doc(db, 'prescriptions', prescriptionId), prescriptionData);
      } else {
        const ref = await addDoc(collection(db, 'prescriptions'), prescriptionData);
        prescriptionId = ref.id;
      }

      const appointmentUpdates = {
        status: 'completed',
        prescriptionId,
        updatedAt: new Date().toISOString(),
      };
      if (form.followUpDate) {
        appointmentUpdates.followUpDate = form.followUpDate;
      }
        await updateDoc(doc(db, 'appointments', appointmentId), appointmentUpdates);

        if (form.injections && form.injections.trim()) {
          await addDoc(collection(db, 'procedures'), {
            patientId: appointment?.patientId || '',
            patientName: appointment?.patientName || '',
            type: 'injection',
            description: form.injections.trim(),
            doctorId: currentUser.uid,
            doctorName: userProfile?.name || '',
            clinicId: userProfile?.clinicId || '',
            date: Timestamp.now().toISOString(),
            completed: false,
            createdBy: currentUser.uid,
            createdAt: new Date().toISOString(),
          });
        }

        toast.success('Prescription saved successfully!');
    } catch (err) {
      console.error('Error saving prescription:', err);
      toast.error('Failed to save prescription.');
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    const content = printRef.current;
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
        .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 16px; }
        .info { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 8px; }
        .section { margin-bottom: 12px; }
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
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 mb-4">{error}</div>
        <button onClick={() => navigate(-1)} className="text-blue-600 hover:text-blue-700 flex items-center gap-1">
          <FiArrowLeft /> Go Back
        </button>
      </div>
    );
  }

  const patient = patientInfo || {};
  const filteredMedicineSuggestions = medicineSuggestions.filter(
    (m) => m.name && form.medicines.every((med) => med.name !== m.name)
  );

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
            <FiArrowLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Consultation</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {appointment?.patientName || 'Patient'} &mdash; Token #{appointment?.tokenNumber || '—'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium"
          >
            <FiPrinter className="h-4 w-4" />
            Print
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors text-sm font-medium"
          >
            {saving ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
            ) : (
              <FiSave className="h-4 w-4" />
            )}
            Save & Complete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <FiUser className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 dark:text-white">
                {patient.name || appointment?.patientName || 'Unknown'}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {patient.age || appointment?.patientAge || '—'} yrs &middot; {patient.gender || appointment?.patientGender || '—'}
              </p>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Phone</span>
              <span className="text-gray-900 dark:text-white">{patient.phone || appointment?.patientPhone || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Token</span>
              <span className="text-gray-900 dark:text-white font-mono">#{appointment?.tokenNumber || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Time Slot</span>
              <span className="text-gray-900 dark:text-white">{appointment?.timeSlot || appointment?.time || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Past Visits</span>
              <span className="text-gray-900 dark:text-white">{Math.max(0, pastCount)}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="flex gap-1 overflow-x-auto bg-gray-100 dark:bg-gray-900 rounded-lg p-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-gray-800 text-blue-600 shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6" ref={printRef}>
            {activeTab === 'complaints' && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Chief Complaints & History</h3>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Chief Complaints *</label>
                  <textarea
                    value={form.complaints}
                    onChange={(e) => updateField('complaints', e.target.value)}
                    rows={4}
                    placeholder="Describe the patient's chief complaints..."
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">History of Present Illness</label>
                  <textarea
                    value={form.history}
                    onChange={(e) => updateField('history', e.target.value)}
                    rows={4}
                    placeholder="Detailed history..."
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {activeTab === 'examination' && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Examination Findings</h3>
                <textarea
                  value={form.examination}
                  onChange={(e) => updateField('examination', e.target.value)}
                  rows={8}
                  placeholder="General examination, vitals, systemic examination findings..."
                  className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            )}

            {activeTab === 'diagnosis' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Diagnosis</h3>
                  <button
                    onClick={addDiagnosisItem}
                    className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
                  >
                    <FiPlus className="h-4 w-4" /> Add More
                  </button>
                </div>
                {form.diagnosisItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => updateDiagnosisItem(idx, e.target.value)}
                      placeholder={`Diagnosis ${idx + 1}`}
                      className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    {form.diagnosisItems.length > 1 && (
                      <button
                        onClick={() => removeDiagnosisItem(idx)}
                        className="p-2 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      >
                        <FiTrash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'prescription' && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Medicines</h3>
                    <button
                      onClick={addMedicine}
                      className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      <FiPlus className="h-4 w-4" /> Add Medicine
                    </button>
                  </div>
                  <div className="space-y-3">
                    {form.medicines.map((med, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                        <div className="lg:col-span-2 relative">
                          <input
                            type="text"
                            value={med.name}
                            onChange={(e) => updateMedicine(idx, 'name', e.target.value)}
                            placeholder="Medicine name"
                            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          />
                          {med.name && filteredMedicineSuggestions.length > 0 && (
                            <div className="absolute z-10 w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg mt-1 max-h-40 overflow-y-auto shadow-lg">
                              {filteredMedicineSuggestions
                                .filter((s) =>
                                  s.name.toLowerCase().includes(med.name.toLowerCase())
                                )
                                .slice(0, 5)
                                .map((s) => (
                                  <button
                                    key={s.id}
                                    onClick={() => updateMedicine(idx, 'name', s.name)}
                                    className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 dark:hover:bg-gray-700 text-gray-900 dark:text-white"
                                  >
                                    {s.name}
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                        <input
                          type="text"
                          value={med.dosage}
                          onChange={(e) => updateMedicine(idx, 'dosage', e.target.value)}
                          placeholder="Dosage (e.g. 500mg)"
                          className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <select
                          value={med.frequency}
                          onChange={(e) => updateMedicine(idx, 'frequency', e.target.value)}
                          className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          {FREQUENCIES.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={med.duration}
                          onChange={(e) => updateMedicine(idx, 'duration', e.target.value)}
                          placeholder="Duration (days)"
                          className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={med.instructions}
                            onChange={(e) => updateMedicine(idx, 'instructions', e.target.value)}
                            placeholder="Instructions"
                            className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          />
                          {form.medicines.length > 1 && (
                            <button
                              onClick={() => removeMedicine(idx)}
                              className="p-2 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            >
                              <FiTrash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Injections / Special Instructions</label>
                  <textarea
                    value={form.injections}
                    onChange={(e) => updateField('injections', e.target.value)}
                    rows={3}
                    placeholder="Injection details or special instructions..."
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Investigations</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {INVESTIGATION_TYPES.map((type) => (
                      <label
                        key={type}
                        className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                          form.investigations[type]
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                            : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={!!form.investigations[type]}
                          onChange={() => toggleInvestigation(type)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm">{type}</span>
                        {form.investigations[type] && <FiCheck className="h-3.5 w-3.5 ml-auto" />}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Investigation Notes</label>
                  <textarea
                    value={form.investigationNotes}
                    onChange={(e) => updateField('investigationNotes', e.target.value)}
                    rows={2}
                    placeholder="Additional notes for investigations..."
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
                  <textarea
                    value={form.notes}
                    onChange={(e) => updateField('notes', e.target.value)}
                    rows={2}
                    placeholder="Any additional notes..."
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {activeTab === 'followup' && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Follow-up</h3>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Next Visit Date</label>
                  <input
                    type="date"
                    value={form.followUpDate}
                    onChange={(e) => updateField('followUpDate', e.target.value)}
                    min={format(new Date(), 'yyyy-MM-dd')}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Follow-up Instructions</label>
                  <textarea
                    value={form.followUpInstructions}
                    onChange={(e) => updateField('followUpInstructions', e.target.value)}
                    rows={3}
                    placeholder="Instructions for follow-up visit..."
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Consultation;
