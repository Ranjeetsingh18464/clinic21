import { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, getDocs, collection } from 'firebase/firestore';
import { auth, db } from '../firebase';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const docRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const profile = docSnap.data();
            if (profile.isActive === false) {
              await signOut(auth);
              setCurrentUser(null);
              setUserProfile(null);
              toast.error('Your account has been deactivated. Contact your administrator.');
            } else {
              setUserProfile({ uid: user.uid, ...profile });
            }
          } else {
            // Auto-create missing profile
            const usersSnap = await getDocs(collection(db, 'users'));
            const isFirstUser = usersSnap.empty;
            const role = isFirstUser ? 'super_admin' : 'patient';

            const profileData = {
              name: user.displayName || user.email?.split('@')[0] || 'User',
              email: user.email,
              role,
              isActive: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };

            await setDoc(docRef, profileData);

            if (role === 'patient') {
              await setDoc(doc(db, 'patients', user.uid), {
                userId: user.uid,
                name: profileData.name,
                email: user.email,
                phone: '',
                patientId: `P${Date.now()}`,
                clinicId: '',
                clinics: [],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                isActive: true,
              });
            }

            setUserProfile({ uid: user.uid, ...profileData });
          }
        } catch (err) {
          console.error('Profile fetch error:', err);
          setUserProfile(null);
        }
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const refreshProfile = async () => {
    if (!currentUser) return;
    const docSnap = await getDoc(doc(db, 'users', currentUser.uid));
    if (docSnap.exists()) {
      setUserProfile({ uid: currentUser.uid, ...docSnap.data() });
    }
  };

  const value = {
    currentUser,
    userProfile,
    loading,
    userRole: userProfile?.role || null,
    clinicId: userProfile?.clinicId || null,
    refreshProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
