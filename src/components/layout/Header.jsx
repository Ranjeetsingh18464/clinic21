import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';

export default function Header() {
  const { userProfile, userRole } = useAuth();
  const { darkMode } = useTheme();

  const roleLabel = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    receptionist: 'Receptionist',
    doctor: 'Doctor',
    compounder: 'Compounder',
    patient: 'Patient',
  };

  return (
    <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-3 hidden lg:block">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
            {roleLabel[userRole] || 'Dashboard'}
          </h1>
          {userProfile?.clinicName && (
            <p className="text-sm text-gray-500 dark:text-gray-400">{userProfile.clinicName}</p>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium text-gray-900 dark:text-white">{userProfile?.name}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{roleLabel[userRole]}</p>
          </div>
          <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">
            {userProfile?.name?.[0]?.toUpperCase() || 'U'}
          </div>
        </div>
      </div>
    </header>
  );
}
