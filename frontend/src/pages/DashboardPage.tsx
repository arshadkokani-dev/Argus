import React, { useEffect, useState } from 'react';
import { Shield, LogOut, Crown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { TargetPanel } from '../components/TargetPanel';
import type { TargetItem } from '../components/TargetPanel';
import { ScanPanel } from '../components/ScanPanel';
import type { FindingItem, ScanDetail } from '../components/ScanPanel';

export const DashboardPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<TargetItem | null>(null);
  const [activeScan, setActiveScan] = useState<ScanDetail | null>(null);
  const [scanningTargetId, setScanningTargetId] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const loadTargets = async () => {
    const res = await api.get<TargetItem[]>('/api/v1/targets');
    setTargets(res.data);
    if (res.data.length > 0 && !selectedTarget) {
      setSelectedTarget(res.data[0]);
    }
  };

  useEffect(() => {
    loadTargets();
  }, []);

  const handleSelectTarget = async (target: TargetItem) => {
    setSelectedTarget(target);
    setScanError(null);
    setActiveScan(null);
    try {
      const listRes = await api.get<{ id: string }[]>(`/api/v1/targets/${target.id}/scans`);
      if (listRes.data.length > 0) {
        const detailRes = await api.get<ScanDetail>(`/api/v1/scans/${listRes.data[0].id}`);
        setActiveScan(detailRes.data);
      }
    } catch {
      // Ignore if no previous scans exist yet
    }
  };

  const handleRunScan = async (targetId: string) => {
    setScanError(null);
    setScanningTargetId(targetId);
    try {
      const res = await api.post<ScanDetail>(`/api/v1/targets/${targetId}/scans`);
      setActiveScan(res.data);
    } catch (err: any) {
      setScanError(err?.response?.data?.detail || 'Scan failed to complete.');
    } finally {
      setScanningTargetId(null);
    }
  };

  const handleFindingUpdated = (updated: FindingItem) => {
    setActiveScan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        events: prev.events.map((ev) =>
          ev.finding.id === updated.id ? { ...ev, finding: updated } : ev
        ),
      };
    });
  };

  const handleQuickUpgradePro = async () => {
    try {
      const orderRes = await api.post('/api/v1/billing/create-order', { plan_tier: 'PRO' });
      alert(
        `Razorpay Order Created!\nOrder ID: ${orderRes.data.order_id}\nAmount: ₹${orderRes.data.amount / 100}\nMode: ${orderRes.data.mock_mode ? 'Test/Mock Mode' : 'Live'}`
      );
      await refreshUser();
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Could not initiate upgrade.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-emerald-400" />
            <span className="font-bold text-lg tracking-tight text-white">ARGUS</span>
            <span className="hidden sm:inline text-xs text-slate-400 border-l border-slate-700 pl-2.5">
              Always aware. Always ahead.
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              {user?.plan_tier} PLAN
            </span>

            {user?.plan_tier === 'FREE' && (
              <button
                type="button"
                onClick={handleQuickUpgradePro}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" /> Upgrade PRO (₹499)
              </button>
            )}

            <span className="hidden md:inline text-xs text-slate-400">{user?.email}</span>
            <button
              type="button"
              onClick={logout}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {scanError && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300">
            {scanError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <TargetPanel
              targets={targets}
              selectedTargetId={selectedTarget?.id ?? null}
              onSelectTarget={handleSelectTarget}
              onRefreshTargets={loadTargets}
              onRunScan={handleRunScan}
              scanningTargetId={scanningTargetId}
            />
          </div>

          <div className="lg:col-span-7">
            <ScanPanel
              domain={selectedTarget?.domain ?? null}
              scan={activeScan}
              onFindingUpdated={handleFindingUpdated}
            />
          </div>
        </div>
      </main>
    </div>
  );
};