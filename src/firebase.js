import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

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

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Secondary app for creating users without signing out current user
const secondaryApp = initializeApp(firebaseConfig, 'secondary');
export const secondaryAuth = getAuth(secondaryApp);

export default app;
