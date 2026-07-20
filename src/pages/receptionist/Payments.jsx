import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, getDocs, addDoc, updateDoc, doc } from 'firebase/firestore';
import { format } from 'date-fns';
import { LoadingSpinner, EmptyState, Modal } from '../../components/common/CommonComponents';
import { FiDollarSign, FiPrinter, FiCheckCircle, FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';

const PAYMENT_METHODS = ['Cash', 'Card', 'UPI', 'Other'];

const Payments = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [pendingAppointments, setPendingAppointments] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [processing, setProcessing] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');

  const fetchData = async () => {
    if (!userProfile?.clinicId) return;
    setLoading(true);
    try {
      const todayStr = format(new Date(), 'yyyy-MM-dd');

      const pendingSnap = await getDocs(collection(db, 'appointments'));
      const pending = [];
      pendingSnap.forEach((d) => {
        const data = d.data();
        if (data.clinicId === userProfile.clinicId && data.date === todayStr && data.status === 'completed' && data.paymentStatus !== 'paid') {
          pending.push({ id: d.id, ...data });
        }
      });
      setPendingAppointments(pending);

      const historySnap = await getDocs(collection(db, 'payments'));
      const history = [];
      historySnap.forEach((d) => {
        const data = d.data();
        if (data.clinicId === userProfile.clinicId && data.date === todayStr) {
          history.push({ id: d.id, ...data });
        }
      });
      history.sort((a, b) => (a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : 0));
      setPaymentHistory(history);
    } catch (err) {
      console.error('Fetch error:', err);
      toast.error('Failed to load payment data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userProfile]);

  const openPayment = (apt) => {
    setSelectedAppointment(apt);
    setAmount(String(apt.fee || 500));
    setPaymentMethod('Cash');
    setShowPayModal(true);
  };

  const handlePayment = async () => {
    if (!amount || Number(amount) <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setProcessing(true);
    try {
      const receiptNo = `R${format(new Date(), 'yyyyMMddHHmmss')}`;
      const paymentData = {
        receiptNo,
        appointmentId: selectedAppointment.id,
        patientId: selectedAppointment.patientId,
        patientName: selectedAppointment.patientName,
        doctorName: selectedAppointment.doctorName,
        amount: Number(amount),
        paymentMethod,
        date: format(new Date(), 'yyyy-MM-dd'),
        clinicId: userProfile.clinicId,
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'payments'), paymentData);
      await updateDoc(doc(db, 'appointments', selectedAppointment.id), { paymentStatus: 'paid' });

      setReceipt({ id: docRef.id, ...paymentData });
      setShowPayModal(false);
      setShowReceipt(true);
      toast.success('Payment recorded successfully!');
      fetchData();
    } catch (err) {
      console.error('Payment error:', err);
      toast.error('Failed to record payment');
    } finally {
      setProcessing(false);
    }
  };

  const todayTotal = paymentHistory.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return <div className="flex items-center justify-center h-96"><LoadingSpinner /></div>;
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
          <FiArrowLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
        </button>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Payments</h1>
      </div>

      <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4 flex items-center gap-3">
        <FiDollarSign className="h-6 w-6 text-green-600 dark:text-green-400" />
        <div>
          <p className="text-sm text-green-600 dark:text-green-400">Today's Collection</p>
          <p className="text-2xl font-bold text-green-700 dark:text-green-300">{'\u20B9'}{todayTotal.toLocaleString()}</p>
        </div>
        <span className="ml-auto text-sm text-green-600 dark:text-green-400">{paymentHistory.length} transactions</span>
      </div>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
        <button onClick={() => setActiveTab('pending')} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
          activeTab === 'pending' ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
        }`}>Pending ({pendingAppointments.length})</button>
        <button onClick={() => setActiveTab('history')} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
          activeTab === 'history' ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
        }`}>History ({paymentHistory.length})</button>
      </div>

      {activeTab === 'pending' && (
        pendingAppointments.length === 0 ? (
          <EmptyState title="All Clear" description="No pending payments for today." />
        ) : (
          <div className="space-y-3">
            {pendingAppointments.map((apt) => (
              <div key={apt.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{apt.patientName}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{apt.doctorName} &middot; {apt.tokenNumber}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-gray-900 dark:text-white">{'\u20B9'}{apt.fee || 500}</span>
                  <button onClick={() => openPayment(apt)} className="flex items-center gap-1 px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 transition-colors">
                    <FiDollarSign className="h-4 w-4" /> Collect
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'history' && (
        paymentHistory.length === 0 ? (
          <EmptyState title="No History" description="No payments recorded today." />
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Receipt</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Patient</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Amount</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Method</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {paymentHistory.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">{p.receiptNo}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{p.patientName}</td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">{'\u20B9'}{p.amount}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{p.paymentMethod}</td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{p.createdAt ? format(new Date(p.createdAt), 'hh:mm a') : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      <Modal isOpen={showPayModal} onClose={() => setShowPayModal(false)} title="Collect Payment" size="sm">
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">Patient</p>
            <p className="font-medium text-gray-900 dark:text-white">{selectedAppointment?.patientName}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Amount ({'\u20B9'})</label>
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min="0"
              className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Payment Method</label>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button key={m} onClick={() => setPaymentMethod(m)} className={`p-2 rounded-lg border text-sm transition-colors ${
                  paymentMethod === m ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400' : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}>{m}</button>
              ))}
            </div>
          </div>
          <button onClick={handlePayment} disabled={processing} className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors">
            {processing ? 'Processing...' : 'Confirm Payment'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={showReceipt} onClose={() => { setShowReceipt(false); setReceipt(null); }} title="Payment Receipt" size="sm">
        {receipt && (
          <div id="receipt-area" className="text-center space-y-4">
            <FiCheckCircle className="mx-auto h-12 w-12 text-green-500" />
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Payment Received</h3>
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 text-left text-sm space-y-2">
              <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Receipt No</span><span className="font-medium text-gray-900 dark:text-white">{receipt.receiptNo}</span></div>
              <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Patient</span><span className="font-medium text-gray-900 dark:text-white">{receipt.patientName}</span></div>
              <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Doctor</span><span className="font-medium text-gray-900 dark:text-white">{receipt.doctorName}</span></div>
              <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Amount</span><span className="font-medium text-green-600 dark:text-green-400">{'\u20B9'}{receipt.amount}</span></div>
              <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Method</span><span className="font-medium text-gray-900 dark:text-white">{receipt.paymentMethod}</span></div>
              <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Date</span><span className="font-medium text-gray-900 dark:text-white">{receipt.date}</span></div>
            </div>
            <button onClick={handlePrint} className="flex items-center gap-2 mx-auto px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors no-print">
              <FiPrinter className="h-4 w-4" /> Print Receipt
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Payments;
