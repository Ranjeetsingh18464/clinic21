import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, getDocs, collection } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import toast from 'react-hot-toast';

export default function Setup() {
  const [email, setEmail] = useState('admin@clinichub.com');
  const [password, setPassword] = useState('admin123');
  const [name, setName] = useState('Super Admin');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [exists, setExists] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const checkSuperAdmin = async () => {
      try {
        const snap = await getDocs(collection(db, 'users'));
        let found = false;
        snap.forEach((doc) => {
          if (doc.data().role === 'super_admin') found = true;
        });
        setExists(found);
      } catch (err) {
        console.error('Check error:', err);
        setExists(false);
      }
      setChecking(false);
    };
    checkSuperAdmin();
  }, []);

  const handleSetup = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, 'users', user.uid), {
        name,
        email,
        role: 'super_admin',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      toast.success('Super Admin created! You can now login.');
      navigate('/login');
    } catch (error) {
      console.error('Setup error:', error);
      const msg = error.code === 'auth/email-already-in-use'
        ? 'An account with this email already exists. Try logging in.'
        : error.message || 'Setup failed';
      setError(msg);
      toast.error(msg);
    }
    setLoading(false);
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
          <p className="mt-4 text-gray-500 dark:text-gray-400">Checking configuration...</p>
        </div>
      </div>
    );
  }

  if (exists) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
        <div className="w-full max-w-md text-center">
          <div className="card">
            <div className="text-4xl mb-4">✅</div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Already Configured</h1>
            <p className="text-gray-500 dark:text-gray-400 mb-6">A Super Admin account already exists. Please login.</p>
            <Link to="/login" className="btn-primary inline-block">Go to Login</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4">
            ⚙️
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Initial Setup</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Create the Super Admin account to get started</p>
        </div>
        <div className="card">
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
              {error}
            </div>
          )}
          <form onSubmit={handleSetup} className="space-y-4">
            <div>
              <label className="label">Admin Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="At least 6 characters"
                required
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Creating...' : 'Create Super Admin'}
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-4">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
