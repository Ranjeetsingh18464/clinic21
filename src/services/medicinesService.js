import {
  collection, addDoc, getDocs, doc,
  serverTimestamp, updateDoc, deleteDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';

export const medicinesService = {
  async create(medicineData) {
    const docRef = await addDoc(collection(db, COLLECTIONS.MEDICINES), {
      ...medicineData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      isActive: true,
    });
    return docRef.id;
  },

  async getByClinic(clinicId) {
    const snap = await getDocs(collection(db, COLLECTIONS.MEDICINES));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    return list;
  },

  async update(id, data) {
    await updateDoc(doc(db, COLLECTIONS.MEDICINES, id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  async delete(id) {
    await deleteDoc(doc(db, COLLECTIONS.MEDICINES, id));
  },

  async search(clinicId, searchTerm) {
    const snap = await getDocs(collection(db, COLLECTIONS.MEDICINES));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    return list.filter(m => m.name?.toLowerCase().includes(searchTerm.toLowerCase()));
  }
};
