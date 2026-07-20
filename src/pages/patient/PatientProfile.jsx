import React, { useState, useEffect } from 'react';
import { doc, updateDoc, getDoc, collection, getDocs } from 'firebase/firestore';
import { updatePassword, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { auth, db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { LoadingSpinner } from '../../components/common/CommonComponents';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FiSave, FiUser, FiMail, FiPhone, FiMapPin, FiDroplet, FiAlertTriangle, FiLock, FiEye, FiEyeOff, FiEdit2 } from 'react-icons/fi';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['Male', 'Female', 'Other'];

export default function PatientProfile() {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [patientDocId, setPatientDocId] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', dob: '', gender: '', address: '', bloodGroup: '', allergies: '' });
  const [passwordForm, setPasswordForm] = useState({ current: '', newPass: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    const load = async () => {
      try {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
          const d = userDoc.data();
          setForm(prev => ({ ...prev, name: d.name || currentUser.displayName || '', email: currentUser.email || d.email || '', phone: d.phone || '', dob: d.dob || '', gender: d.gender || '', address: d.address || '', bloodGroup: d.bloodGroup || '', allergies: d.allergies || '' }));
        } else {
          setForm(prev => ({ ...prev, name: currentUser.displayName || '', email: currentUser.email || '' }));
        }
        const patientsSnap = await getDocs(collection(db, 'patients'));
        const matchedDoc = patientsSnap.docs.find(d => d.data().userId === currentUser.uid);
        if (matchedDoc) {
          setPatientDocId(matchedDoc.id);
          const pd = matchedDoc.data();
          setForm(prev => ({ ...prev, phone: prev.phone || pd.phone || '', dob: prev.dob || pd.dob || '', gender: prev.gender || pd.gender || '', address: prev.address || pd.address || '', bloodGroup: prev.bloodGroup || pd.bloodGroup || '', allergies: prev.allergies || pd.allergies || '' }));
        }
      } catch (err) {
        console.error(err);
        toast.error('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [currentUser]);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), { name: form.name, phone: form.phone, dob: form.dob, gender: form.gender, address: form.address, bloodGroup: form.bloodGroup, allergies: form.allergies });
      if (patientDocId) {
        await updateDoc(doc(db, 'patients', patientDocId), { name: form.name, phone: form.phone, dob: form.dob, gender: form.gender, address: form.address, bloodGroup: form.bloodGroup, allergies: form.allergies });
      }
      toast.success('Profile updated successfully');
      setEditMode(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordForm.newPass !== passwordForm.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordForm.newPass.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setChangingPassword(true);
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, passwordForm.current);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, passwordForm.newPass);
      toast.success('Password changed successfully');
      setPasswordForm({ current: '', newPass: '', confirm: '' });
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/wrong-password') {
        toast.error('Current password is incorrect');
      } else {
        toast.error('Failed to change password');
      }
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">My Profile</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSave} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Personal Information</h2>
              {!editMode ? (
                <button type="button" onClick={() => setEditMode(true)} className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                  <FiEdit2 /> Edit
                </button>
              ) : (
                <button type="button" onClick={() => setEditMode(false)} className="text-sm text-gray-500 hover:underline">Cancel</button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <div className="relative">
                  <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="text" name="name" value={form.name} onChange={handleChange} disabled={!editMode} className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <div className="relative">
                  <FiMail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="email" value={form.email} disabled className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-500" />
                </div>
                <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                <div className="relative">
                  <FiPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="tel" name="phone" value={form.phone} onChange={handleChange} disabled={!editMode} className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                <input type="date" name="dob" value={form.dob} onChange={handleChange} disabled={!editMode} className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                <select name="gender" value={form.gender} onChange={handleChange} disabled={!editMode} className="input-field">
                  <option value="">Select</option>
                  {GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
                <div className="relative">
                  <FiDroplet className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <select name="bloodGroup" value={form.bloodGroup} onChange={handleChange} disabled={!editMode} className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500">
                    <option value="">Select</option>
                    {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                  </select>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                <div className="relative">
                  <FiMapPin className="absolute left-3 top-3 text-gray-400" />
                  <textarea name="address" value={form.address} onChange={handleChange} disabled={!editMode} rows={3} className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500" />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Allergies</label>
                <div className="relative">
                  <FiAlertTriangle className="absolute left-3 top-3 text-gray-400" />
                  <textarea name="allergies" value={form.allergies} onChange={handleChange} disabled={!editMode} rows={2} placeholder="List any known allergies..." className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500" />
                </div>
              </div>
            </div>

            {editMode && (
              <div className="flex justify-end mt-6">
                <button type="submit" disabled={saving} className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50">
                  <FiSave /> {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            )}
          </form>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <FiLock /> Change Password
            </h2>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                <input type={showPassword ? 'text' : 'password'} value={passwordForm.current} onChange={e => setPasswordForm(prev => ({ ...prev, current: e.target.value }))} required className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                <input type={showPassword ? 'text' : 'password'} value={passwordForm.newPass} onChange={e => setPasswordForm(prev => ({ ...prev, newPass: e.target.value }))} required minLength={6} className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                <input type={showPassword ? 'text' : 'password'} value={passwordForm.confirm} onChange={e => setPasswordForm(prev => ({ ...prev, confirm: e.target.value }))} required minLength={6} className="input-field" />
              </div>
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700">
                  {showPassword ? <FiEyeOff /> : <FiEye />} {showPassword ? 'Hide' : 'Show'} passwords
                </button>
                <button type="submit" disabled={changingPassword} className="flex items-center gap-2 px-6 py-2 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors disabled:opacity-50">
                  <FiLock /> {changingPassword ? 'Changing...' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-center">
            <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-blue-600">{form.name ? form.name.charAt(0).toUpperCase() : 'P'}</span>
            </div>
            <h3 className="font-semibold text-gray-900">{form.name || 'Patient'}</h3>
            <p className="text-sm text-gray-500">{form.email}</p>
            {currentUser?.uid && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-400 mb-2">Patient ID</p>
                <p className="text-xs font-mono text-gray-600 break-all">{currentUser.uid}</p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="font-semibold text-gray-900 mb-4 text-center">My QR Code</h3>
            <div className="flex justify-center">
              <QRCodeSVG value={`PATIENT:${currentUser?.uid}|NAME:${form.name}|EMAIL:${form.email}`} size={180} />
            </div>
            <p className="text-xs text-gray-400 text-center mt-3">Show this at the clinic reception</p>
          </div>
        </div>
      </div>
    </div>
  );
}
