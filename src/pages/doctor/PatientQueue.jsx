import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { StatusBadge, LoadingSpinner, EmptyState, SearchInput } from '../../components/common/CommonComponents';
import { FiUserPlus, FiPhone, FiChevronRight } from 'react-icons/fi';
import toast from 'react-hot-toast';

const STATUS_FILTERS = ['all', 'waiting', 'called', 'in_consultation', 'completed'];

const PatientQueue = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [error, setError] = useState('');

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    setError('');

    const unsub = onSnapshot(collection(db, 'appointments'), (snap) => {
      try {
        const list = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.doctorId === currentUser.uid && data.date === todayStr) {
            list.push({ id: docSnap.id, ...data });
          }
        });
        list.sort((a, b) => (a.tokenNumber || 0) - (b.tokenNumber || 0));
        setAppointments(list);
      } catch (err) {
        console.error('Queue fetch error:', err);
        setError('Failed to load patient queue.');
      } finally {
        setLoading(false);
      }
    }, (err) => {
      console.error('Snapshot error:', err);
      setError('Failed to load patient queue.');
      setLoading(false);
    });

    return () => unsub();
  }, [currentUser, todayStr]);

  const callNextPatient = async () => {
    const nextPatient = appointments.find((a) => a.status === 'waiting');
    if (!nextPatient) {
      toast.error('No waiting patients.');
      return;
    }
    try {
      await updateDoc(doc(db, 'appointments', nextPatient.id), { status: 'called' });
      toast.success(`Called: ${nextPatient.patientName || 'Patient'} Token #${nextPatient.tokenNumber}`);
    } catch (err) {
      console.error('Error calling patient:', err);
      toast.error('Failed to call patient.');
    }
  };

  const filtered = appointments.filter((a) => {
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    const matchesSearch =
      !search ||
      (a.patientName || '').toLowerCase().includes(search.toLowerCase()) ||
      String(a.tokenNumber).includes(search);
    return matchesStatus && matchesSearch;
  });

  const statusCounts = STATUS_FILTERS.reduce((acc, s) => {
    acc[s] = s === 'all' ? appointments.length : appointments.filter((a) => a.status === s).length;
    return acc;
  }, {});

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Patient Queue</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {format(new Date(), 'EEEE, dd MMM yyyy')} &mdash; {appointments.length} patients
          </p>
        </div>
        <button
          onClick={callNextPatient}
          disabled={!appointments.some((a) => a.status === 'waiting')}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
        >
          <FiUserPlus className="h-5 w-5" />
          Call Next
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === s
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
            }`}
          >
            {s === 'all' ? 'All' : s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}{' '}
            <span className="ml-1 text-xs opacity-75">({statusCounts[s]})</span>
          </button>
        ))}
      </div>

      <div className="max-w-md">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by patient name or token..." />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No patients found"
          description="No appointments match your current filters."
        />
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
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
                    <span>{appt.timeSlot || appt.time || '—'}</span>
                    {appt.patientPhone && (
                      <span className="flex items-center gap-1">
                        <FiPhone className="h-3 w-3" /> {appt.patientPhone}
                      </span>
                    )}
                  </div>
                </div>
                <FiChevronRight className="h-5 w-5 text-gray-400 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientQueue;
