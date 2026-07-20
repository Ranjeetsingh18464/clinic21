import {
  collection, addDoc, updateDoc, doc,
  getDocs, getDoc, serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';

export const patientsService = {
  async create(patientData) {
    const docRef = await addDoc(collection(db, COLLECTIONS.PATIENTS), {
      ...patientData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      isActive: true,
    });
    return docRef.id;
  },

  async getById(id) {
    const snap = await getDoc(doc(db, COLLECTIONS.PATIENTS, id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async getByClinic(clinicId) {
    const snap = await getDocs(collection(db, COLLECTIONS.PATIENTS));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    list.sort((a, b) => (b.createdAt || '') > (a.createdAt || '') ? 1 : -1);
    return list;
  },

  async update(id, data) {
    await updateDoc(doc(db, COLLECTIONS.PATIENTS, id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  async search(clinicId, searchTerm) {
    const snap = await getDocs(collection(db, COLLECTIONS.PATIENTS));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    return list.filter(p =>
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone?.includes(searchTerm) ||
      p.patientId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  },

  async getByPhone(clinicId, phone) {
    const snap = await getDocs(collection(db, COLLECTIONS.PATIENTS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.phone === phone) {
        list.push({ id: d.id, ...data });
      }
    });
    return list;
  },

  async getPatientCount(clinicId) {
    const snap = await getDocs(collection(db, COLLECTIONS.PATIENTS));
    let count = 0;
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) count++;
    });
    return count;
  }
};
