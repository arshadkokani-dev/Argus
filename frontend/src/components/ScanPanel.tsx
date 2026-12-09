import React, { useState } from 'react';
import { ShieldAlert, Sparkles, CheckCircle, AlertTriangle, RefreshCw, History } from 'lucide-react';
import { api } from '../services/api';

export interface AIExplanation {
  summary: string;
  business_impact: string;
  remediation_steps: string[];
  verification_guide: string;
}

export interface FindingItem {
  id: string;
  rule_id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'RESOLVED';
  affected_url: string;
  evidence: Record<string, any>;
  ai_explanation: AIExplanation | null;
}

export interface ScanEventItem {
  event_type: 'NEW' | 'RECURRING' | 'RESOLVED';
  finding: FindingItem;
}

export interface ScanSummaryItem {
  id: string;
  score: number | null;
  status: string;
  started_at: string;
}

export interface ScanDetail {
  id: string;
  target_id: string;
  status: string;
  score: number | null;
  summary_counts: Record<string, number> | null;
  started_at: string;
  diff_summary: { NEW: number; RECURRING: number; RESOLVED: number };
  events: ScanEventItem[];
}

interface ScanPanelProps {
  domain: string | null;
  scan: ScanDetail | null;
  scanHistory: ScanSummaryItem[];
  onSelectScan: (scanId: string) => Promise<void>;
  onFindingUpdated: (updated: FindingItem) => void;
}

export const ScanPanel: React.FC<ScanPanelProps> = ({
  domain,
  scan,
  scanHistory,
  onSelectScan,
  onFindingUpdated,
}) => {
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  if (!domain) {
    return (
      <div className="argus-glass-card p-6 sm:p-8 text-center text-slate-400 text-sm">
        Select a verified domain and tap <strong className="text-white">Scan Now</strong> to inspect security findings.
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="argus-glass-card p-6 sm:p-8 text-center text-slate-400 text-sm">
        No scans recorded yet for <strong className="text-white">{domain}</strong>. Verify ownership and run your first scan!
      </div>
    );
  }

  const handleExplain = async (findingId: string) => {
    setAiError(null);
    setExplainingId(findingId);
    try {
      const res = await api.post<FindingItem>(`/api/v1/findings/${findingId}/explain`);
      onFindingUpdated(res.data);
    } catch (err: any) {
      setAiError(err?.response?.data?.detail || 'Could not generate AI explanation.');
    } finally {
      setExplainingId(null);
    }
  };

  const severityStyle = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-red-500/15 text-red-400 border-red-500/40';
      case 'HIGH':
        return 'bg-orange-500/15 text-orange-400 border-orange-500/40';
      case 'MEDIUM':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
      default:
        return 'bg-sky-500/15 text-sky-300 border-sky-500/40';
    }
  };

  const diffBadge = (type: 'NEW' | 'RECURRING' | 'RESOLVED') => {
    if (type === 'RESOLVED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          <CheckCircle className="w-3 h-3" /> RESOLVED
        </span>
      );
    }
    if (type === 'RECURRING') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <RefreshCw className="w-3 h-3" /> RECURRING
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30">
        <AlertTriangle className="w-3 h-3" /> NEW
      </span>
    );
  };

  return (
    <div className="argus-glass-card p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="truncate">{domain}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            <span className="text-rose-400">{scan.diff_summary.NEW} New</span> •{' '}
            <span className="text-amber-300">{scan.diff_summary.RECURRING} Recurring</span> •{' '}
            <span className="text-emerald-400">{scan.diff_summary.RESOLVED} Resolved</span>
          </p>
        </div>

        <div className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-right">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Risk Score</div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-400">{scan.score ?? '--'}/100</div>
        </div>
      </div>

      {/* Scan History Switcher */}
      {scanHistory.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs text-slate-400 flex items-center gap-1 shrink-0">
            <History className="w-3.5 h-3.5" /> History:
          </span>
          {scanHistory.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectScan(item.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border shrink-0 transition cursor-pointer ${
                item.id === scan.id
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Scan #{scanHistory.length - idx} ({item.score ?? '--'}/100)
            </button>
          ))}
        </div>
      )}

      {aiError && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
          {aiError}
        </div>
      )}

      <div className="space-y-4">
        {scan.events.length === 0 && (
          <p className="text-sm text-emerald-400 text-center py-6">
            Zero vulnerabilities detected! Your site passed all passive checks.
          </p>
        )}

        {scan.events.map(({ event_type, finding }) => (
          <div
            key={finding.id}
            className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${severityStyle(finding.severity)}`}>
                    {finding.severity}
                  </span>
                  {diffBadge(event_type)}
                  <span className="text-xs font-mono text-slate-500">{finding.rule_id}</span>
                </div>
                <h3 className="font-medium text-white text-sm">{finding.title}</h3>
              </div>

              {event_type !== 'RESOLVED' && !finding.ai_explanation && (
                <button
                  type="button"
                  disabled={explainingId === finding.id}
                  onClick={() => handleExplain(finding.id)}
                  className="argus-touch-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 text-xs font-medium cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {explainingId === finding.id ? 'Analyzing...' : 'Explain & Fix with AI'}
                </button>
              )}
            </div>

            <pre className="text-xs bg-slate-900 p-2.5 rounded-lg border border-slate-800/80 text-slate-300 overflow-x-auto">
              {JSON.stringify(finding.evidence, null, 2)}
            </pre>

            {finding.ai_explanation && (
              <div className="p-4 rounded-xl bg-indigo-950/30 border border-indigo-500/30 space-y-2 text-xs">
                <div className="font-semibold text-indigo-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> ARGUS AI Remediation Advisor
                </div>
                <p className="text-slate-200">{finding.ai_explanation.summary}</p>
                <p className="text-slate-400">
                  <strong className="text-slate-300">Impact:</strong> {finding.ai_explanation.business_impact}
                </p>
                <div>
                  <strong className="text-slate-300">How to Fix:</strong>
                  <ul className="list-disc list-inside text-slate-200 mt-1 space-y-1">
                    {finding.ai_explanation.remediation_steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};