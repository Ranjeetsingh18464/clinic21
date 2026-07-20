import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, getDocs, collection } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import toast from 'react-hot-toast';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const navigate = useNavigate();

  const getRoute = (role) => {
    const routes = {
      super_admin: '/super-admin',
      admin: '/admin',
      receptionist: '/receptionist',
      doctor: '/doctor',
      compounder: '/compounder',
      patient: '/patient',
    };
    return routes[role] || '/patient';
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      const docSnap = await getDoc(doc(db, 'users', user.uid));

      if (!docSnap.exists()) {
        toast('Profile not found. Creating one now...', { icon: '🔄' });
        const usersSnap = await getDocs(collection(db, 'users'));
        const isFirstUser = usersSnap.empty;
        const role = isFirstUser ? 'super_admin' : 'patient';
        const profileData = {
          name: user.displayName || user.email.split('@')[0],
          email: user.email,
          role,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'users', user.uid), profileData);
        if (role === 'patient') {
          await setDoc(doc(db, 'patients', user.uid), {
            userId: user.uid, name: profileData.name, email: user.email, phone: '',
            patientId: `P${Date.now()}`, clinicId: '', clinics: [],
            createdAt: serverTimestamp(), updatedAt: serverTimestamp(), isActive: true,
          });
        }
        toast.success(`Profile created as ${role.replace('_', ' ')}. Welcome!`);
        navigate(getRoute(role));
        setLoading(false);
        return;
      }

      const profile = docSnap.data();
      if (!profile.isActive) {
        await signOut(auth);
        toast.error('Account is deactivated. Contact your administrator.');
        setLoading(false);
        return;
      }
      navigate(getRoute(profile.role));
      toast.success('Welcome back!');
    } catch (error) {
      console.error('Login error:', error);
      if (error.code === 'auth/too-many-requests') {
        toast.error('Account temporarily locked due to too many attempts.', { duration: 6000 });
      } else if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        toast.error('Invalid email or password');
      } else if (error.code === 'auth/user-not-found') {
        toast.error('No account found with this email');
      } else {
        toast.error(error.message || 'Login failed');
      }
    }
    setLoading(false);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Enter your email above first');
      return;
    }
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
      toast.success('Password reset email sent!');
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        toast.error('No account found with this email');
      } else {
        toast.error(error.message || 'Failed to send reset email');
      }
    }
    setResetLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4">
            C
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">ClinicHub</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Clinic Management System</p>
        </div>
        <div className="card">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">Sign In</h2>

          {showReset && (
            <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
              {resetSent ? (
                <>
                  <p className="text-sm text-blue-800 dark:text-blue-300 mb-2">
                    Reset link sent to <strong>{email}</strong>. Check your inbox (and spam folder).
                  </p>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mb-3">
                    Didn't receive it? Check spam, or try again in a few minutes.
                  </p>
                  <button
                    onClick={() => { setResetSent(false); }}
                    className="text-sm text-blue-600 dark:text-blue-400 font-medium hover:underline"
                  >
                    Try again
                  </button>
                </>
              ) : (
                <form onSubmit={handleResetPassword}>
                  <p className="text-sm text-blue-800 dark:text-blue-300 mb-3">
                    Enter your email and we'll send you a password reset link.
                  </p>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                  >
                    {resetLoading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                  <button
                    onClick={() => { setShowReset(false); setResetSent(false); }}
                    type="button"
                    className="w-full mt-2 py-2 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="Enter your email"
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
                placeholder="Enter your password"
                required
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <input type="checkbox" className="rounded border-gray-300 text-blue-600" />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => setShowReset(!showReset)}
                className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="flex items-center my-4">
            <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
            <span className="px-3 text-xs text-gray-400">or</span>
            <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
          </div>

          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Patient?{' '}
            <Link to="/register" className="text-blue-600 hover:text-blue-700 font-medium">
              Register here
            </Link>
          </p>
          <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-2">
            First time?{' '}
            <Link to="/setup" className="text-orange-600 hover:text-orange-700 font-medium">
              Setup Super Admin
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
