import React, { useState } from 'react';
import { Crown, Check, Sparkles, ShieldCheck, ArrowLeft } from 'lucide-react';
import { api } from '../services/api';

interface UpgradeModalProps {
  currentPlan: 'FREE' | 'PRO' | 'AGENCY';
  onClose: () => void;
  onUpgraded: () => Promise<void>;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  currentPlan,
  onClose,
  onUpgraded,
}) => {
  const [loadingTier, setLoadingTier] = useState<'PRO' | 'AGENCY' | null>(null);
  const [pendingOrder, setPendingOrder] = useState<{
    order_id: string;
    amount: number;
    plan_tier: 'PRO' | 'AGENCY';
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateOrder = async (planTier: 'PRO' | 'AGENCY') => {
    setError(null);
    setMessage(null);
    setLoadingTier(planTier);
    try {
      const orderRes = await api.post('/api/v1/billing/create-order', {
        plan_tier: planTier,
      });
      setPendingOrder({
        order_id: orderRes.data.order_id,
        amount: orderRes.data.amount,
        plan_tier: planTier,
      });
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Could not create subscription order.');
    } finally {
      setLoadingTier(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-400" /> Plans & Subscription Entitlements
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Current workspace tier: <span className="text-amber-300 font-bold">{currentPlan}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Overview
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {message && (
        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200">
          {message}
        </div>
      )}

      {pendingOrder && (
        <div className="argus-amber-spotlight p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              Razorpay Order Ready: {pendingOrder.order_id}
            </div>
            <p className="text-xs text-zinc-400">
              Tier: <strong className="text-amber-300">{pendingOrder.plan_tier}</strong> • Amount:{' '}
              <strong className="text-white">₹{pendingOrder.amount / 100}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              setMessage(
                `Order ${pendingOrder.order_id} generated! Configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in backend/.env for live UPI/Card capture.`
              );
              setPendingOrder(null);
              await onUpgraded();
            }}
            className="argus-btn-primary px-4 py-2 text-xs cursor-pointer shrink-0"
          >
            Acknowledge Order
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* FREE Tier */}
        <div className="argus-glass-card p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">FREE</span>
              <span className="text-2xl font-extrabold text-white">₹0</span>
            </div>
            <ul className="space-y-2.5 text-xs text-zinc-300 pt-2">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-amber-400 shrink-0" /> 1 verified website
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-amber-400 shrink-0" /> 3 passive scans / month
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-amber-400 shrink-0" /> Risk score & diff tracking
              </li>
            </ul>
          </div>
          <button
            type="button"
            disabled
            className="w-full py-2.5 rounded-xl bg-zinc-900 text-zinc-500 border border-zinc-800 text-xs font-semibold"
          >
            {currentPlan === 'FREE' ? 'Current Plan' : 'Included'}
          </button>
        </div>

        {/* PRO Tier */}
        <div className="argus-amber-spotlight p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300">PRO</span>
              <span className="text-2xl font-extrabold text-white">
                ₹499<span className="text-xs font-normal text-zinc-400">/mo</span>
              </span>
            </div>
            <ul className="space-y-2.5 text-xs text-zinc-200 pt-2">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-amber-400 shrink-0" /> Up to 5 verified websites
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-amber-400 shrink-0" /> 50 passive scans / month
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" /> Groq AI Remediation Coach
              </li>
            </ul>
          </div>
          <button
            type="button"
            disabled={currentPlan === 'PRO' || loadingTier !== null}
            onClick={() => handleCreateOrder('PRO')}
            className="argus-btn-primary argus-touch-btn w-full py-2.5 text-xs cursor-pointer disabled:opacity-50"
          >
            {currentPlan === 'PRO'
              ? 'Active Plan'
              : loadingTier === 'PRO'
              ? 'Creating Order...'
              : 'Select PRO (₹499)'}
          </button>
        </div>

        {/* AGENCY Tier */}
        <div className="argus-glass-card p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">AGENCY</span>
              <span className="text-2xl font-extrabold text-white">
                ₹1,499<span className="text-xs font-normal text-zinc-400">/mo</span>
              </span>
            </div>
            <ul className="space-y-2.5 text-xs text-zinc-300 pt-2">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-amber-400 shrink-0" /> Up to 20 client websites
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-amber-400 shrink-0" /> 200 passive scans / month
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" /> Unlimited AI Explanations & Diffs
              </li>
            </ul>
          </div>
          <button
            type="button"
            disabled={currentPlan === 'AGENCY' || loadingTier !== null}
            onClick={() => handleCreateOrder('AGENCY')}
            className="argus-btn-primary argus-touch-btn w-full py-2.5 text-xs cursor-pointer disabled:opacity-50"
          >
            {currentPlan === 'AGENCY'
              ? 'Active Plan'
              : loadingTier === 'AGENCY'
              ? 'Creating Order...'
              : 'Select AGENCY (₹1,499)'}
          </button>
        </div>
      </div>
    </div>
  );
};