import React, { useEffect, useState } from 'react';
import { CreditCard, Wallet, CheckCircle2, Sparkles } from 'lucide-react';
import { apiFetch, formatMoney } from '../api';
import type { AdAccount, PaymentTransaction } from '../types';

interface Props {
  onBalanceUpdated: () => void;
}

export const BillingView: React.FC<Props> = ({ onBalanceUpdated }) => {
  const [account, setAccount] = useState<AdAccount | null>(null);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [gateways, setGateways] = useState<{ razorpayConfigured: boolean; stripeConfigured: boolean }>({
    razorpayConfigured: false,
    stripeConfigured: false,
  });
  const [amountMajor, setAmountMajor] = useState('2500');
  const [provider, setProvider] = useState<'razorpay' | 'stripe'>('razorpay');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const load = async () => {
    const res = await apiFetch<{
      adAccount: AdAccount;
      transactions: PaymentTransaction[];
      gateways: { razorpayConfigured: boolean; stripeConfigured: boolean };
    }>('/api/billing/summary');
    setAccount(res.adAccount);
    setTransactions(res.transactions);
    setGateways(res.gateways);
  };

  useEffect(() => {
    load().catch(console.error);
  }, []);

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const amountPaise = Math.round(Number(amountMajor) * 100);
      const order = await apiFetch<{
        mode: 'live' | 'sandbox';
        txnId: string;
        checkoutUrl?: string;
      }>('/api/billing/topup/create', {
        method: 'POST',
        body: JSON.stringify({
          amountPaise,
          provider,
          currency: account?.currency || 'INR',
        }),
      });

      if (order.mode === 'live' && order.checkoutUrl) {
        window.location.href = order.checkoutUrl;
        return;
      }

      // Sandbox / instant verification flow when live keys are not configured
      await apiFetch('/api/billing/topup/verify', {
        method: 'POST',
        body: JSON.stringify({ txnId: order.txnId }),
      });

      setMessage(`Successfully added ${formatMoney(amountPaise, account?.currency)} to your Ad Wallet.`);
      await load();
      onBalanceUpdated();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Top-up failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Prepaid Ad Wallet</span>
            <Wallet className="w-4 h-4 text-[#0066E0]" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {account ? formatMoney(account.wallet_balance_paise, account.currency) : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">Available for live CPC & CPM auctions</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Lifetime Ad Spend</span>
            <CreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {account ? formatMoney(account.total_spent_paise, account.currency) : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">Account ID: {account?.id || '—'}</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500 mb-2">Gateway Status</div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-700">Razorpay (UPI / Cards)</span>
              <span className={gateways.razorpayConfigured ? 'text-emerald-600' : 'text-amber-600'}>
                {gateways.razorpayConfigured ? 'Live Keys Active' : 'Sandbox Ready'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-700">Stripe (Global Cards)</span>
              <span className={gateways.stripeConfigured ? 'text-emerald-600' : 'text-amber-600'}>
                {gateways.stripeConfigured ? 'Live Keys Active' : 'Sandbox Ready'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleTopUp} className="p-6 rounded-2xl bg-white border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Add Funds to Ad Wallet</h3>
            <p className="text-xs text-slate-500">Instant credit via Razorpay or Stripe</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-[#0066E0] text-xs">
            <Sparkles className="w-3.5 h-3.5" />
            {gateways.razorpayConfigured || gateways.stripeConfigured ? 'Live Mode' : 'Test / Sandbox Mode'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {['500', '2500', '10000', '50000'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmountMajor(preset)}
              className={`px-3 py-1 rounded-lg text-xs font-medium border transition ${
                amountMajor === preset
                  ? 'bg-[#0A7CFF]/20 border-[#0A7CFF] text-[#0066E0]'
                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-950'
              }`}
            >
              +{account?.currency === 'USD' ? '$' : '₹'}{Number(preset).toLocaleString()}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Amount ({account?.currency || 'INR'})</label>
            <input
              type="number"
              min={100}
              value={amountMajor}
              onChange={(e) => setAmountMajor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Payment Provider</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as 'razorpay' | 'stripe')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            >
              <option value="razorpay">Razorpay (UPI / Cards / Netbanking)</option>
              <option value="stripe">Stripe (International Cards)</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Add Funds Now'}
            </button>
          </div>
        </div>

        {message && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {message}
          </div>
        )}
      </form>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-semibold text-slate-900">
          Payment Transactions
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-5 py-3">Provider</th>
                <th className="px-5 py-3">Order ID</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {transactions.map((t) => (
                <tr key={t.id} className="hover:bg-slate-100/30">
                  <td className="px-5 py-3 font-mono text-slate-700">{t.id}</td>
                  <td className="px-5 py-3 uppercase text-slate-700">{t.provider}</td>
                  <td className="px-5 py-3 font-mono text-slate-500">{t.provider_order_id}</td>
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {formatMoney(t.amount_paise, (t.currency as 'INR' | 'USD') || 'INR')}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        t.status === 'PAID'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-amber-500/15 text-amber-600'
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-500">{new Date(t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
