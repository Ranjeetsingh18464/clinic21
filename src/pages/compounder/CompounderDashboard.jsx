import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { FiPrinter, FiArrowRight, FiCheckCircle, FiClock, FiActivity, FiClipboard } from 'react-icons/fi';
import { format } from 'date-fns';
import { db } from '../../firebase';
import { StatCard, LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { useAuth } from '../../contexts/AuthContext';

const CompounderDashboard = () => {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [pendingPrescriptions, setPendingPrescriptions] = useState([]);
  const [todayProcedures, setTodayProcedures] = useState([]);
  const [stats, setStats] = useState({
    pendingPrescriptions: 0,
    dispensedToday: 0,
    injectionsToday: 0,
  });

  useEffect(() => {
    if (!currentUser || !userProfile?.clinicId) return;
    setLoading(true);

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const cid = userProfile.clinicId;

    const unsubPending = onSnapshot(
      collection(db, 'prescriptions'),
      (snap) => {
        const list = [];
        let dispensedToday = 0;
        snap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === cid && data.status === 'pending') {
            list.push({ id: d.id, ...data });
          }
          if (data.clinicId === cid && data.status === 'dispensed' && data.dispensedAt >= todayStr) {
            dispensedToday++;
          }
        });
        list.sort((a, b) => (a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : 0));
        setPendingPrescriptions(list.slice(0, 10));
        setStats((s) => ({ ...s, pendingPrescriptions: list.length, dispensedToday }));
        setLoading(false);
      },
      (err) => {
        toast.error('Failed to load prescriptions');
        setLoading(false);
      }
    );

    const unsubProcedures = onSnapshot(
      collection(db, 'procedures'),
      (snap) => {
        const todayStart = format(new Date(), 'yyyy-MM-dd');
        const procs = [];
        let injectionsToday = 0;
        snap.forEach((d) => {
          const data = d.data();
          if (data.clinicId === cid) {
            const procDate = data.date ? data.date.substring(0, 10) : '';
            if (procDate === todayStart) {
              procs.push({ id: d.id, ...data });
              if (data.type === 'injection') injectionsToday++;
            }
          }
        });
        procs.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
        setTodayProcedures(procs);
        setStats((s) => ({ ...s, injectionsToday }));
      },
      (err) => {
        toast.error('Failed to load procedures');
      }
    );

    return () => {
      unsubPending();
      unsubProcedures();
    };
  }, [currentUser, userProfile?.clinicId]);

  if (loading) return <LoadingSpinner />;

  if (!userProfile?.clinicId) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Compounder Dashboard</h1>
        </div>
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700 rounded-xl p-6 text-center">
          <p className="text-yellow-800 dark:text-yellow-200 font-medium">
            Your account is not assigned to any clinic.
          </p>
          <p className="text-yellow-600 dark:text-yellow-400 text-sm mt-2">
            Please ask your admin to assign you to a clinic.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Compounder Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          {format(new Date(), 'EEEE, MMMM d, yyyy')}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon="⏰"
          title="Pending Prescriptions"
          value={stats.pendingPrescriptions}
          color="yellow"
          onClick={() => navigate('/compounder/prescriptions')}
        />
        <StatCard
          icon="✅"
          title="Dispensed Today"
          value={stats.dispensedToday}
          color="green"
          onClick={() => navigate('/compounder/dispensing')}
        />
        <StatCard
          icon="💉"
          title="Injections Today"
          value={stats.injectionsToday}
          color="blue"
          onClick={() => navigate('/compounder/procedures?type=injection')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Pending Prescriptions</h2>
            <button
              onClick={() => navigate('/compounder/prescriptions')}
              className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 flex items-center gap-1"
            >
              View All <FiArrowRight size={14} />
            </button>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {pendingPrescriptions.length === 0 ? (
              <div className="p-6"><EmptyState title="No pending prescriptions" /></div>
            ) : (
              pendingPrescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/compounder/dispensing?prescriptionId=${rx.id}`)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white truncate">
                        {rx.patientName || 'Unknown Patient'}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                        Dr. {rx.doctorName || 'Unknown'} &middot; {rx.medicines?.length || 0} medicine(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-gray-400 hidden sm:block">
                        {rx.createdAt ? format(new Date(rx.createdAt), 'MMM d, h:mm a') : '—'}
                      </span>
                      <span className="px-2 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 rounded-full text-xs font-medium">
                        Pending
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Quick Actions</h2>
          </div>
          <div className="p-4 space-y-3">
            <button
              onClick={() => navigate('/compounder/dispensing')}
              className="w-full flex items-center gap-3 p-4 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/40 rounded-lg transition-colors text-left"
            >
              <FiCheckCircle className="text-blue-600 dark:text-blue-400 shrink-0" size={20} />
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Dispense Medicine</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Issue medicines for prescriptions</p>
              </div>
            </button>
            <button
              onClick={() => navigate('/compounder/procedures')}
              className="w-full flex items-center gap-3 p-4 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/20 dark:hover:bg-purple-900/40 rounded-lg transition-colors text-left"
            >
              <FiActivity className="text-purple-600 dark:text-purple-400 shrink-0" size={20} />
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Record Procedures</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Injections, dressings & more</p>
              </div>
            </button>
            <button
              onClick={() => navigate('/compounder/prescriptions')}
              className="w-full flex items-center gap-3 p-4 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/40 rounded-lg transition-colors text-left"
            >
              <FiPrinter className="text-green-600 dark:text-green-400 shrink-0" size={20} />
              <div>
                <p className="font-medium text-gray-900 dark:text-white">View Prescriptions</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Browse all prescriptions</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Today's Procedures</h2>
          <button
            onClick={() => navigate('/compounder/procedures')}
            className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 flex items-center gap-1"
          >
            View All <FiArrowRight size={14} />
          </button>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {todayProcedures.length === 0 ? (
            <div className="p-6"><EmptyState title="No procedures recorded today" /></div>
          ) : (
            todayProcedures.map((proc) => (
              <div key={proc.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${proc.completed ? 'bg-green-500' : 'bg-yellow-500'}`} />
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white truncate">{proc.patientName}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 capitalize truncate">
                      {proc.type} &mdash; {proc.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-gray-400 hidden sm:block">
                    {proc.date ? format(new Date(proc.date), 'h:mm a') : '—'}
                  </span>
                  {proc.completed ? (
                    <span className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs font-medium">
                      Done
                    </span>
                  ) : (
                    <span className="px-2 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 rounded-full text-xs font-medium">
                      Pending
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default CompounderDashboard;
