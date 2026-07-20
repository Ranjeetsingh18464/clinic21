import { useState, useEffect } from 'react';
import {
  collection,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  doc,
  query,
  where,
  orderBy,
  deleteDoc,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { db, secondaryAuth } from '../../firebase';
import toast from 'react-hot-toast';
import {
  Modal,
  LoadingSpinner,
  EmptyState,
  SearchInput,
  ConfirmDialog,
} from '../../components/common/CommonComponents';
import {
  FiPlus,
  FiEye,
  FiEdit2,
  FiTrash2,
  FiX,
  FiCheck,
  FiShield,
} from 'react-icons/fi';
import { formatDate } from '../../utils/constants';

const emptyForm = {
  name: '',
  address: '',
  phone: '',
  email: '',
  adminName: '',
  adminEmail: '',
  adminPassword: '123456',
};

export default function ClinicManagement() {
  const [clinics, setClinics] = useState([]);
  const [filteredClinics, setFilteredClinics] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedClinic, setSelectedClinic] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchClinics();
  }, []);

  useEffect(() => {
    const term = search.toLowerCase();
    setFilteredClinics(
      clinics.filter(
        (c) =>
          c.name?.toLowerCase().includes(term) ||
          c.email?.toLowerCase().includes(term) ||
          c.adminName?.toLowerCase().includes(term)
      )
    );
  }, [search, clinics]);

  const fetchClinics = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'clinics'), orderBy('createdAt', 'desc'))
      );
      const list = [];
      for (const d of snap.docs) {
        const data = d.data();
        let adminName = '';
        if (data.adminId) {
          const adminDoc = await getDoc(doc(db, 'users', data.adminId));
          if (adminDoc.exists()) {
            adminName = adminDoc.data().name || '';
          }
        }
        list.push({ id: d.id, ...data, adminName });
      }
      setClinics(list);
    } catch (error) {
      toast.error('Failed to load clinics');
    }
    setLoading(false);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const clinicData = {
        name: form.name,
        address: form.address,
        phone: form.phone,
        email: form.email,
        isActive: true,
        createdAt: new Date().toISOString(),
      };

      const clinicRef = await addDoc(collection(db, 'clinics'), clinicData);

      const userCredential = await createUserWithEmailAndPassword(
        secondaryAuth,
        form.adminEmail,
        form.adminPassword || '123456'
      );

      await setDoc(doc(db, 'users', userCredential.user.uid), {
        uid: userCredential.user.uid,
        name: form.adminName,
        email: form.adminEmail,
        role: 'admin',
        clinicId: clinicRef.id,
        isActive: true,
        createdAt: new Date().toISOString(),
      });

      await updateDoc(doc(db, 'clinics', clinicRef.id), {
        adminId: userCredential.user.uid,
      });

      toast.success('Clinic and admin account created successfully');
      setShowCreateModal(false);
      setForm(emptyForm);
      fetchClinics();
    } catch (error) {
      toast.error(error.message || 'Failed to create clinic');
    }
    setSaving(false);
  };

  const handleView = (clinic) => {
    setSelectedClinic(clinic);
    setShowViewModal(true);
  };

  const handleToggleActive = async (clinic) => {
    try {
      await updateDoc(doc(db, 'clinics', clinic.id), {
        isActive: !clinic.isActive,
      });
      if (clinic.adminId) {
        const userSnap = await getDocs(collection(db, 'users'));
        for (const u of userSnap.docs) {
          const uData = u.data();
          if (uData.clinicId === clinic.id && uData.role === 'admin') {
            await updateDoc(doc(db, 'users', u.id), {
              isActive: !clinic.isActive,
            });
          }
        }
      }
      toast.success(`Clinic ${clinic.isActive ? 'deactivated' : 'activated'}`);
      fetchClinics();
    } catch (error) {
      toast.error('Failed to update clinic status');
    }
    setShowConfirm(false);
    setSelectedClinic(null);
  };

  const handleAssignAdmin = (clinic) => {
    setSelectedClinic(clinic);
    setForm({ ...emptyForm, adminPassword: '123456' });
    setShowAdminModal(true);
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (selectedClinic.adminId) {
        await updateDoc(doc(db, 'users', selectedClinic.adminId), {
          isActive: false,
        });
      }

      const userCredential = await createUserWithEmailAndPassword(
        secondaryAuth,
        form.adminEmail,
        form.adminPassword || '123456'
      );

      await setDoc(doc(db, 'users', userCredential.user.uid), {
        uid: userCredential.user.uid,
        name: form.adminName,
        email: form.adminEmail,
        role: 'admin',
        clinicId: selectedClinic.id,
        isActive: true,
        createdAt: new Date().toISOString(),
      });

      await updateDoc(doc(db, 'clinics', selectedClinic.id), {
        adminId: userCredential.user.uid,
      });

      toast.success('Admin reassigned successfully');
      setShowAdminModal(false);
      setSelectedClinic(null);
      setForm(emptyForm);
      fetchClinics();
    } catch (error) {
      toast.error(error.message || 'Failed to assign admin');
    }
    setSaving(false);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Clinics</h1>
          <p className="text-gray-500 dark:text-gray-400">Manage all clinics in the system</p>
        </div>
        <button
          onClick={() => { setForm(emptyForm); setShowCreateModal(true); }}
          className="btn-primary flex items-center gap-2"
        >
          <FiPlus /> Create Clinic
        </button>
      </div>

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search clinics by name, email, or admin..."
      />

      <div className="card p-0 overflow-hidden">
        {filteredClinics.length === 0 ? (
          <EmptyState
            icon={<FiShield className="mx-auto text-gray-400" />}
            title="No clinics found"
            description={search ? 'Try a different search term' : 'Create your first clinic to get started'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header px-6 py-3">Name</th>
                  <th className="table-header px-6 py-3">Email</th>
                  <th className="table-header px-6 py-3">Phone</th>
                  <th className="table-header px-6 py-3">Admin</th>
                  <th className="table-header px-6 py-3">Status</th>
                  <th className="table-header px-6 py-3">Created</th>
                  <th className="table-header px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {filteredClinics.map((clinic) => (
                  <tr key={clinic.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white whitespace-nowrap">
                      {clinic.name}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {clinic.email || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {clinic.phone || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {clinic.adminName || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          clinic.isActive
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                        }`}
                      >
                        {clinic.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {clinic.createdAt ? formatDate(clinic.createdAt) : '-'}
                    </td>
                    <td className="px-6 py-4 text-sm whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleView(clinic)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg dark:text-blue-400 dark:hover:bg-blue-900/30"
                          title="View"
                        >
                          <FiEye />
                        </button>
                        <button
                          onClick={() => handleAssignAdmin(clinic)}
                          className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg dark:text-green-400 dark:hover:bg-green-900/30"
                          title="Assign Admin"
                        >
                          <FiShield />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedClinic(clinic);
                            setShowConfirm(true);
                          }}
                          className={`p-1.5 rounded-lg ${
                            clinic.isActive
                              ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30'
                              : 'text-green-600 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-900/30'
                          }`}
                          title={clinic.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {clinic.isActive ? <FiTrash2 /> : <FiCheck />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Clinic Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create Clinic"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Clinic Name *</label>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                className="input-field"
                placeholder="Enter clinic name"
                required
              />
            </div>
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                className="input-field"
                placeholder="clinic@example.com"
              />
            </div>
            <div>
              <label className="label">Phone</label>
              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                className="input-field"
                placeholder="Phone number"
              />
            </div>
            <div>
              <label className="label">Address</label>
              <input
                type="text"
                name="address"
                value={form.address}
                onChange={handleChange}
                className="input-field"
                placeholder="Clinic address"
              />
            </div>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Admin Account</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Admin Name *</label>
                <input
                  type="text"
                  name="adminName"
                  value={form.adminName}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="Admin full name"
                  required
                />
              </div>
              <div>
                <label className="label">Admin Email *</label>
                <input
                  type="email"
                  name="adminEmail"
                  value={form.adminEmail}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="admin@example.com"
                  required
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="label">Admin Password</label>
              <input
                type="text"
                name="adminPassword"
                value={form.adminPassword}
                onChange={handleChange}
                className="input-field"
                placeholder="Minimum 6 characters"
                minLength={6}
                required
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Admin should change password after first login.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Creating...' : 'Create Clinic'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Clinic Modal */}
      <Modal
        isOpen={showViewModal}
        onClose={() => setShowViewModal(false)}
        title="Clinic Details"
      >
        {selectedClinic && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Name</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{selectedClinic.name}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Email</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{selectedClinic.email || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Phone</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{selectedClinic.phone || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Address</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{selectedClinic.address || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Admin</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{selectedClinic.adminName || 'Not assigned'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Status</p>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    selectedClinic.isActive
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                  }`}
                >
                  {selectedClinic.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Created</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedClinic.createdAt ? formatDate(selectedClinic.createdAt) : '-'}
                </p>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button onClick={() => setShowViewModal(false)} className="btn-secondary">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Admin Modal */}
      <Modal
        isOpen={showAdminModal}
        onClose={() => setShowAdminModal(false)}
        title="Assign Admin"
        size="lg"
      >
        <form onSubmit={handleAdminSubmit} className="space-y-4">
          {selectedClinic?.adminId && (
            <p className="text-sm text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 px-3 py-2 rounded-lg">
              This will deactivate the current admin and create a new one.
            </p>
          )}
          <div>
            <label className="label">Admin Name *</label>
            <input
              type="text"
              name="adminName"
              value={form.adminName}
              onChange={handleChange}
              className="input-field"
              placeholder="Admin full name"
              required
            />
          </div>
          <div>
            <label className="label">Admin Email *</label>
            <input
              type="email"
              name="adminEmail"
              value={form.adminEmail}
              onChange={handleChange}
              className="input-field"
              placeholder="admin@example.com"
              required
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              type="text"
              name="adminPassword"
              value={form.adminPassword}
              onChange={handleChange}
              className="input-field"
              placeholder="Minimum 6 characters"
              minLength={6}
              required
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Admin should change password after first login.
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowAdminModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Assigning...' : 'Assign Admin'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={showConfirm}
        onClose={() => { setShowConfirm(false); setSelectedClinic(null); }}
        onConfirm={() => handleToggleActive(selectedClinic)}
        title={selectedClinic?.isActive ? 'Deactivate Clinic' : 'Activate Clinic'}
        message={
          selectedClinic?.isActive
            ? `Are you sure you want to deactivate "${selectedClinic?.name}"? This will also deactivate the associated admin account.`
            : `Are you sure you want to activate "${selectedClinic?.name}"?`
        }
      />
    </div>
  );
}
