import React from 'react';
import { Globe, Activity, CheckCircle2, Lock, ArrowUpRight } from 'lucide-react';
import type { TargetItem } from './TargetPanel';
import type { ScanDetail } from './ScanPanel';

interface OverviewViewProps {
  userEmail: string;
  planTier: string;
  targets: TargetItem[];
  selectedTarget: TargetItem | null;
  activeScan: ScanDetail | null;
  onNavigate: (page: 'targets' | 'reports' | 'billing') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  userEmail,
  planTier,
  targets,
  selectedTarget,
  activeScan,
  onNavigate,
}) => {
  const verifiedCount = targets.filter((t) => t.is_verified).length;
  const openCount = activeScan ? activeScan.diff_summary.NEW + activeScan.diff_summary.RECURRING : 0;
  const resolvedCount = activeScan ? activeScan.diff_summary.RESOLVED : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Security Command Overview</h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Real-time passive posture monitoring for <span className="text-amber-300">{userEmail}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('targets')}
          className="argus-btn-primary argus-touch-btn px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          Add / Scan Website <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>

      {/* Nexa-Style Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Spotlight Shield Card */}
        <div className="argus-amber-spotlight lg:col-span-5 p-6 flex flex-col items-center justify-center text-center space-y-4">
          <div className="nexa-shield-orb">
            <Lock className="w-10 h-10 text-amber-300" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-amber-300/80 font-semibold">
              Latest Risk Score
            </div>
            <div className="text-4xl font-extrabold text-white mt-1">
              {activeScan?.score !== undefined && activeScan?.score !== null ? `${activeScan.score}/100` : '--'}
            </div>
          </div>
          <p className="text-xs text-zinc-400 max-w-xs">
            {selectedTarget
              ? `Active target: ${selectedTarget.domain}`
              : 'Register and verify a website to compute your live security posture.'}
          </p>
        </div>

        {/* Right 2x2 KPI Cards */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="nexa-kpi-card flex flex-col justify-between space-y-2">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Monitored Websites</span>
              <Globe className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-white">{targets.length}</div>
            <div className="text-xs text-amber-300">{verifiedCount} verified & scannable</div>
          </div>

          <div className="nexa-kpi-card flex flex-col justify-between space-y-2">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Subscription Tier</span>
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-amber-300">{planTier}</div>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-xs text-zinc-300 hover:text-amber-300 text-left cursor-pointer"
            >
              Manage plan limits →
            </button>
          </div>

          <div className="nexa-kpi-card flex flex-col justify-between space-y-2">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Open Vulnerabilities</span>
              <Activity className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-bold text-rose-400">{openCount}</div>
            <div className="text-xs text-zinc-400">From latest scan report</div>
          </div>

          <div className="nexa-kpi-card flex flex-col justify-between space-y-2">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Verified Fixes</span>
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-amber-300">{resolvedCount}</div>
            <div className="text-xs text-zinc-400">Confirmed RESOLVED</div>
          </div>
        </div>
      </div>
    </div>
  );
};