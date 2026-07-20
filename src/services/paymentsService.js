import {
  collection, addDoc, getDocs, doc,
  serverTimestamp, updateDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';

export const paymentsService = {
  async create(paymentData) {
    const docRef = await addDoc(collection(db, COLLECTIONS.PAYMENTS), {
      ...paymentData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async getByClinicAndDate(clinicId, date) {
    const snap = await getDocs(collection(db, COLLECTIONS.PAYMENTS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.date === date) {
        list.push({ id: d.id, ...data });
      }
    });
    list.sort((a, b) => (b.createdAt || '') > (a.createdAt || '') ? 1 : -1);
    return list;
  },

  async getByClinic(clinicId) {
    const snap = await getDocs(collection(db, COLLECTIONS.PAYMENTS));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    list.sort((a, b) => (b.createdAt || '') > (a.createdAt || '') ? 1 : -1);
    return list;
  },

  async getByDateRange(clinicId, startDate, endDate) {
    const snap = await getDocs(collection(db, COLLECTIONS.PAYMENTS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.date >= startDate && data.date <= endDate) {
        list.push({ id: d.id, ...data });
      }
    });
    list.sort((a, b) => (a.date > b.date ? -1 : 1));
    return list;
  },

  async update(id, data) {
    await updateDoc(doc(db, COLLECTIONS.PAYMENTS, id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }
};
