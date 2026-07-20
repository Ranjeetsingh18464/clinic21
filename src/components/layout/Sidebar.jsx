import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { ROLES } from '../../utils/constants';
import { FiMenu, FiX, FiSun, FiMoon, FiLogOut, FiChevronDown, FiBell } from 'react-icons/fi';
import { signOut } from 'firebase/auth';
import { auth } from '../../firebase';

const navByRole = {
  [ROLES.SUPER_ADMIN]: [
    { path: '/super-admin', label: 'Dashboard', icon: '📊' },
    { path: '/super-admin/clinics', label: 'Clinics', icon: '🏥' },
    { path: '/super-admin/users', label: 'Users', icon: '👥' },
    { path: '/super-admin/create-clinic', label: 'Create Clinic', icon: '➕' },
  ],
  [ROLES.ADMIN]: [
    { path: '/admin', label: 'Dashboard', icon: '📊' },
    { path: '/admin/staff', label: 'Staff', icon: '👥' },
    { path: '/admin/patients', label: 'Patients', icon: '🧑' },
    { path: '/admin/appointments', label: 'Appointments', icon: '📅' },
    { path: '/admin/medicines', label: 'Medicines', icon: '💊' },
    { path: '/admin/settings', label: 'Settings', icon: '⚙️' },
    { path: '/admin/reports', label: 'Reports', icon: '📈' },
  ],
  [ROLES.RECEPTIONIST]: [
    { path: '/receptionist', label: 'Dashboard', icon: '📊' },
    { path: '/receptionist/register', label: 'Register Patient', icon: '➕' },
    { path: '/receptionist/search', label: 'Search Patients', icon: '🔍' },
    { path: '/receptionist/appointments', label: 'Appointments', icon: '📅' },
    { path: '/receptionist/queue', label: 'Queue', icon: '📋' },
    { path: '/receptionist/payments', label: 'Payments', icon: '💰' },
  ],
  [ROLES.DOCTOR]: [
    { path: '/doctor', label: 'Dashboard', icon: '📊' },
    { path: '/doctor/queue', label: 'Patient Queue', icon: '📋' },
    { path: '/doctor/prescriptions', label: 'Prescriptions', icon: '📝' },
    { path: '/doctor/appointments', label: 'Appointments', icon: '📅' },
  ],
  [ROLES.COMPOUNDER]: [
    { path: '/compounder', label: 'Dashboard', icon: '📊' },
    { path: '/compounder/prescriptions', label: 'Prescriptions', icon: '📝' },
    { path: '/compounder/dispensing', label: 'Dispensing', icon: '💊' },
    { path: '/compounder/procedures', label: 'Procedures', icon: '🩹' },
  ],
  [ROLES.PATIENT]: [
    { path: '/patient', label: 'Dashboard', icon: '📊' },
    { path: '/patient/book', label: 'Book Appointment', icon: '📅' },
    { path: '/patient/appointments', label: 'My Appointments', icon: '📋' },
    { path: '/patient/prescriptions', label: 'Prescriptions', icon: '📝' },
    { path: '/patient/profile', label: 'Profile', icon: '👤' },
  ],
};

export default function Sidebar() {
  const { userProfile, userRole } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = navByRole[userRole] || [];

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
              C
            </div>
            <span className="font-bold text-lg text-gray-900 dark:text-white">ClinicHub</span>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:block p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <FiMenu size={18} />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            onClick={() => setMobileOpen(false)}
            className={`sidebar-link ${
              location.pathname === item.path
                ? 'sidebar-link-active'
                : 'sidebar-link-inactive'
            } ${collapsed ? 'justify-center' : ''}`}
            title={collapsed ? item.label : ''}
          >
            <span className="text-lg">{item.icon}</span>
            {!collapsed && <span>{item.label}</span>}
          </Link>
        ))}
      </nav>

      <div className="p-3 border-t border-gray-200 dark:border-gray-700 space-y-2">
        <button
          onClick={toggleTheme}
          className={`sidebar-link sidebar-link-inactive w-full ${collapsed ? 'justify-center' : ''}`}
        >
          {darkMode ? <FiSun size={18} /> : <FiMoon size={18} />}
          {!collapsed && <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>}
        </button>
        <button
          onClick={handleLogout}
          className={`sidebar-link sidebar-link-inactive w-full text-red-600 ${collapsed ? 'justify-center' : ''}`}
        >
          <FiLogOut size={18} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-800 transform transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <button
          onClick={() => setMobileOpen(false)}
          className="absolute top-4 right-4 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <FiX size={20} />
        </button>
        <SidebarContent />
      </div>

      {/* Desktop sidebar */}
      <div
        className={`hidden lg:block ${
          collapsed ? 'w-20' : 'w-64'
        } bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transition-all duration-200 flex-shrink-0`}
      >
        <SidebarContent />
      </div>

      {/* Mobile header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 z-30 flex items-center px-4">
        <button
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <FiMenu size={20} />
        </button>
        <span className="ml-3 font-bold text-lg text-gray-900 dark:text-white">ClinicHub</span>
      </div>
    </>
  );
}
