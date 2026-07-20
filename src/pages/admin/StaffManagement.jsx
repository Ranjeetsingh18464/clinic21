import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db, secondaryAuth } from '../../firebase';
import {
  collection,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { StatusBadge, Modal, LoadingSpinner, EmptyState, SearchInput } from '../../components/common/CommonComponents';
import { ROLES } from '../../utils/constants';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiUserCheck,
  FiUserX,
  FiSearch,
  FiX,
  FiCopy,
  FiCheck,
} from 'react-icons/fi';

const ROLES_LIST = [
  { value: 'doctor', label: 'Doctor' },
  { value: 'receptionist', label: 'Receptionist' },
  { value: 'compounder', label: 'Compounder' },
];

const defaultPassword = '123456';

const StaffManagement = () => {
  const { userProfile } = useAuth();
  const [staff, setStaff] = useState([]);
  const [filteredStaff, setFilteredStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'doctor',
    specialization: '',
  });

  useEffect(() => {
    if (!userProfile?.clinicId) return;
    fetchStaff();
  }, [userProfile]);

  useEffect(() => {
    let result = [...staff];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.email?.toLowerCase().includes(q) ||
          s.phone?.includes(q)
      );
    }
    if (roleFilter !== 'all') {
      result = result.filter((s) => s.role === roleFilter);
    }
    setFilteredStaff(result);
  }, [staff, searchQuery, roleFilter]);

  const fetchStaff = async () => {
    setLoading(true);
    setError('');
    try {
      const snap = await getDocs(collection(db, 'users'));
      const list = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data.clinicId === userProfile.clinicId) {
          list.push({ id: d.id, ...data });
        }
      });
      setStaff(list);
    } catch (err) {
      console.error('Fetch staff error:', err);
      setError('Failed to load staff data.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData({ name: '', email: '', phone: '', role: 'doctor', specialization: '' });
    setEditingStaff(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (member) => {
    setEditingStaff(member);
    setFormData({
      name: member.name || '',
      email: member.email || '',
      phone: member.phone || '',
      role: member.role || 'doctor',
      specialization: member.specialization || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (editingStaff) {
        await updateDoc(doc(db, 'users', editingStaff.id), {
          name: formData.name,
          phone: formData.phone,
          role: formData.role,
          specialization: formData.role === 'doctor' ? formData.specialization : '',
          updatedAt: serverTimestamp(),
        });
        setShowModal(false);
        resetForm();
        fetchStaff();
      } else {
        const userCredential = await createUserWithEmailAndPassword(
          secondaryAuth,
          formData.email,
          defaultPassword
        );

        await setDoc(doc(db, 'users', userCredential.user.uid), {
          uid: userCredential.user.uid,
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          role: formData.role,
          specialization: formData.role === 'doctor' ? formData.specialization : '',
          clinicId: userProfile.clinicId,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setCreatedCredentials({
          email: formData.email,
          password: defaultPassword,
          name: formData.name,
          role: formData.role,
        });
        setShowModal(false);
        setShowCredentials(true);
        resetForm();
        fetchStaff();
      }
    } catch (err) {
      console.error('Staff save error:', err);
      if (err.code === 'auth/email-already-in-use') {
        setError('A user with this email already exists.');
      } else {
        setError(err.message || 'Failed to save staff member.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActiveStatus = async (member) => {
    try {
      await updateDoc(doc(db, 'users', member.id), {
        isActive: !member.isActive,
        updatedAt: serverTimestamp(),
      });
      fetchStaff();
    } catch (err) {
      console.error('Toggle status error:', err);
      setError('Failed to update status.');
    }
  };

  const copyCredentials = () => {
    if (createdCredentials) {
      navigator.clipboard.writeText(
        `Name: ${createdCredentials.name}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nRole: ${createdCredentials.role}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const staffByRole = (role) => filteredStaff.filter((s) => s.role === role);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Staff Management</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{staff.length} total staff members</p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
        >
          <FiPlus className="h-5 w-5" />
          Add Staff
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, or phone..."
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input-field"
        >
          <option value="all">All Roles</option>
          {ROLES_LIST.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {filteredStaff.length === 0 ? (
        <EmptyState message="No staff members found." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStaff.map((member) => (
            <div
              key={member.id}
              className={`bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-shadow ${
                member.isActive ? 'border-gray-100' : 'border-red-200 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-12 w-12 rounded-full flex items-center justify-center text-white font-bold text-lg ${
                      member.role === 'doctor'
                        ? 'bg-blue-500'
                        : member.role === 'receptionist'
                        ? 'bg-green-500'
                        : 'bg-purple-500'
                    }`}
                  >
                    {member.name?.charAt(0)?.toUpperCase() || '?'}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{member.name}</h3>
                    <p className="text-sm text-gray-500 capitalize">{member.role}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    member.isActive
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {member.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                <p className="text-sm text-gray-600">
                  <span className="font-medium">Email:</span> {member.email}
                </p>
                <p className="text-sm text-gray-600">
                  <span className="font-medium">Phone:</span> {member.phone || 'N/A'}
                </p>
                {member.role === 'doctor' && member.specialization && (
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Specialization:</span> {member.specialization}
                  </p>
                )}
              </div>

              <div className="mt-4 flex gap-2 border-t border-gray-100 pt-4">
                <button
                  onClick={() => openEditModal(member)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <FiEdit2 className="h-4 w-4" />
                  Edit
                </button>
                <button
                  onClick={() => toggleActiveStatus(member)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                    member.isActive
                      ? 'text-red-600 bg-red-50 hover:bg-red-100'
                      : 'text-green-600 bg-green-50 hover:bg-green-100'
                  }`}
                >
                  {member.isActive ? (
                    <>
                      <FiUserX className="h-4 w-4" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <FiUserCheck className="h-4 w-4" />
                      Activate
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          resetForm();
          setError('');
        }}
        title={editingStaff ? 'Edit Staff Member' : 'Add New Staff Member'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              required
              className="input-field"
              placeholder="Enter full name"
            />
          </div>

          {!editingStaff && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                required
                className="input-field"
                placeholder="Enter email address"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleInputChange}
              className="input-field"
              placeholder="Enter phone number"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role *</label>
            <select
              name="role"
              value={formData.role}
              onChange={handleInputChange}
              required
              className="input-field"
            >
              {ROLES_LIST.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {formData.role === 'doctor' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Specialization</label>
              <input
                type="text"
                name="specialization"
                value={formData.specialization}
                onChange={handleInputChange}
                className="input-field"
                placeholder="e.g., Cardiology, Dermatology"
              />
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => {
                setShowModal(false);
                resetForm();
                setError('');
              }}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingStaff
                ? 'Update Staff'
                : 'Create Staff'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showCredentials}
        onClose={() => {
          setShowCredentials(false);
          setCreatedCredentials(null);
        }}
        title="Staff Account Created Successfully"
      >
        {createdCredentials && (
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-green-800 text-sm font-medium">
                The staff account has been created. Share these credentials with the staff member.
              </p>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 space-y-2">
              <div>
                <span className="text-sm font-medium text-gray-500">Name:</span>
                <p className="text-gray-900 font-medium">{createdCredentials.name}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500">Email:</span>
                <p className="text-gray-900 font-medium">{createdCredentials.email}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500">Password:</span>
                <p className="text-gray-900 font-mono font-medium">{createdCredentials.password}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500">Role:</span>
                <p className="text-gray-900 capitalize font-medium">{createdCredentials.role}</p>
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-yellow-800 text-sm">
                Please note: The default password is <strong>123456</strong>. Advise the staff member to change it after first login.
              </p>
            </div>

            <button
              onClick={copyCredentials}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
            >
              {copied ? (
                <>
                  <FiCheck className="h-5 w-5 text-green-600" />
                  Copied to Clipboard!
                </>
              ) : (
                <>
                  <FiCopy className="h-5 w-5" />
                  Copy Credentials
                </>
              )}
            </button>

            <button
              onClick={() => {
                setShowCredentials(false);
                setCreatedCredentials(null);
              }}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Done
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StaffManagement;
