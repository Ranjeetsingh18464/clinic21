/**
 * Seed Script: Run this once in the browser console after first deployment
 * to create the initial Super Admin account.
 * 
 * Steps:
 * 1. Register a patient account via /register
 * 2. Open browser console (F12)
 * 3. Paste and run this script
 * 4. The account will be upgraded to Super Admin
 */

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBmI9gVlsWxIOuYDM98P7T6nEK2xRcoo4M",
  authDomain: "school-app-3d9ef.firebaseapp.com",
  databaseURL: "https://school-app-3d9ef-default-rtdb.firebaseio.com",
  projectId: "school-app-3d9ef",
  storageBucket: "school-app-3d9ef.firebasestorage.app",
  messagingSenderId: "683471002148",
  appId: "1:683471002148:web:8acb51c12e87e5ce20d6b1",
  measurementId: "G-4VQQHDLYMB"
};

async function createSuperAdmin(email, password, name) {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);

  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, 'users', user.uid), {
      name: name,
      email: email,
      role: 'super_admin',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    console.log('Super Admin created successfully!');
    console.log('User ID:', user.uid);
    console.log('Login at /login with:', email);
  } catch (error) {
    console.error('Error creating super admin:', error.message);
  }
}

// EDIT THESE VALUES:
const SUPER_ADMIN_EMAIL = 'admin@clinichub.com';
const SUPER_ADMIN_PASSWORD = 'admin123';
const SUPER_ADMIN_NAME = 'Super Admin';

// Run it:
createSuperAdmin(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD, SUPER_ADMIN_NAME);
