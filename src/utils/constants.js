import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  RECEPTIONIST: 'receptionist',
  DOCTOR: 'doctor',
  COMPOUNDER: 'compounder',
  PATIENT: 'patient',
};

export const APPOINTMENT_STATUS = {
  WAITING: 'waiting',
  CALLED: 'called',
  IN_CONSULTATION: 'in_consultation',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
};

export const STATUS_COLORS = {
  waiting: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  called: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  in_consultation: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  completed: 'bg-green-100 text-yellow-800 dark:bg-green-900/30 dark:text-green-400',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  no_show: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
};

export const INVESTIGATION_TYPES = [
  'Blood Test', 'X-Ray', 'Ultrasound', 'CT Scan', 'MRI', 'ECG', 'Other'
];

export function formatDate(date) {
  return format(new Date(date), 'dd MMM yyyy');
}

export function formatDateTime(date) {
  return format(new Date(date), 'dd MMM yyyy, hh:mm a');
}

export function formatTime(date) {
  return format(new Date(date), 'hh:mm a');
}

export function getTodayRange() {
  const today = new Date();
  return { start: startOfDay(today), end: endOfDay(today) };
}

export function getWeekRange() {
  const today = new Date();
  return { start: startOfWeek(today), end: endOfWeek(today) };
}

export function getMonthRange() {
  const today = new Date();
  return { start: startOfMonth(today), end: endOfMonth(today) };
}

export function generateTokenNumber(date, count) {
  const dateStr = format(new Date(date), 'yyyyMMdd');
  return `T${dateStr}-${String(count + 1).padStart(4, '0')}`;
}

export function calculateAge(dob) {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export const CONSULTATION_FEE = 500;
