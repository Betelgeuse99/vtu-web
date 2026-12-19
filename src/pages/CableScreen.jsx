import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import TopBar from '../components/TopBar';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/helpers';
import { idempotencyFor, clearIdempotency, purchaseErrorMessage } from '../utils/clientRequest';
import { CABLE_LOGOS } from '../utils/providerLogos';

const PROVIDERS = [
  { id: 'gotv', name: 'GOtv', color: '#006B3F', logo: CABLE_LOGOS.gotv },
  { id: 'dstv', name: 'DStv', color: '#003B73', logo: CABLE_LOGOS.dstv },
  { id: 'startimes', name: 'StarTimes', color: '#E30613', logo: CABLE_LOGOS.startimes },
  { id: 'showmax', name: 'Showmax', color: '#000000', logo: CABLE_LOGOS.showmax },
];

export default function CableScreen() {
  const { wallet, fetchBalance } = useAuth();
  const navigate = useNavigate();
  const [provider, setProvider] = useState(null);
  const [cardNo, setCardNo] = useState('');
  const [verifyData, setVerifyData] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [plans, setPlans] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [pending, setPending] = useState(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!success && !pending) return;
    const t = setTimeout(() => navigate('/dashboard'), 2500);
    return () => clearTimeout(t);
  }, [success, pending, navigate]);

  useEffect(() => {
    if (provider) {
      API.get(`/vtu/cable/plans?cable_name=${provider.id}`)
        .then((res) => setPlans(Array.isArray(res.data.data) ? res.data.data : []))
        .catch(() => setPlans([]));
    }
  }, [provider]);

  const handleVerify = async () => {
    if (!cardNo || !provider) return;
    setVerifying(true);
    try {
      const res = await API.post('/vtu/cable/verify', { cable_name: provider.id, card_no: cardNo });
      if (res.data.success) setVerifyData(res.data.data);
      else setError(res.data.message || 'Verification failed');
    } catch (err) { setError(err.response?.data?.message || 'Verification failed'); }
    setVerifying(false);
  };

  const planPrice = selectedPlan ? Number(selectedPlan.amount ?? selectedPlan.plan_amount ?? 0) : 0;
  const balance = Number(wallet.balance) || 0;

  const handleBuy = async () => {
    if (!selectedPlan || !cardNo || !phone || inFlightRef.current || loading) return;
    inFlightRef.current = true;
    setLoading(true);
    setError('');
    const payload = {
      cable_type: provider.id, card_no: cardNo, phone_number: phone, amount: planPrice,
      Customer: verifyData?.customerName || '',
    };
    try {
      const res = await API.post('/vtu/cable/purchase', {
        ...payload,
        client_request_id: idempotencyFor(payload),
      });
      clearIdempotency();
      if (res.data.success) {
        const entry = { ...selectedPlan, reference: res.data.reference, message: res.data.message };
        if (res.data.status === 'pending') setPending(entry);
        else setSuccess(entry);
        if (res.data.balance !== undefined) { localStorage.setItem('vtu_wallet', JSON.stringify({ balance: res.data.balance })); } fetchBalance(true);
      }
      else setError(res.data.message || 'Purchase failed');
    } catch (err) {
      if (err.response) clearIdempotency();
      setError(purchaseErrorMessage(err));
    }
    inFlightRef.current = false;
    setLoading(false);
  };

  if (success || pending) {
    // Auto-return to dashboard is scheduled by the effect above.
    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0A192F]">
        <TopBar title="Cable TV" onBack={() => { setSuccess(null); setPending(null); }} />
        <div className="px-6 pt-10 text-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${pending ? 'bg-amber-100' : 'bg-emerald-100'}`}>
            {pending
              ? <svg className="w-10 h-10 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              : <svg className="w-10 h-10 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>}
          </div>
          <h2 className="text-xl font-bold text-[#0A192F] dark:text-white mb-1">{pending ? 'Subscription Being Processed' : 'Cable Subscription Successful!'}</h2>
          <p className="text-gray-500 dark:text-slate-400 text-sm">{pending ? 'Your cable subscription is being delivered.' : `${success.product_name} — ${formatCurrency(success.amount)}`}</p>
          {(pending?.reference || success?.reference) && <p className="text-gray-400 text-xs mt-1">Ref: {pending?.reference || success?.reference}</p>}
          <p className="text-[11px] text-emerald-600 mt-3 font-medium">Returning to dashboard...</p>
          <button onClick={() => navigate('/dashboard')} className="w-full py-4 mt-8 bg-[#0A192F] dark:bg-[#D4AF37] text-[#D4AF37] dark:text-[#0A192F] rounded-xl font-bold">Go to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0A192F]">
      <TopBar title="Cable TV" onBack />
      <div className="px-5 pt-4 space-y-5">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-4 border border-gray-100 dark:border-slate-700">
          <p className="text-[12px] font-black text-gray-600 dark:text-slate-400 tracking-[0.5px] mb-3 uppercase">Select Provider</p>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {PROVIDERS.map((p) => (
              <button key={p.id} onClick={() => { setProvider(p); setVerifyData(null); setSelectedPlan(null); }} className={`min-w-[90px] h-[90px] rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all shrink-0 bg-white dark:bg-[#1E293B] ${provider?.id === p.id ? 'border-[#D4AF37]' : 'border-gray-200 dark:border-slate-700'}`}>
                <img src={p.logo} alt={`${p.name} logo`} className="w-10 h-10 rounded-lg object-contain" draggable={false} />
                <span className={`text-[11px] font-bold ${provider?.id === p.id ? 'text-[#D4AF37]' : 'text-gray-600 dark:text-slate-300'}`}>{p.name}</span>
              </button>
            ))}
          </div>
        </div>

        {provider && (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-4 border border-gray-100 dark:border-slate-700">
            <p className="text-[12px] font-black text-gray-600 dark:text-slate-400 tracking-[0.5px] mb-3 uppercase">Smart Card / IUC Number</p>
            <div className="flex gap-2">
              <input type="text" value={cardNo} onChange={(e) => setCardNo(e.target.value)} placeholder="Enter card number" className="flex-1 border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#0A192F]" />
              <button onClick={handleVerify} disabled={verifying || !cardNo} className="px-4 py-2 border border-[#0A192F] rounded-xl text-[#0A192F] dark:text-white text-xs font-bold disabled:opacity-50">{verifying ? '...' : 'Verify'}</button>
            </div>
          </div>
        )}

        {verifyData && (
          <div className="bg-[#ECFDF5] rounded-xl p-4 border border-[#10B981]/20">
            <p className="text-[12px] font-black text-[#065F46] mb-2">Verification Successful</p>
            <p className="text-sm text-[#0A192F] dark:text-white">Name: <span className="font-bold">{verifyData.customerName}</span></p>
            <p className="text-sm text-[#0A192F] dark:text-white">Current Plan: <span className="font-bold">{verifyData.currentBouquet}</span></p>
          </div>
        )}

        {verifyData && plans.length > 0 && (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-4 border border-gray-100 dark:border-slate-700">
            <label className="text-xs font-medium text-gray-600 dark:text-slate-400 mb-1 block">Select Plan</label>
            <select value={selectedPlan?.id || ''} onChange={(e) => setSelectedPlan(plans.find(p => p.id === e.target.value))} className="w-full border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#0A192F] bg-white dark:bg-[#1E293B]">
              <option value="">Choose a plan</option>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.product_name} — {formatCurrency(p.amount)}</option>)}
            </select>
          </div>
        )}

        {selectedPlan && (
          <>
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-slate-400 mb-1 block">Phone Number</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="08012345678" className="w-full bg-white dark:bg-[#1E293B] border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3.5 text-sm focus:outline-none focus:border-[#0A192F]" />
            </div>
            {error && <p className="text-red-500 text-xs">{error}</p>}
            {planPrice > 0 && balance < planPrice && (
              <p className="text-red-500 text-[11px]">Insufficient balance — please fund your wallet first.</p>
            )}
            <button onClick={handleBuy} disabled={loading || !phone || planPrice <= 0 || balance < planPrice} className="w-full py-4 bg-[#0A192F] dark:bg-[#D4AF37] text-[#D4AF37] dark:text-[#0A192F] rounded-xl text-[16px] font-bold disabled:opacity-50 active:scale-[0.98] transition-transform flex items-center justify-center">
              {loading ? <div className="w-5 h-5 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" /> : 'PAY SUBSCRIPTION'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
