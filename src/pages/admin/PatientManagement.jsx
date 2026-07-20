import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import {
  collection,
  getDocs,
  updateDoc,
  doc,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { StatusBadge, Modal, LoadingSpinner, EmptyState, SearchInput } from '../../components/common/CommonComponents';
import { FiEdit2, FiEye, FiPhone, FiMail, FiUser, FiCalendar, FiSearch } from 'react-icons/fi';

const PatientManagement = () => {
  const { userProfile } = useAuth();
  const [patients, setPatients] = useState([]);
  const [filteredPatients, setFilteredPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [patientAppointments, setPatientAppointments] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    email: '',
    dob: '',
    gender: '',
    address: '',
    bloodGroup: '',
    allergies: '',
    medicalHistory: '',
  });

  useEffect(() => {
    if (!userProfile?.clinicId) return;
    fetchPatients();
  }, [userProfile]);

  useEffect(() => {
    if (!searchQuery) {
      setFilteredPatients(patients);
      return;
    }
    const q = searchQuery.toLowerCase();
    const result = patients.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.phone?.includes(q) ||
        p.patientId?.toLowerCase().includes(q) ||
        p.email?.toLowerCase().includes(q)
    );
    setFilteredPatients(result);
  }, [patients, searchQuery]);

  const fetchPatients = async () => {
    setLoading(true);
    setError('');
    try {
      const snap = await getDocs(collection(db, 'patients'));
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      const filtered = list.filter((p) => p.clinicId === userProfile.clinicId);
      filtered.sort((a, b) => (a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : 0));
      setPatients(filtered);
      setFilteredPatients(filtered);
    } catch (err) {
      console.error('Fetch patients error:', err);
      setError('Failed to load patients.');
    } finally {
      setLoading(false);
    }
  };

  const openDetailModal = (patient) => {
    setSelectedPatient(patient);
    setShowDetailModal(true);
  };

  const openEditModal = (patient) => {
    setSelectedPatient(patient);
    setEditForm({
      name: patient.name || '',
      phone: patient.phone || '',
      email: patient.email || '',
      dob: patient.dob || '',
      gender: patient.gender || '',
      address: patient.address || '',
      bloodGroup: patient.bloodGroup || '',
      allergies: patient.allergies || '',
      medicalHistory: patient.medicalHistory || '',
    });
    setShowEditModal(true);
  };

  const openHistoryModal = async (patient) => {
    setSelectedPatient(patient);
    setShowHistoryModal(true);
    setLoadingHistory(true);
    try {
      const snap = await getDocs(collection(db, 'appointments'));
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      const filtered = list.filter((a) => a.patientId === (patient.patientId || patient.id));
      filtered.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
      setPatientAppointments(filtered);
    } catch (err) {
      console.error('Fetch history error:', err);
      setPatientAppointments([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await updateDoc(doc(db, 'patients', selectedPatient.id), {
        ...editForm,
        updatedAt: serverTimestamp(),
      });
      setShowEditModal(false);
      fetchPatients();
    } catch (err) {
      console.error('Update patient error:', err);
      setError('Failed to update patient details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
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
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Patient Management</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">{patients.length} total patients registered</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="flex-1 max-w-xl">
        <SearchInput
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name, phone, patient ID, or email..."
        />
      </div>

      {filteredPatients.length === 0 ? (
        <EmptyState message="No patients found matching your search." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPatients.map((patient) => (
            <div
              key={patient.id}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-gradient-to-br from-teal-400 to-blue-500 flex items-center justify-center text-white font-bold text-lg">
                    {patient.name?.charAt(0)?.toUpperCase() || '?'}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{patient.name}</h3>
                    <p className="text-xs text-gray-400 font-mono">
                      ID: {patient.patientId || 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {patient.phone && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <FiPhone className="h-4 w-4 text-gray-400" />
                    {patient.phone}
                  </div>
                )}
                {patient.email && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <FiMail className="h-4 w-4 text-gray-400" />
                    {patient.email}
                  </div>
                )}
                {patient.dob && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <FiCalendar className="h-4 w-4 text-gray-400" />
                    {format(new Date(patient.dob), 'MMM dd, yyyy')}
                    {patient.gender && (
                      <span className="ml-1 px-2 py-0.5 bg-gray-100 rounded text-xs capitalize">
                        {patient.gender}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex gap-2 border-t border-gray-100 pt-4">
                <button
                  onClick={() => openDetailModal(patient)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <FiEye className="h-4 w-4" />
                  View
                </button>
                <button
                  onClick={() => openEditModal(patient)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-green-600 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                >
                  <FiEdit2 className="h-4 w-4" />
                  Edit
                </button>
                <button
                  onClick={() => openHistoryModal(patient)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-purple-600 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
                >
                  <FiSearch className="h-4 w-4" />
                  History
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={showDetailModal}
        onClose={() => {
          setShowDetailModal(false);
          setSelectedPatient(null);
        }}
        title="Patient Details"
      >
        {selectedPatient && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-teal-400 to-blue-500 flex items-center justify-center text-white font-bold text-2xl">
                {selectedPatient.name?.charAt(0)?.toUpperCase() || '?'}
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">{selectedPatient.name}</h3>
                <p className="text-sm text-gray-500 font-mono">
                  Patient ID: {selectedPatient.patientId || 'N/A'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs font-medium text-gray-500 uppercase">Phone</p>
                <p className="text-sm font-medium text-gray-900 mt-1">
                  {selectedPatient.phone || 'N/A'}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs font-medium text-gray-500 uppercase">Email</p>
                <p className="text-sm font-medium text-gray-900 mt-1">
                  {selectedPatient.email || 'N/A'}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs font-medium text-gray-500 uppercase">Date of Birth</p>
                <p className="text-sm font-medium text-gray-900 mt-1">
                  {selectedPatient.dob
                    ? format(new Date(selectedPatient.dob), 'MMM dd, yyyy')
                    : 'N/A'}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs font-medium text-gray-500 uppercase">Gender</p>
                <p className="text-sm font-medium text-gray-900 mt-1 capitalize">
                  {selectedPatient.gender || 'N/A'}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs font-medium text-gray-500 uppercase">Blood Group</p>
                <p className="text-sm font-medium text-gray-900 mt-1">
                  {selectedPatient.bloodGroup || 'N/A'}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs font-medium text-gray-500 uppercase">Address</p>
                <p className="text-sm font-medium text-gray-900 mt-1">
                  {selectedPatient.address || 'N/A'}
                </p>
              </div>
            </div>

            {selectedPatient.allergies && (
              <div className="bg-red-50 rounded-lg p-3">
                <p className="text-xs font-medium text-red-500 uppercase">Allergies</p>
                <p className="text-sm text-red-700 mt-1">{selectedPatient.allergies}</p>
              </div>
            )}

            {selectedPatient.medicalHistory && (
              <div className="bg-yellow-50 rounded-lg p-3">
                <p className="text-xs font-medium text-yellow-600 uppercase">Medical History</p>
                <p className="text-sm text-yellow-800 mt-1">{selectedPatient.medicalHistory}</p>
              </div>
            )}

            <div className="text-xs text-gray-400 mt-4">
              Registered: {selectedPatient.createdAt
                ? format(selectedPatient.createdAt.toDate(), 'MMM dd, yyyy hh:mm a')
                : 'N/A'}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedPatient(null);
          setError('');
        }}
        title="Edit Patient Details"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              type="text"
              name="name"
              value={editForm.name}
              onChange={handleEditChange}
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input
                type="tel"
                name="phone"
                value={editForm.phone}
                onChange={handleEditChange}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                name="email"
                value={editForm.email}
                onChange={handleEditChange}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input
                type="date"
                name="dob"
                value={editForm.dob}
                onChange={handleEditChange}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
              <select
                name="gender"
                value={editForm.gender}
                onChange={handleEditChange}
                className="input-field"
              >
                <option value="">Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
            <select
              name="bloodGroup"
              value={editForm.bloodGroup}
              onChange={handleEditChange}
              className="input-field"
            >
              <option value="">Select Blood Group</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <textarea
              name="address"
              value={editForm.address}
              onChange={handleEditChange}
              rows={2}
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Allergies</label>
            <input
              type="text"
              name="allergies"
              value={editForm.allergies}
              onChange={handleEditChange}
              className="input-field"
              placeholder="List any known allergies"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Medical History</label>
            <textarea
              name="medicalHistory"
              value={editForm.medicalHistory}
              onChange={handleEditChange}
              rows={3}
              className="input-field"
              placeholder="Relevant medical history"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => {
                setShowEditModal(false);
                setSelectedPatient(null);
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
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showHistoryModal}
        onClose={() => {
          setShowHistoryModal(false);
          setSelectedPatient(null);
          setPatientAppointments([]);
        }}
        title={`Appointment History - ${selectedPatient?.name || ''}`}
      >
        {loadingHistory ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner size="md" />
          </div>
        ) : patientAppointments.length === 0 ? (
          <EmptyState message="No appointment history found." />
        ) : (
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500">Date</th>
                  <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500">Doctor</th>
                  <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500">Status</th>
                  <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {patientAppointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-gray-50">
                    <td className="py-3 px-3 text-sm text-gray-900">
                      {appt.date ? format(new Date(appt.date), 'MMM dd, yyyy') : 'N/A'}
                      <br />
                      <span className="text-xs text-gray-500">{appt.time || ''}</span>
                    </td>
                    <td className="py-3 px-3 text-sm text-gray-600">{appt.doctorName || 'N/A'}</td>
                    <td className="py-3 px-3">
                      <StatusBadge status={appt.status || 'pending'} />
                    </td>
                    <td className="py-3 px-3 text-sm text-gray-600 max-w-[150px] truncate">
                      {appt.reason || 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default PatientManagement;
