import {
  collection, addDoc, getDocs, getDoc, doc,
  serverTimestamp, updateDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';

export const prescriptionsService = {
  async create(prescriptionData) {
    const docRef = await addDoc(collection(db, COLLECTIONS.PRESCRIPTIONS), {
      ...prescriptionData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async getById(id) {
    const snap = await getDoc(doc(db, COLLECTIONS.PRESCRIPTIONS, id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async getByAppointment(appointmentId) {
    const snap = await getDocs(collection(db, COLLECTIONS.PRESCRIPTIONS));
    let result = null;
    snap.forEach(d => {
      if (d.data().appointmentId === appointmentId) {
        result = { id: d.id, ...d.data() };
      }
    });
    return result;
  },

  async getByPatient(clinicId, patientId) {
    const snap = await getDocs(collection(db, COLLECTIONS.PRESCRIPTIONS));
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

  async update(id, data) {
    await updateDoc(doc(db, COLLECTIONS.PRESCRIPTIONS, id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }
};
