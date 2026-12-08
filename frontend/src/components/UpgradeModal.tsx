import React, { useState } from 'react';
import { X, Crown, Check, Sparkles } from 'lucide-react';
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
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPlan = async (planTier: 'PRO' | 'AGENCY') => {
    setError(null);
    setMessage(null);
    setLoadingTier(planTier);
    try {
      const orderRes = await api.post('/api/v1/billing/create-order', {
        plan_tier: planTier,
      });
      const { order_id, amount, mock_mode } = orderRes.data;

      if (mock_mode) {
        setMessage(
          `Razorpay Test Order Created (${order_id} — ₹${amount / 100}). Configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in .env to launch live Checkout.`
        );
      } else {
        setMessage(`Order ${order_id} ready for Razorpay Checkout (₹${amount / 100}).`);
      }
      await onUpgraded();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Could not create subscription order.');
    } finally {
      setLoadingTier(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Upgrade Your ARGUS Workspace</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {error}
          </div>
        )}

        {message && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            {message}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* PRO Tier */}
          <div className="p-5 rounded-xl bg-slate-950 border border-emerald-500/40 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-emerald-400">PRO</span>
                <span className="text-xl font-extrabold text-white">
                  ₹499<span className="text-xs font-normal text-slate-400">/mo</span>
                </span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" /> Up to 5 verified websites
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" /> 50 security scans / month
                </li>
                <li className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" /> Groq AI Remediation Advisor
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={currentPlan === 'PRO' || loadingTier !== null}
              onClick={() => handleSelectPlan('PRO')}
              className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              {currentPlan === 'PRO'
                ? 'Current Plan'
                : loadingTier === 'PRO'
                ? 'Creating Order...'
                : 'Select PRO (₹499)'}
            </button>
          </div>

          {/* AGENCY Tier */}
          <div className="p-5 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-amber-400">AGENCY</span>
                <span className="text-xl font-extrabold text-white">
                  ₹1,499<span className="text-xs font-normal text-slate-400">/mo</span>
                </span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-amber-400 shrink-0" /> Up to 20 client websites
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-amber-400 shrink-0" /> 200 security scans / month
                </li>
                <li className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" /> Unlimited AI Explanations & Diffs
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={currentPlan === 'AGENCY' || loadingTier !== null}
              onClick={() => handleSelectPlan('AGENCY')}
              className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              {currentPlan === 'AGENCY'
                ? 'Current Plan'
                : loadingTier === 'AGENCY'
                ? 'Creating Order...'
                : 'Select AGENCY (₹1,499)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};