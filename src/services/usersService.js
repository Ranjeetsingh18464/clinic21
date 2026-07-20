import {
  collection, addDoc, updateDoc, deleteDoc, doc,
  getDocs, getDoc, query, where, limit,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';

export const usersService = {
  async create(userData) {
    const docRef = await addDoc(collection(db, COLLECTIONS.USERS), {
      ...userData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      isActive: true,
    });
    return docRef.id;
  },

  async getById(id) {
    const snap = await getDoc(doc(db, COLLECTIONS.USERS, id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async getByClinic(clinicId) {
    const snap = await getDocs(collection(db, COLLECTIONS.USERS));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    return list;
  },

  async getByRole(clinicId, role) {
    const snap = await getDocs(collection(db, COLLECTIONS.USERS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.role === role) {
        list.push({ id: d.id, ...data });
      }
    });
    return list;
  },

  async update(id, data) {
    await updateDoc(doc(db, COLLECTIONS.USERS, id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  async search(clinicId, searchTerm) {
    const snap = await getDocs(collection(db, COLLECTIONS.USERS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId) list.push({ id: d.id, ...data });
    });
    return list.filter(u =>
      u.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.phone?.includes(searchTerm)
    );
  }
};
