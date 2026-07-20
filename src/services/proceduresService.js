import {
  collection, addDoc, getDocs, doc,
  serverTimestamp, updateDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';

export const proceduresService = {
  async create(procedureData) {
    const docRef = await addDoc(collection(db, COLLECTIONS.PROCEDURES), {
      ...procedureData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      completed: false,
    });
    return docRef.id;
  },

  async getByClinicAndDate(clinicId, date) {
    const snap = await getDocs(collection(db, COLLECTIONS.PROCEDURES));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.date === date) {
        list.push({ id: d.id, ...data });
      }
    });
    list.sort((a, b) => (a.createdAt || '') < (b.createdAt || '') ? -1 : 1);
    return list;
  },

  async getByPatient(clinicId, patientId) {
    const snap = await getDocs(collection(db, COLLECTIONS.PROCEDURES));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.patientId === patientId) {
        list.push({ id: d.id, ...data });
      }
    });
    list.sort((a, b) => (b.createdAt || '') > (a.createdAt || '') ? 1 : -1);
    return list;
  },

  async markCompleted(id) {
    await updateDoc(doc(db, COLLECTIONS.PROCEDURES, id), {
      completed: true,
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
};
