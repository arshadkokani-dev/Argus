import React, { useEffect, useState } from 'react';
import {
  Shield,
  LogOut,
  Crown,
  Globe,
  ShieldAlert,
  LayoutDashboard,
  Menu,
  X,
  BarChart3,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { TargetPanel } from '../components/TargetPanel';
import type { TargetItem } from '../components/TargetPanel';
import { ScanPanel } from '../components/ScanPanel';
import type { FindingItem, ScanDetail, ScanSummaryItem } from '../components/ScanPanel';
import { UpgradeModal } from '../components/UpgradeModal';
import { OverviewView } from '../components/OverviewView';
import { AnalyticsView } from '../components/AnalyticsView';
import { AIAdvisor } from '../components/AIAdvisor';

type NavPage = 'overview' | 'analytics' | 'targets' | 'reports' | 'advisor' | 'billing';

export const DashboardPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<TargetItem | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanSummaryItem[]>([]);
  const [activeScan, setActiveScan] = useState<ScanDetail | null>(null);
  const [scanningTargetId, setScanningTargetId] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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
    setActivePage('reports');
    setMobileMenuOpen(false);
    try {
      const listRes = await api.get<ScanSummaryItem[]>(`/api/v1/targets/${target.id}/scans`);
      setScanHistory(listRes.data);
      if (listRes.data.length > 0) {
        await handleSelectScan(listRes.data[0].id);
      }
    } catch {
      // No scans recorded yet
    }
  };

  const handleRunScan = async (targetId: string) => {
    setScanError(null);
    setScanningTargetId(targetId);
    setActivePage('reports');
    setMobileMenuOpen(false);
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

  const navItems: { id: NavPage; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'targets', label: 'Websites', icon: <Globe className="w-4 h-4 shrink-0" />, badge: targets.length },
    { id: 'reports', label: 'Scans & Diffs', icon: <ShieldAlert className="w-4 h-4 shrink-0" /> },
    { id: 'advisor', label: 'AI Advisor', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
    { id: 'billing', label: 'Plans & Settings', icon: <Crown className="w-4 h-4 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-zinc-100">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#070709]/95 backdrop-blur border-b border-amber-500/15">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-amber-400 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Shield className="w-5 h-5 text-amber-400" />
          <span className="font-extrabold tracking-tight text-white">ARGUS</span>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
          {user?.plan_tier}
        </span>
      </header>

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/75 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-[#08080b]/95 backdrop-blur-xl border-r border-amber-500/15 flex flex-col justify-between transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        } w-64 ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="p-4 space-y-6">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-400 shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              {!sidebarCollapsed && (
                <div>
                  <div className="font-extrabold text-lg tracking-tight text-white">ARGUS</div>
                  <div className="text-[10px] text-amber-300/75">Cyber Intelligence</div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-zinc-900 cursor-pointer"
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                title={sidebarCollapsed ? item.label : undefined}
                className={`argus-touch-btn w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                } py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  activePage === item.id
                    ? 'bg-gradient-to-r from-amber-500/20 to-amber-600/5 text-amber-300 border border-amber-500/40'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.badge !== undefined && (
                  <span className="px-2 py-0.5 rounded-full text-xs bg-zinc-900 text-amber-300 border border-zinc-800">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 space-y-3 border-t border-zinc-900">
          {!sidebarCollapsed && user?.plan_tier === 'FREE' && (
            <div className="argus-amber-spotlight p-4 space-y-2.5 text-center">
              <div className="text-sm font-bold text-white">Try the paid version!</div>
              <p className="text-[11px] text-zinc-400">
                Unlock 5+ websites, 50 monthly scans, and Groq AI fix guidance.
              </p>
              <button
                type="button"
                onClick={() => setActivePage('billing')}
                className="argus-btn-primary w-full py-2 text-xs cursor-pointer"
              >
                Upgrade Today
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="argus-touch-btn w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-zinc-900/90 hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 border border-zinc-800 text-xs font-medium transition cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-8 max-w-6xl mx-auto w-full space-y-6">
        {scanError && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
            {scanError}
          </div>
        )}

        {activePage === 'overview' && user && (
          <OverviewView
          userEmail={user.email}
            planTier={user.plan_tier}
            targets={targets}
            selectedTarget={selectedTarget}
            activeScan={activeScan}
            onNavigate={setActivePage}
          />
        )}

        {activePage === 'analytics' && (
          <AnalyticsView activeScan={activeScan} scanHistory={scanHistory} />
        )}

        {activePage === 'targets' && (
          <TargetPanel
            targets={targets}
            selectedTargetId={selectedTarget?.id ?? null}
            onSelectTarget={handleSelectTarget}
            onRefreshTargets={loadTargets}
            onRunScan={handleRunScan}
            scanningTargetId={scanningTargetId}
          />
        )}

        {activePage === 'reports' && (
          <ScanPanel
            domain={selectedTarget?.domain ?? null}
            scan={activeScan}
            scanHistory={scanHistory}
            onSelectScan={handleSelectScan}
            onFindingUpdated={handleFindingUpdated}
          />
        )}

        {activePage === 'advisor' && (
          <AIAdvisor activeScan={activeScan} onGoToReports={() => setActivePage('reports')} />
        )}

        {activePage === 'billing' && user && (
          <UpgradeModal
            currentPlan={user.plan_tier}
            onClose={() => setActivePage('overview')}
            onUpgraded={refreshUser}
          />
        )}
      </main>
    </div>
  );
};