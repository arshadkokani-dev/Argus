import React, { useEffect, useState } from 'react';
import { Shield, LogOut, Crown, Globe, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { TargetPanel } from '../components/TargetPanel';
import type { TargetItem } from '../components/TargetPanel';
import { ScanPanel } from '../components/ScanPanel';
import type { FindingItem, ScanDetail, ScanSummaryItem } from '../components/ScanPanel';
import { UpgradeModal } from '../components/UpgradeModal';

export const DashboardPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<TargetItem | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanSummaryItem[]>([]);
  const [activeScan, setActiveScan] = useState<ScanDetail | null>(null);
  const [scanningTargetId, setScanningTargetId] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [activePage, setActivePage] = useState<'targets' | 'report'>('targets');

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

  const handleSelectScan = async (scanId: string) => {
    const detailRes = await api.get<ScanDetail>(`/api/v1/scans/${scanId}`);
    setActiveScan(detailRes.data);
  };

  const handleSelectTarget = async (target: TargetItem) => {
    setSelectedTarget(target);
    setScanError(null);
    setActiveScan(null);
    setScanHistory([]);
    setActivePage('report');
    try {
      const listRes = await api.get<ScanSummaryItem[]>(`/api/v1/targets/${target.id}/scans`);
      setScanHistory(listRes.data);
      if (listRes.data.length > 0) {
        await handleSelectScan(listRes.data[0].id);
      }
    } catch {
      // Ignore if no previous scans exist yet
    }
  };

  const handleRunScan = async (targetId: string) => {
    setScanError(null);
    setScanningTargetId(targetId);
    setActivePage('report');
    try {
      const res = await api.post<ScanDetail>(`/api/v1/targets/${targetId}/scans`);
      setActiveScan(res.data);
      const listRes = await api.get<ScanSummaryItem[]>(`/api/v1/targets/${targetId}/scans`);
      setScanHistory(listRes.data);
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/85 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-emerald-400 shrink-0" />
            <span className="font-bold text-lg tracking-tight text-white">ARGUS</span>
            <span className="hidden md:inline text-xs text-slate-400 border-l border-slate-700 pl-2.5">
              Always aware. Always ahead.
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              {user?.plan_tier}
            </span>

            <button
              type="button"
              onClick={() => setShowUpgradeModal(true)}
              className="argus-touch-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Plans</span>
            </button>

            <span className="hidden lg:inline text-xs text-slate-400">{user?.email}</span>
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

        {/* Mobile-First Multi-Page Tab Switcher */}
        <nav className="grid grid-cols-2 border-t border-slate-800 lg:hidden bg-slate-950/95">
          <button
            type="button"
            onClick={() => setActivePage('targets')}
            className={`argus-touch-btn py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
              activePage === 'targets'
                ? 'border-emerald-400 text-emerald-400 bg-emerald-500/5'
                : 'border-transparent text-slate-400'
            }`}
          >
            <Globe className="w-4 h-4" /> Websites ({targets.length})
          </button>
          <button
            type="button"
            onClick={() => setActivePage('report')}
            className={`argus-touch-btn py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
              activePage === 'report'
                ? 'border-emerald-400 text-emerald-400 bg-emerald-500/5'
                : 'border-transparent text-slate-400'
            }`}
          >
            <ShieldAlert className="w-4 h-4" /> Scan & Diffs
          </button>
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-5">
        {scanError && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300">
            {scanError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`${activePage === 'targets' ? 'block' : 'hidden'} lg:block lg:col-span-5`}>
            <TargetPanel
              targets={targets}
              selectedTargetId={selectedTarget?.id ?? null}
              onSelectTarget={handleSelectTarget}
              onRefreshTargets={loadTargets}
              onRunScan={handleRunScan}
              scanningTargetId={scanningTargetId}
            />
          </div>

          <div className={`${activePage === 'report' ? 'block' : 'hidden'} lg:block lg:col-span-7`}>
            <ScanPanel
              domain={selectedTarget?.domain ?? null}
              scan={activeScan}
              scanHistory={scanHistory}
              onSelectScan={handleSelectScan}
              onFindingUpdated={handleFindingUpdated}
            />
          </div>
        </div>
      </main>

      {showUpgradeModal && user && (
        <UpgradeModal
          currentPlan={user.plan_tier}
          onClose={() => setShowUpgradeModal(false)}
          onUpgraded={refreshUser}
        />
      )}
    </div>
  );
};