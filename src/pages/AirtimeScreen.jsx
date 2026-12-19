import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import TopBar from '../components/TopBar';
import NetworkSelector from '../components/NetworkSelector';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/helpers';
import { idempotencyFor, clearIdempotency, purchaseErrorMessage } from '../utils/clientRequest';

const PHONE_PREFIXES = {
  mtn: ['0803', '0806', '0816', '0903', '0906', '0703', '0706'],
  airtel: ['0802', '0808', '0812', '0708', '0902', '0908'],
  glo: ['0805', '0807', '0815', '0905', '0705'],
  '9mobile': ['0809', '0817', '0909', '0817'],
};

export default function AirtimeScreen() {
  const { wallet, fetchBalance } = useAuth();
  const navigate = useNavigate();
  const [network, setNetwork] = useState(null);
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [pending, setPending] = useState(null);
  const [airtimeConfig, setAirtimeConfig] = useState(null);
  const [configError, setConfigError] = useState('');
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!success && !pending) return;
    const t = setTimeout(() => navigate('/dashboard'), 2500);
    return () => clearTimeout(t);
  }, [success, pending, navigate]);

  // Minimum airtime follows the ACTIVE provider: Alrahuz ₦100, Bigisub ₦25.
  useEffect(() => {
    let active = true;
    API.get('/vtu/airtime/config')
      .then((res) => {
        if (!active) return;
        if (res.data?.success) {
          setAirtimeConfig(res.data);
          setConfigError('');
        } else {
          setConfigError(res.data?.message || 'Could not load airtime limits. Please try again.');
        }
      })
      .catch(() => {
        if (active) setConfigError('Could not load airtime limits. Check your connection and try again.');
      });
    return () => { active = false; };
  }, []);

  const isMismatch = network && phone.length >= 4 && !PHONE_PREFIXES[network.slug]?.includes(phone.slice(0, 4));
  // Fail safe: until the provider config loads, assume the higher (Alrahuz) minimum.
  const providerFloor = Number(airtimeConfig?.min_amount) || 100;
  // Per-network minimum for the active provider: Alrahuz ₦100 all networks;
  // Bigisub MTN ₦25, Airtel/Glo/9mobile ₦50.
  const minAmt = network
    ? (Number(airtimeConfig?.min_by_network?.[network.slug]) || providerFloor)
    : providerFloor;
  const providerLabel = airtimeConfig?.provider_label || 'the active provider';
  const minLabel = network ? `${providerLabel} ${network.name}` : providerLabel;
  const amountNum = Number(amount) || 0;
  const belowMin = amount !== '' && amountNum < minAmt;
  const insufficient = amount !== '' && wallet.balance < amountNum;
  const canBuy = Boolean(airtimeConfig) && network && phone.length === 11 && amountNum >= minAmt && !insufficient && !loading;

  const handleBuy = async () => {
    if (inFlightRef.current || loading) return;
    inFlightRef.current = true;
    setLoading(true);
    setError('');
    const payload = { network: network.slug, phone_number: phone, amount: Number(amount) };
    try {
      const res = await API.post('/vtu/airtime/purchase', {
        ...payload,
        client_request_id: idempotencyFor(payload),
      });
      clearIdempotency();
      if (res.data.success) {
        if (res.data.status === 'pending') {
          // Order accepted but delivery pending — never claim success yet.
          setPending({ amount, reference: res.data.reference, message: res.data.message });
        } else {
          setSuccess({ amount, reference: res.data.reference });
        }
        // Update balance from API response immediately
        if (res.data.balance !== undefined) {
          const wb = { balance: res.data.balance };
          localStorage.setItem('vtu_wallet', JSON.stringify(wb));
        }
        fetchBalance(true);
      } else {
        setError(res.data.message || 'Purchase failed');
      }
    } catch (err) {
      if (err.response) clearIdempotency();
      setError(purchaseErrorMessage(err));
    }
    inFlightRef.current = false;
    setLoading(false);
  };

  if (success) {
    // Auto-return to dashboard is scheduled by the effect above.
    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0A192F]">
        <TopBar title="Airtime Top-up" onBack={() => setSuccess(null)} />
        <div className="px-6 pt-10 text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-10 h-10 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
          </div>
          <h2 className="text-xl font-bold text-[#0A192F] dark:text-white mb-1">Airtime Purchase Successful!</h2>
          <p className="text-gray-500 dark:text-slate-400 text-sm mb-2">{formatCurrency(success.amount)} airtime sent to {phone}</p>
          <p className="text-gray-400 text-xs">Ref: {success.reference}</p>
          <p className="text-[11px] text-emerald-600 mt-3 font-medium">Returning to dashboard...</p>
          <button onClick={() => navigate('/dashboard')} className="w-full py-4 mt-8 bg-[#0A192F] dark:bg-[#D4AF37] text-[#D4AF37] dark:text-[#0A192F] rounded-xl font-bold">Go to Dashboard</button>
        </div>
      </div>
    );
  }

  if (pending) {
    // Auto-return to dashboard is scheduled by the effect above.
    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0A192F]">
        <TopBar title="Airtime Top-up" onBack={() => setPending(null)} />
        <div className="px-6 pt-10 text-center">
          <div className="w-20 h-20 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-10 h-10 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
          <h2 className="text-xl font-bold text-[#0A192F] dark:text-white mb-1">Airtime Being Processed</h2>
          <p className="text-gray-500 dark:text-slate-400 text-sm mb-2">{formatCurrency(pending.amount)} airtime to {phone} is on its way.</p>
          <p className="text-gray-400 text-xs">Ref: {pending.reference}</p>
          <p className="text-[11px] text-amber-600 mt-3 font-medium">Returning to dashboard...</p>
          <button onClick={() => navigate('/dashboard')} className="w-full py-4 mt-8 bg-[#0A192F] dark:bg-[#D4AF37] text-[#D4AF37] dark:text-[#0A192F] rounded-xl font-bold">Go to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0A192F]">
      <TopBar title="Airtime Top-up" onBack />
      <div className="px-5 pt-4 space-y-5">
        <div>
          <p className="text-[#0A192F] dark:text-white font-bold text-sm mb-3">Select Network</p>
          <NetworkSelector selected={network} onSelect={setNetwork} />
        </div>

        <div>
          <label className="text-xs font-medium text-gray-600 dark:text-slate-400 mb-1 block">Phone Number</label>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="08012345678" className="w-full bg-white dark:bg-[#1E293B] dark:text-white border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3.5 text-sm focus:outline-none focus:border-[#0A192F]" />
        </div>

        {isMismatch && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
            <span className="text-[12px] text-[#B45309]">This number may not belong to {network?.name?.toUpperCase()}. Please double-check.</span>
          </div>
        )}

        <div>
          <label className="text-xs font-medium text-gray-600 dark:text-slate-400 mb-1 block">Amount (₦)</label>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Min ${formatCurrency(minAmt)}`} className="w-full bg-white dark:bg-[#1E293B] dark:text-white border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3.5 text-sm focus:outline-none focus:border-[#0A192F]" />
          <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-1">Minimum for {minLabel}: {formatCurrency(minAmt)}</p>
          {configError && <p className="text-red-500 text-xs mt-1">{configError}</p>}
          {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
          {belowMin && (
            <p className="text-amber-600 dark:text-amber-400 text-xs mt-1">Minimum airtime for {minLabel} is {formatCurrency(minAmt)}. Increase the amount to continue.</p>
          )}
          {amount && insufficient && (
            <p className="text-red-500 text-xs mt-1">Insufficient wallet balance. Available: {formatCurrency(wallet.balance)}</p>
          )}
        </div>

        {!belowMin && (
          <button onClick={handleBuy} disabled={!canBuy} className="w-full py-4 bg-[#0A192F] dark:bg-[#D4AF37] text-[#D4AF37] dark:text-[#0A192F] rounded-xl text-base font-bold disabled:opacity-50 active:scale-[0.98] transition-transform flex items-center justify-center">
            {loading ? <div className="w-5 h-5 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" /> : 'Buy Airtime'}
          </button>
        )}
      </div>
    </div>
  );
}
