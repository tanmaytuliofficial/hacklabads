import React, { useEffect, useState } from 'react';
import { CreditCard, Wallet, CheckCircle2, Sparkles, Calculator } from 'lucide-react';
import { apiFetch, formatMoney } from '../api';
import type { AdAccount, PaymentTransaction } from '../types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpaySdk(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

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
  const [calcModel, setCalcModel] = useState<'CLICKS' | 'IMPRESSIONS'>('CLICKS');
  const [calcBid, setCalcBid] = useState('10');
  const [calcDays, setCalcDays] = useState('7');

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
        provider?: 'razorpay' | 'stripe';
        txnId: string;
        orderId?: string;
        keyId?: string;
        amount?: number;
        currency?: string;
        checkoutUrl?: string;
      }>('/api/billing/topup/create', {
        method: 'POST',
        body: JSON.stringify({
          amountPaise,
          provider,
          currency: account?.currency || 'INR',
        }),
      });

      if (order.mode === 'live' && order.provider === 'stripe' && order.checkoutUrl) {
        window.location.href = order.checkoutUrl;
        return;
      }

      if (order.mode === 'live' && order.provider === 'razorpay' && order.orderId && order.keyId) {
        const sdkLoaded = await loadRazorpaySdk();
        if (!sdkLoaded || !window.Razorpay) {
          throw new Error('Failed to load Razorpay Checkout SDK.');
        }
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount || amountPaise,
          currency: order.currency || account?.currency || 'INR',
          name: 'HackLab Ads Manager',
          description: 'Prepaid Ad Wallet Top-Up',
          order_id: order.orderId,
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            await apiFetch('/api/billing/topup/verify', {
              method: 'POST',
              body: JSON.stringify({
                txnId: order.txnId,
                razorpayOrderId: resp.razorpay_order_id,
                razorpayPaymentId: resp.razorpay_payment_id,
                razorpaySignature: resp.razorpay_signature,
              }),
            });
            setMessage(`Payment verified! Added ${formatMoney(amountPaise, account?.currency)} to your Ad Wallet.`);
            await load();
            onBalanceUpdated();
            setLoading(false);
          },
          modal: {
            ondismiss: () => {
              setLoading(false);
            },
          },
          theme: { color: '#0066FF' },
        });
        rzp.open();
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
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>Prepaid Ad Wallet</span>
            <Wallet className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {account ? formatMoney(account.wallet_balance_paise, account.currency) : '—'}
          </div>
          <div className="text-xs text-zinc-500 mt-1">Available for live CPC & CPM auctions</div>
        </div>

        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>Lifetime Ad Spend</span>
            <CreditCard className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {account ? formatMoney(account.total_spent_paise, account.currency) : '—'}
          </div>
          <div className="text-xs text-zinc-500 mt-1">Account ID: {account?.id || '—'}</div>
        </div>

        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="text-xs text-zinc-400 mb-2">Gateway Status</div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">Razorpay (UPI / Cards)</span>
              <span className={gateways.razorpayConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                {gateways.razorpayConfigured ? 'Live Keys Active' : 'Sandbox Ready'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">Stripe (Global Cards)</span>
              <span className={gateways.stripeConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                {gateways.stripeConfigured ? 'Live Keys Active' : 'Sandbox Ready'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleTopUp} className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">Add Funds to Ad Wallet</h3>
            <p className="text-xs text-zinc-400">Instant credit via Razorpay or Stripe</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs">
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
                  ? 'bg-[#0A7CFF]/20 border-[#0A7CFF] text-blue-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              +{account?.currency === 'USD' ? '$' : '₹'}{Number(preset).toLocaleString()}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Amount ({account?.currency || 'INR'})</label>
            <input
              type="number"
              min={100}
              value={amountMajor}
              onChange={(e) => setAmountMajor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Payment Provider</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as 'razorpay' | 'stripe')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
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
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {message}
          </div>
        )}
      </form>

      {/* Cost & Reach Estimator */}
      {(() => {
        const sym = account?.currency === 'USD' ? '$' : '₹';
        const budget = Math.max(100, Number(amountMajor) || 0);
        const bid = Math.max(1, Number(calcBid) || 1);
        const days = Math.max(1, Number(calcDays) || 1);
        const dailyBudget = Math.round(budget / days);
        const estClicks = calcModel === 'CLICKS' ? Math.floor(budget / bid) : Math.floor(((budget / bid) * 1000) * 0.025);
        const estImprMin = calcModel === 'IMPRESSIONS' ? Math.floor((budget / bid) * 1000) : Math.floor(estClicks / 0.035);
        const estImprMax = calcModel === 'IMPRESSIONS' ? Math.floor((budget / bid) * 1000) : Math.floor(estClicks / 0.015);
        return (
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-blue-400" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Cost &amp; Reach Estimator</h3>
                  <p className="text-xs text-zinc-400">
                    Formula: {calcModel === 'CLICKS' ? 'Clicks = Budget ÷ CPC Bid' : 'Impressions = (Budget ÷ CPM Bid) × 1,000'} · Daily Cap = Budget ÷ Days
                  </p>
                </div>
              </div>
              <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCalcModel('CLICKS');
                    setCalcBid('10');
                  }}
                  className={`px-3 py-1 rounded-md font-medium transition ${calcModel === 'CLICKS' ? 'bg-blue-600 text-white' : 'text-zinc-400'}`}
                >
                  CPC (Per Click)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCalcModel('IMPRESSIONS');
                    setCalcBid('100');
                  }}
                  className={`px-3 py-1 rounded-md font-medium transition ${calcModel === 'IMPRESSIONS' ? 'bg-blue-600 text-white' : 'text-zinc-400'}`}
                >
                  CPM (Per 1,000 Impr.)
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  {calcModel === 'CLICKS' ? `Max CPC Bid (${sym} per click)` : `Max CPM Bid (${sym} per 1,000 impr)`}
                </label>
                <input
                  type="number"
                  min={1}
                  value={calcBid}
                  onChange={(e) => setCalcBid(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Campaign Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={calcDays}
                  onChange={(e) => setCalcDays(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="text-[11px] text-zinc-400">Daily Budget Pace</div>
                <div className="text-base font-bold text-white mt-0.5">{sym}{dailyBudget.toLocaleString()}/day</div>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="text-[11px] text-zinc-400">Estimated Impressions</div>
                <div className="text-base font-bold text-blue-400 mt-0.5">
                  {calcModel === 'IMPRESSIONS'
                    ? estImprMin.toLocaleString()
                    : `${estImprMin.toLocaleString()} – ${estImprMax.toLocaleString()}`}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="text-[11px] text-zinc-400">Estimated Clicks</div>
                <div className="text-base font-bold text-emerald-400 mt-0.5">~{estClicks.toLocaleString()}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="text-[11px] text-zinc-400">Impressions / Day</div>
                <div className="text-base font-bold text-white mt-0.5">~{Math.round(estImprMin / days).toLocaleString()}/day</div>
              </div>
            </div>
          </div>
        );
      })()}

      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 text-sm font-semibold text-white">
          Payment Transactions
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/60 text-zinc-400 border-b border-zinc-800">
              <tr>
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-5 py-3">Provider</th>
                <th className="px-5 py-3">Order ID</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {transactions.map((t) => (
                <tr key={t.id} className="hover:bg-zinc-800/30">
                  <td className="px-5 py-3 font-mono text-zinc-300">{t.id}</td>
                  <td className="px-5 py-3 uppercase text-zinc-300">{t.provider}</td>
                  <td className="px-5 py-3 font-mono text-zinc-400">{t.provider_order_id}</td>
                  <td className="px-5 py-3 font-semibold text-white">
                    {formatMoney(t.amount_paise, (t.currency as 'INR' | 'USD') || 'INR')}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        t.status === 'PAID'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-zinc-400">{new Date(t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
