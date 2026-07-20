import {
  collection, addDoc, getDocs,
  serverTimestamp, limit
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from './firestoreCollections';

export const auditService = {
  async log(logData) {
    await addDoc(collection(db, COLLECTIONS.AUDIT_LOGS), {
      ...logData,
      timestamp: serverTimestamp(),
    });
  },

  async getByClinic(clinicId, maxRecords = 100) {
    const snap = await getDocs(collection(db, COLLECTIONS.AUDIT_LOGS));
    const list = [];
    snap.forEach(d => {
      if (d.data().clinicId === clinicId) list.push({ id: d.id, ...d.data() });
    });
    list.sort((a, b) => (b.timestamp || '') > (a.timestamp || '') ? 1 : -1);
    return list.slice(0, maxRecords);
  },

  async getByUser(userId, maxRecords = 50) {
    const snap = await getDocs(collection(db, COLLECTIONS.AUDIT_LOGS));
    const list = [];
    snap.forEach(d => {
      if (d.data().userId === userId) list.push({ id: d.id, ...d.data() });
    });
    list.sort((a, b) => (b.timestamp || '') > (a.timestamp || '') ? 1 : -1);
    return list.slice(0, maxRecords);
  }
};
