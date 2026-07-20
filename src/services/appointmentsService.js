import {
  collection, addDoc, updateDoc, doc,
  getDocs, getDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';
import { format } from 'date-fns';

export const appointmentsService = {
  async create(appointmentData) {
    const docRef = await addDoc(collection(db, COLLECTIONS.APPOINTMENTS), {
      ...appointmentData,
      status: 'waiting',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async getById(id) {
    const snap = await getDoc(doc(db, COLLECTIONS.APPOINTMENTS, id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async getByClinic(clinicId) {
    const snap = await getDocs(collection(db, COLLECTIONS.APPOINTMENTS));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    list.sort((a, b) => (b.createdAt || '') > (a.createdAt || '') ? 1 : -1);
    return list;
  },

  async getByDoctorAndDate(clinicId, doctorId, date) {
    const dateStr = format(new Date(date), 'yyyy-MM-dd');
    const snap = await getDocs(collection(db, COLLECTIONS.APPOINTMENTS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.doctorId === doctorId && data.date === dateStr) {
        list.push({ id: d.id, ...data });
      }
    });
    return list;
  },

  async getByPatient(clinicId, patientId) {
    const snap = await getDocs(collection(db, COLLECTIONS.APPOINTMENTS));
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

  async getTodayAppointments(clinicId) {
    const today = format(new Date(), 'yyyy-MM-dd');
    const snap = await getDocs(collection(db, COLLECTIONS.APPOINTMENTS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.date === today) {
        list.push({ id: d.id, ...data });
      }
    });
    return list;
  },

  async updateStatus(id, status) {
    await updateDoc(doc(db, COLLECTIONS.APPOINTMENTS, id), {
      status,
      updatedAt: serverTimestamp(),
    });
  },

  async update(id, data) {
    await updateDoc(doc(db, COLLECTIONS.APPOINTMENTS, id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  async cancel(id) {
    await updateDoc(doc(db, COLLECTIONS.APPOINTMENTS, id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  },

  async getUpcomingFollowUps(clinicId) {
    const today = format(new Date(), 'yyyy-MM-dd');
    const maxDate = format(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');
    const snap = await getDocs(collection(db, COLLECTIONS.APPOINTMENTS));
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.clinicId === clinicId && data.followUpDate >= today && data.followUpDate <= maxDate) {
        list.push({ id: d.id, ...data });
      }
    });
    return list;
  }
};
