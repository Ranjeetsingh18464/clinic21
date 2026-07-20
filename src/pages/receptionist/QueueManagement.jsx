import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import { StatusBadge, LoadingSpinner, EmptyState } from '../../components/common/CommonComponents';
import { FiPhone, FiArrowRight, FiX, FiClock, FiUser, FiArrowLeft } from 'react-icons/fi';
import { ConfirmDialog } from '../../components/common/CommonComponents';
import toast from 'react-hot-toast';

const STATUS_ORDER = ['called', 'in_consultation', 'waiting', 'completed', 'cancelled', 'no_show'];
const NEXT_STATUS = {
  waiting: 'called',
  called: 'in_consultation',
  in_consultation: 'completed',
};

const STATUS_LABELS = {
  called: 'Called',
  in_consultation: 'In Consultation',
  waiting: 'Waiting',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No Show',
};

const QueueManagement = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [confirmDialog, setConfirmDialog] = useState({ open: false, apt: null, action: '' });

  useEffect(() => {
    if (!userProfile?.clinicId) return;
    const todayStr = format(new Date(), 'yyyy-MM-dd');

    const unsubscribe = onSnapshot(collection(db, 'appointments'), (snapshot) => {
      const items = [];
      snapshot.forEach((d) => {
        const data = d.data();
        if (data.clinicId === userProfile.clinicId && data.date === todayStr) {
          items.push({ id: d.id, ...data });
        }
      });
      items.sort((a, b) => (a.tokenNumber || '').localeCompare(b.tokenNumber || ''));
      setAppointments(items);
      setLoading(false);
    }, (err) => {
      console.error('Real-time error:', err);
      toast.error('Failed to load queue');
      setLoading(false);
    });

    return unsubscribe;
  }, [userProfile]);

  const updateStatus = async (apt, newStatus) => {
    try {
      await updateDoc(doc(db, 'appointments', apt.id), { status: newStatus });
      toast.success(`Status updated to ${STATUS_LABELS[newStatus]}`);
    } catch (err) {
      console.error('Update error:', err);
      toast.error('Failed to update status');
    }
    setConfirmDialog({ open: false, apt: null, action: '' });
  };

  const handleStatusChange = (apt, action) => {
    if (action === 'next') {
      const next = NEXT_STATUS[apt.status];
      if (next) updateStatus(apt, next);
    } else {
      setConfirmDialog({ open: true, apt, action });
    }
  };

  const grouped = {
    called: appointments.filter((a) => a.status === 'called'),
    in_consultation: appointments.filter((a) => a.status === 'in_consultation'),
    waiting: appointments.filter((a) => a.status === 'waiting'),
    completed: appointments.filter((a) => a.status === 'completed'),
    cancelled: appointments.filter((a) => a.status === 'cancelled'),
    no_show: appointments.filter((a) => a.status === 'no_show'),
  };

  const waitingCount = grouped.waiting.length + grouped.called.length + grouped.in_consultation.length;
  const estWait = grouped.waiting.length * 15;

  if (loading) {
    return <div className="flex items-center justify-center h-96"><LoadingSpinner /></div>;
  }

  const renderSection = (status, apts) => {
    if (apts.length === 0) return null;
    return (
      <div key={status} className="mb-6">
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
          {STATUS_LABELS[status]} ({apts.length})
        </h3>
        <div className="space-y-2">
          {apts.map((apt) => (
            <div key={apt.id} className={`flex items-center justify-between p-4 rounded-xl border transition-colors ${
              apt.status === 'called' ? 'border-blue-300 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-700' :
              apt.status === 'in_consultation' ? 'border-purple-300 bg-purple-50 dark:bg-purple-900/20 dark:border-purple-700' :
              apt.status === 'completed' ? 'border-green-200 bg-green-50 dark:bg-green-900/10 dark:border-green-800' :
              'border-gray-200 bg-white dark:bg-gray-800 dark:border-gray-700'
            }`}>
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Token</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{apt.tokenNumber}</p>
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{apt.patientName}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{apt.doctorName} &middot; {apt.timeSlot}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={apt.status} />
                {apt.status !== 'completed' && apt.status !== 'cancelled' && apt.status !== 'no_show' && (
                  <>
                    {apt.status === 'waiting' && (
                      <button onClick={() => handleStatusChange(apt, 'next')} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors">
                        Call
                      </button>
                    )}
                    {apt.status !== 'waiting' && (
                      <button onClick={() => handleStatusChange(apt, 'next')} className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 transition-colors">
                        <FiArrowRight className="h-3.5 w-3.5" /> Next
                      </button>
                    )}
                    <button onClick={() => handleStatusChange(apt, 'cancelled')} className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors">
                      <FiX className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
            <FiArrowLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
          </button>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Queue Management</h1>
        </div>
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
            <FiClock className="h-4 w-4" />
            <span>In Queue: <span className="font-medium text-gray-900 dark:text-white">{waitingCount}</span></span>
          </div>
          <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
            <FiUser className="h-4 w-4" />
            <span>Est. Wait: <span className="font-medium text-gray-900 dark:text-white">{estWait} min</span></span>
          </div>
        </div>
      </div>

      {appointments.length === 0 ? (
        <EmptyState title="No Appointments" description="No appointments scheduled for today." />
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 md:p-6">
          {renderSection('called', grouped.called)}
          {renderSection('in_consultation', grouped.in_consultation)}
          {renderSection('waiting', grouped.waiting)}
          {renderSection('completed', grouped.completed)}
          {renderSection('cancelled', grouped.cancelled)}
          {renderSection('no_show', grouped.no_show)}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDialog.open}
        onClose={() => setConfirmDialog({ open: false, apt: null, action: '' })}
        onConfirm={() => {
          if (confirmDialog.apt) {
            updateStatus(confirmDialog.apt, confirmDialog.action);
          }
        }}
        title={confirmDialog.action === 'cancelled' ? 'Cancel Appointment' : 'Mark as No Show'}
        message={confirmDialog.action === 'cancelled' ? 'Are you sure you want to cancel this appointment?' : 'Are you sure you want to mark this as a no show?'}
      />
    </div>
  );
};

export default QueueManagement;
