import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, subDays, addDays } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { StatusBadge, LoadingSpinner, EmptyState, SearchInput } from '../../components/common/CommonComponents';
import { FiCalendar, FiChevronLeft, FiChevronRight } from 'react-icons/fi';

const STATUS_OPTIONS = ['all', 'waiting', 'called', 'in_consultation', 'completed', 'cancelled', 'no_show'];

const DoctorAppointments = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [viewMode, setViewMode] = useState('today');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    setError('');

    const unsub = onSnapshot(collection(db, 'appointments'), (snap) => {
      try {
        const today = format(new Date(), 'yyyy-MM-dd');
        const list = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.doctorId !== currentUser.uid) return;
          if (viewMode === 'today') {
            if (data.date === today) {
              list.push({ id: docSnap.id, ...data });
            }
          } else {
            if (data.date === selectedDate) {
              list.push({ id: docSnap.id, ...data });
            }
          }
        });
        list.sort((a, b) => {
          if (a.date === b.date) return (a.tokenNumber || 0) - (b.tokenNumber || 0);
          return a.date < b.date ? -1 : 1;
        });
        setAppointments(list);
      } catch (err) {
        console.error('Appointments fetch error:', err);
        setError('Failed to load appointments.');
      } finally {
        setLoading(false);
      }
    }, (err) => {
      console.error('Snapshot error:', err);
      setError('Failed to load appointments.');
      setLoading(false);
    });

    return () => unsub();
  }, [currentUser, selectedDate, viewMode]);

  const shiftDate = (direction) => {
    const current = new Date(selectedDate);
    const newDate = direction === 'prev' ? subDays(current, 1) : addDays(current, 1);
    setSelectedDate(format(newDate, 'yyyy-MM-dd'));
    setViewMode('custom');
  };

  const filtered = appointments.filter((a) => {
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    const matchesSearch =
      !search ||
      (a.patientName || '').toLowerCase().includes(search.toLowerCase()) ||
      String(a.tokenNumber).includes(search);
    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Appointments</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">View and manage all your appointments</p>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-1">
          <button
            onClick={() => setViewMode('today')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              viewMode === 'today'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            Today
          </button>
          <button
            onClick={() => setViewMode('custom')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              viewMode === 'custom'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            Pick Date
          </button>
        </div>

        {viewMode === 'custom' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => shiftDate('prev')}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <FiChevronLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
              }}
              className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <button
              onClick={() => shiftDate('next')}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <FiChevronRight className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
          </div>
        )}

        <div className="max-w-xs w-full">
          <SearchInput value={search} onChange={setSearch} placeholder="Search patient name or token..." />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              statusFilter === s
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
            }`}
          >
            {s === 'all' ? 'All' : s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No appointments found"
              description="No appointments match your current filters."
            />
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.map((appt, idx) => (
              <div
                key={appt.id}
                className="flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition-colors"
                onClick={() => navigate(`/doctor/consultation/${appt.id}`)}
              >
                <span className="text-xs font-bold text-white bg-blue-500 dark:bg-blue-600 rounded-full w-6 h-6 flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-gray-900 dark:text-white truncate">
                      {appt.patientName || 'Unknown Patient'}
                    </p>
                    <span className="text-xs text-blue-600 dark:text-blue-400 font-mono shrink-0">
                      #{appt.tokenNumber || '—'}
                    </span>
                    <StatusBadge status={appt.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-sm text-gray-500 dark:text-gray-400">
                    <span>{appt.date ? format(new Date(appt.date + 'T00:00:00'), 'dd MMM yyyy') : '—'}</span>
                    <span>{appt.timeSlot || appt.time || '—'}</span>
                    {appt.patientPhone && (
                      <span>{appt.patientPhone}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="text-sm text-gray-500 dark:text-gray-400">
        Showing {filtered.length} of {appointments.length} appointments
      </div>
    </div>
  );
};

export default DoctorAppointments;
