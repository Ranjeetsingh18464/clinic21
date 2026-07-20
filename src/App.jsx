import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/common/ProtectedRoute';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Setup from './pages/auth/Setup';

import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import ClinicManagement from './pages/superadmin/ClinicManagement';
import SuperAdminUsers from './pages/superadmin/UserManagement';

import AdminDashboard from './pages/admin/AdminDashboard';
import StaffManagement from './pages/admin/StaffManagement';
import PatientManagement from './pages/admin/PatientManagement';
import MedicineManagement from './pages/admin/MedicineManagement';
import AdminSettings from './pages/admin/AdminSettings';
import AdminReports from './pages/admin/AdminReports';

import ReceptionistDashboard from './pages/receptionist/ReceptionistDashboard';
import RegisterPatient from './pages/receptionist/RegisterPatient';
import SearchPatients from './pages/receptionist/SearchPatients';
import AppointmentBooking from './pages/receptionist/AppointmentBooking';
import QueueManagement from './pages/receptionist/QueueManagement';
import Payments from './pages/receptionist/Payments';

import DoctorDashboard from './pages/doctor/DoctorDashboard';
import PatientQueue from './pages/doctor/PatientQueue';
import Consultation from './pages/doctor/Consultation';
import DoctorAppointments from './pages/doctor/DoctorAppointments';
import DoctorPrescriptions from './pages/doctor/DoctorPrescriptions';

import CompounderDashboard from './pages/compounder/CompounderDashboard';
import CompounderPrescriptionList from './pages/compounder/PrescriptionList';
import Dispensing from './pages/compounder/Dispensing';
import Procedures from './pages/compounder/Procedures';

import PatientDashboard from './pages/patient/PatientDashboard';
import BookAppointment from './pages/patient/BookAppointment';
import MyAppointments from './pages/patient/MyAppointments';
import MyPrescriptions from './pages/patient/MyPrescriptions';
import PatientProfile from './pages/patient/PatientProfile';

import { ROLES } from './utils/constants';

function Unauthorized() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="text-center">
        <div className="text-6xl mb-4">🚫</div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Access Denied</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-6">You don't have permission to access this page.</p>
        <a href="/login" className="btn-primary">Go to Login</a>
      </div>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/setup" element={<Setup />} />
            <Route path="/unauthorized" element={<Unauthorized />} />

            {/* Super Admin Routes */}
            <Route path="/super-admin" element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
                <Layout><SuperAdminDashboard /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/super-admin/clinics" element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
                <Layout><ClinicManagement /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/super-admin/create-clinic" element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
                <Layout><ClinicManagement /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/super-admin/users" element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
                <Layout><SuperAdminUsers /></Layout>
              </ProtectedRoute>
            } />

            {/* Admin Routes */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <Layout><AdminDashboard /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/admin/staff" element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <Layout><StaffManagement /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/admin/patients" element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <Layout><PatientManagement /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/admin/appointments" element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <Layout><AdminReports /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/admin/medicines" element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <Layout><MedicineManagement /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/admin/settings" element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <Layout><AdminSettings /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/admin/reports" element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <Layout><AdminReports /></Layout>
              </ProtectedRoute>
            } />

            {/* Receptionist Routes */}
            <Route path="/receptionist" element={
              <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
                <Layout><ReceptionistDashboard /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/receptionist/register" element={
              <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
                <Layout><RegisterPatient /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/receptionist/search" element={
              <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
                <Layout><SearchPatients /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/receptionist/appointments" element={
              <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
                <Layout><AppointmentBooking /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/receptionist/queue" element={
              <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
                <Layout><QueueManagement /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/receptionist/payments" element={
              <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
                <Layout><Payments /></Layout>
              </ProtectedRoute>
            } />

            {/* Doctor Routes */}
            <Route path="/doctor" element={
              <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
                <Layout><DoctorDashboard /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/doctor/queue" element={
              <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
                <Layout><PatientQueue /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/doctor/consultation/:appointmentId" element={
              <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
                <Layout><Consultation /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/doctor/appointments" element={
              <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
                <Layout><DoctorAppointments /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/doctor/prescriptions" element={
              <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
                <Layout><DoctorPrescriptions /></Layout>
              </ProtectedRoute>
            } />

            {/* Compounder Routes */}
            <Route path="/compounder" element={
              <ProtectedRoute allowedRoles={[ROLES.COMPOUNDER]}>
                <Layout><CompounderDashboard /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/compounder/prescriptions" element={
              <ProtectedRoute allowedRoles={[ROLES.COMPOUNDER]}>
                <Layout><CompounderPrescriptionList /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/compounder/dispensing" element={
              <ProtectedRoute allowedRoles={[ROLES.COMPOUNDER]}>
                <Layout><Dispensing /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/compounder/procedures" element={
              <ProtectedRoute allowedRoles={[ROLES.COMPOUNDER]}>
                <Layout><Procedures /></Layout>
              </ProtectedRoute>
            } />

            {/* Patient Routes */}
            <Route path="/patient" element={
              <ProtectedRoute allowedRoles={[ROLES.PATIENT]}>
                <Layout><PatientDashboard /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/patient/book" element={
              <ProtectedRoute allowedRoles={[ROLES.PATIENT]}>
                <Layout><BookAppointment /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/patient/appointments" element={
              <ProtectedRoute allowedRoles={[ROLES.PATIENT]}>
                <Layout><MyAppointments /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/patient/prescriptions" element={
              <ProtectedRoute allowedRoles={[ROLES.PATIENT]}>
                <Layout><MyPrescriptions /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/patient/profile" element={
              <ProtectedRoute allowedRoles={[ROLES.PATIENT]}>
                <Layout><PatientProfile /></Layout>
              </ProtectedRoute>
            } />

            {/* Default redirect */}
            <Route path="/" element={<Navigate to="/login" />} />
            <Route path="*" element={<Navigate to="/login" />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
