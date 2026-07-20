import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import {
  collection,
  getDocs,
  setDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { LoadingSpinner } from '../../components/common/CommonComponents';
import {
  FiSave,
  FiSettings,
  FiClock,
  FiDollarSign,
  FiHome,
  FiInfo,
  FiCheck,
} from 'react-icons/fi';

const AdminSettings = () => {
  const { userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [settingsId, setSettingsId] = useState(null);

  const [formData, setFormData] = useState({
    clinicName: '',
    clinicAddress: '',
    clinicPhone: '',
    clinicEmail: '',
    consultationFee: '',
    timeSlotDuration: '15',
    openingTime: '09:00',
    closingTime: '18:00',
    breakStart: '13:00',
    breakEnd: '14:00',
    appointmentBuffer: '5',
    maxAppointmentsPerSlot: '1',
  });

  useEffect(() => {
    if (!userProfile?.clinicId) return;
    fetchSettings();
  }, [userProfile]);

  const fetchSettings = async () => {
    setLoading(true);
    setError('');
    try {
      const snap = await getDocs(collection(db, 'settings'));
      const matchingDocs = snap.docs.filter((d) => d.data().clinicId === userProfile.clinicId);
      if (matchingDocs.length > 0) {
        const docSnap = matchingDocs[0];
        setSettingsId(docSnap.id);
        const data = docSnap.data();
        setFormData({
          clinicName: data.clinicName || '',
          clinicAddress: data.clinicAddress || '',
          clinicPhone: data.clinicPhone || '',
          clinicEmail: data.clinicEmail || '',
          consultationFee: data.consultationFee?.toString() || '',
          timeSlotDuration: data.timeSlotDuration?.toString() || '15',
          openingTime: data.openingTime || '09:00',
          closingTime: data.closingTime || '18:00',
          breakStart: data.breakStart || '13:00',
          breakEnd: data.breakEnd || '14:00',
          appointmentBuffer: data.appointmentBuffer?.toString() || '5',
          maxAppointmentsPerSlot: data.maxAppointmentsPerSlot?.toString() || '1',
        });
      }
    } catch (err) {
      console.error('Fetch settings error:', err);
      setError('Failed to load settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setSaved(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);

    try {
      const settingsData = {
        clinicId: userProfile.clinicId,
        clinicName: formData.clinicName,
        clinicAddress: formData.clinicAddress,
        clinicPhone: formData.clinicPhone,
        clinicEmail: formData.clinicEmail,
        consultationFee: Number(formData.consultationFee) || 0,
        timeSlotDuration: Number(formData.timeSlotDuration) || 15,
        openingTime: formData.openingTime,
        closingTime: formData.closingTime,
        breakStart: formData.breakStart,
        breakEnd: formData.breakEnd,
        appointmentBuffer: Number(formData.appointmentBuffer) || 5,
        maxAppointmentsPerSlot: Number(formData.maxAppointmentsPerSlot) || 1,
        updatedAt: serverTimestamp(),
      };

      if (settingsId) {
        await setDoc(doc(db, 'settings', settingsId), settingsData, { merge: true });
      } else {
        const newDoc = await setDoc(
          doc(collection(db, 'settings')),
          {
            ...settingsData,
            createdAt: serverTimestamp(),
          }
        );
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Save settings error:', err);
      setError('Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Clinic Settings</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Configure your clinic details and preferences</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
          {error}
        </div>
      )}

      {saved && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-700 text-sm flex items-center gap-2">
          <FiCheck className="h-5 w-5" />
          Settings saved successfully!
        </div>
      )}

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
        <FiInfo className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
        <div className="text-sm text-blue-700">
          <p className="font-medium">Clinic ID</p>
          <p className="font-mono mt-1">{userProfile?.clinicId || 'N/A'}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 bg-blue-50 rounded-lg">
                <FiHome className="h-5 w-5 text-blue-600" />
              </div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Clinic Information</h2>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Clinic Name</label>
              <input
                type="text"
                name="clinicName"
                value={formData.clinicName}
                onChange={handleInputChange}
                className="input-field"
                placeholder="Enter clinic name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <textarea
                name="clinicAddress"
                value={formData.clinicAddress}
                onChange={handleInputChange}
                rows={3}
                className="input-field"
                placeholder="Enter clinic address"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="clinicPhone"
                  value={formData.clinicPhone}
                  onChange={handleInputChange}
                  className="input-field"
                  placeholder="Clinic phone"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  name="clinicEmail"
                  value={formData.clinicEmail}
                  onChange={handleInputChange}
                  className="input-field"
                  placeholder="Clinic email"
                />
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-green-50 rounded-lg">
                  <FiDollarSign className="h-5 w-5 text-green-600" />
                </div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Fee Settings</h2>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Default Consultation Fee (₹)
                </label>
                <input
                  type="number"
                  name="consultationFee"
                  value={formData.consultationFee}
                  onChange={handleInputChange}
                  min="0"
                  className="input-field"
                  placeholder="e.g., 500"
                />
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-purple-50 rounded-lg">
                  <FiClock className="h-5 w-5 text-purple-600" />
                </div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Time Slot Settings</h2>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Time Slot Duration (minutes)
                </label>
                <select
                  name="timeSlotDuration"
                  value={formData.timeSlotDuration}
                  onChange={handleInputChange}
                  className="input-field"
                >
                  <option value="10">10 minutes</option>
                  <option value="15">15 minutes</option>
                  <option value="20">20 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">60 minutes</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Opening Time
                  </label>
                  <input
                    type="time"
                    name="openingTime"
                    value={formData.openingTime}
                    onChange={handleInputChange}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Closing Time
                  </label>
                  <input
                    type="time"
                    name="closingTime"
                    value={formData.closingTime}
                    onChange={handleInputChange}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Break Start
                  </label>
                  <input
                    type="time"
                    name="breakStart"
                    value={formData.breakStart}
                    onChange={handleInputChange}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Break End
                  </label>
                  <input
                    type="time"
                    name="breakEnd"
                    value={formData.breakEnd}
                    onChange={handleInputChange}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Buffer Between Slots (min)
                  </label>
                  <input
                    type="number"
                    name="appointmentBuffer"
                    value={formData.appointmentBuffer}
                    onChange={handleInputChange}
                    min="0"
                    max="30"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Max Appointments / Slot
                  </label>
                  <input
                    type="number"
                    name="maxAppointmentsPerSlot"
                    value={formData.maxAppointmentsPerSlot}
                    onChange={handleInputChange}
                    min="1"
                    className="input-field"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 shadow-sm"
          >
            {saving ? (
              <>
                <LoadingSpinner size="sm" />
                Saving...
              </>
            ) : (
              <>
                <FiSave className="h-5 w-5" />
                Save Settings
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminSettings;
