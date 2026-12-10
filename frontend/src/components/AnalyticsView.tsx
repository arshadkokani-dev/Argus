import React from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import type { ScanDetail, ScanSummaryItem } from './ScanPanel';

interface AnalyticsViewProps {
  activeScan: ScanDetail | null;
  scanHistory: ScanSummaryItem[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ activeScan, scanHistory }) => {
  const counts = activeScan?.summary_counts || { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white">Security Posture Analytics</h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Severity distribution and historical score progression across scans.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="argus-glass-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" /> Severity Breakdown
          </h2>

          {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => {
            const val = counts[sev] || 0;
            const pct = Math.min(100, val * 25);
            return (
              <div key={sev} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-300 font-medium">{sev}</span>
                  <span className="text-amber-300 font-bold">{val}</span>
                </div>
                <div className="nexa-progress-track">
                  <div className="nexa-progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="argus-glass-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-400" /> Scan Score Trend
          </h2>

          {scanHistory.length === 0 ? (
            <p className="text-xs text-zinc-400 py-8 text-center">
              Run at least one scan on a verified domain to visualize your score trend.
            </p>
          ) : (
            <div className="space-y-3">
              {scanHistory.map((item, idx) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-300">Scan #{scanHistory.length - idx}</span>
                    <span className="text-amber-300 font-bold">{item.score ?? 0}/100</span>
                  </div>
                  <div className="nexa-progress-track">
                    <div className="nexa-progress-fill" style={{ width: `${item.score ?? 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};