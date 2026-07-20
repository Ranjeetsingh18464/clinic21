import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, getDocs, addDoc } from 'firebase/firestore';
import { LoadingSpinner } from '../../components/common/CommonComponents';
import { QRCodeSVG } from 'qrcode.react';
import { FiSearch, FiCheckCircle, FiPrinter, FiCalendar, FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['Male', 'Female', 'Other'];

const initialForm = {
  name: '', email: '', phone: '', dob: '', gender: '',
  address: '', bloodGroup: '', allergies: '', emergencyContact: '',
};

const RegisterPatient = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [searchPhone, setSearchPhone] = useState('');
  const [searching, setSearching] = useState(false);
  const [existingPatient, setExistingPatient] = useState(null);
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(null);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSearch = async () => {
    if (!searchPhone.trim()) {
      toast.error('Enter a phone number to search');
      return;
    }
    setSearching(true);
    setExistingPatient(null);
    try {
      const snap = await getDocs(collection(db, 'patients'));
      const match = snap.docs.find((d) => {
        const data = d.data();
        return data.clinicId === userProfile.clinicId && data.phone === searchPhone.trim();
      });
      if (match) {
        setExistingPatient({ id: match.id, ...match.data() });
        toast.success('Patient found!');
      } else {
        setExistingPatient(null);
        toast('No existing patient found. You can register a new one.');
        setForm((prev) => ({ ...prev, phone: searchPhone.trim() }));
      }
    } catch (err) {
      console.error('Search error:', err);
      toast.error('Search failed. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      toast.error('Name and phone are required');
      return;
    }
    setLoading(true);
    try {
      const patientId = `P${Date.now()}`;
      const patientData = {
        patientId,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        dob: form.dob,
        gender: form.gender,
        address: form.address.trim(),
        bloodGroup: form.bloodGroup,
        allergies: form.allergies.trim(),
        emergencyContact: form.emergencyContact.trim(),
        clinicId: userProfile.clinicId,
        createdAt: new Date().toISOString(),
      };
      const docRef = await addDoc(collection(db, 'patients'), patientData);
      setRegistered({ id: docRef.id, ...patientData });
      toast.success('Patient registered successfully!');
    } catch (err) {
      console.error('Registration error:', err);
      toast.error('Failed to register patient. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (registered) {
    return (
      <div className="p-4 md:p-6 max-w-2xl mx-auto">
        <div id="print-area" className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 text-center">
          <FiCheckCircle className="mx-auto h-16 w-16 text-green-500 mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Registration Successful</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Patient has been registered successfully.</p>

          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-6">
            <div className="flex justify-center mb-4">
              <QRCodeSVG value={registered.patientId} size={120} />
            </div>
            <div className="grid grid-cols-2 gap-3 text-left text-sm">
              <div><span className="text-gray-500 dark:text-gray-400">Patient ID: </span><span className="font-medium text-gray-900 dark:text-white">{registered.patientId}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Name: </span><span className="font-medium text-gray-900 dark:text-white">{registered.name}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Phone: </span><span className="font-medium text-gray-900 dark:text-white">{registered.phone}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Gender: </span><span className="font-medium text-gray-900 dark:text-white">{registered.gender || '-'}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Blood Group: </span><span className="font-medium text-gray-900 dark:text-white">{registered.bloodGroup || '-'}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">DOB: </span><span className="font-medium text-gray-900 dark:text-white">{registered.dob || '-'}</span></div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center no-print">
            <button onClick={handlePrint} className="flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
              <FiPrinter className="h-4 w-4" />
              Print Card
            </button>
            <button onClick={() => navigate('/receptionist/appointments')} className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              <FiCalendar className="h-4 w-4" />
              Book Appointment
            </button>
            <button onClick={() => { setRegistered(null); setForm(initialForm); setSearchPhone(''); setExistingPatient(null); }} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
              Register Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
          <FiArrowLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
        </button>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Register New Patient</h1>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        <h3 className="font-medium text-gray-900 dark:text-white mb-3">Check Existing Patient</h3>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={searchPhone}
              onChange={(e) => setSearchPhone(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search by phone number..."
              className="w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <button onClick={handleSearch} disabled={searching} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {searching ? 'Searching...' : 'Search'}
          </button>
        </div>
        {existingPatient && (
          <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
            <p className="text-sm text-green-700 dark:text-green-400 font-medium">Patient already exists:</p>
            <p className="text-sm text-gray-700 dark:text-gray-300">{existingPatient.name} ({existingPatient.patientId}) - {existingPatient.phone}</p>
            <button onClick={() => navigate('/receptionist/search')} className="mt-2 text-sm text-blue-600 dark:text-blue-400 hover:underline">View Patient Details</button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 space-y-4">
        <h3 className="font-medium text-gray-900 dark:text-white">Patient Information</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name *</label>
            <input type="text" name="name" value={form.name} onChange={handleChange} required className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone *</label>
            <input type="tel" name="phone" value={form.phone} onChange={handleChange} required className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Date of Birth</label>
            <input type="date" name="dob" value={form.dob} onChange={handleChange} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Gender</label>
            <select name="gender" value={form.gender} onChange={handleChange} className="input-field">
              <option value="">Select</option>
              {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Blood Group</label>
            <select name="bloodGroup" value={form.bloodGroup} onChange={handleChange} className="input-field">
              <option value="">Select</option>
              {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Address</label>
          <textarea name="address" value={form.address} onChange={handleChange} rows={2} className="input-field" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Allergies</label>
          <input type="text" name="allergies" value={form.allergies} onChange={handleChange} placeholder="e.g. Penicillin, Peanuts" className="input-field" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Emergency Contact</label>
          <input type="text" name="emergencyContact" value={form.emergencyContact} onChange={handleChange} placeholder="Name - Phone Number" className="input-field" />
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={loading} className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? <LoadingSpinner /> : 'Register Patient'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RegisterPatient;
