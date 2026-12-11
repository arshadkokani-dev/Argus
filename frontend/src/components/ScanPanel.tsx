import React, { useState } from 'react';
import { ShieldAlert, Sparkles, CheckCircle, AlertTriangle, RefreshCw, History, Download } from 'lucide-react';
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
  const [exporting, setExporting] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  if (!domain) {
    return (
      <div className="argus-glass-card p-6 sm:p-8 text-center text-zinc-400 text-sm">
        Select a verified domain and tap <strong className="text-amber-300">Scan Now</strong> to inspect security findings.
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="argus-glass-card p-6 sm:p-8 text-center text-zinc-400 text-sm">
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

  const handleExportMarkdown = async () => {
    setExporting(true);
    try {
      const res = await api.get(`/api/v1/scans/${scan.id}/export`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `argus-report-${domain}.md`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setAiError('Failed to download audit report.');
    } finally {
      setExporting(false);
    }
  };

  const severityStyle = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-500/15 text-rose-400 border-rose-500/40';
      case 'HIGH':
        return 'bg-orange-500/15 text-orange-400 border-orange-500/40';
      case 'MEDIUM':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
      default:
        return 'bg-zinc-800 text-zinc-300 border-zinc-700';
    }
  };

  const diffBadge = (type: 'NEW' | 'RECURRING' | 'RESOLVED') => {
    if (type === 'RESOLVED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/35">
          <CheckCircle className="w-3 h-3 text-amber-400" /> RESOLVED
        </span>
      );
    }
    if (type === 'RECURRING') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-500/15 text-orange-300 border border-orange-500/30">
          <RefreshCw className="w-3 h-3" /> RECURRING
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30">
        <AlertTriangle className="w-3 h-3" /> NEW
      </span>
    );
  };

  return (
    <div className="argus-glass-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/90 pb-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="truncate">{domain}</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            <span className="text-rose-400">{scan.diff_summary.NEW} New</span> •{' '}
            <span className="text-orange-300">{scan.diff_summary.RECURRING} Recurring</span> •{' '}
            <span className="text-amber-300">{scan.diff_summary.RESOLVED} Resolved</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportMarkdown}
            className="argus-touch-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-amber-300 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting...' : 'Export .md'}
          </button>

          <div className="argus-amber-spotlight px-4 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-amber-300/80">Security Score</div>
            <div className="text-xl sm:text-2xl font-extrabold text-amber-400">{scan.score ?? '--'}/100</div>
          </div>
        </div>
      </div>

      {scanHistory.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs text-zinc-400 flex items-center gap-1 shrink-0">
            <History className="w-3.5 h-3.5 text-amber-400" /> History:
          </span>
          {scanHistory.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectScan(item.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium border shrink-0 transition cursor-pointer ${
                item.id === scan.id
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                  : 'bg-[#08080b] border-zinc-800 text-zinc-400 hover:text-white'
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
          <p className="text-sm text-amber-300 text-center py-6">
            Zero vulnerabilities detected! Your site passed all passive security checks.
          </p>
        )}

        {scan.events.map(({ event_type, finding }) => (
          <div
            key={finding.id}
            className="p-4 rounded-xl bg-[#08080b] border border-zinc-800/90 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${severityStyle(finding.severity)}`}>
                    {finding.severity}
                  </span>
                  {diffBadge(event_type)}
                  <span className="text-xs font-mono text-zinc-500">{finding.rule_id}</span>
                </div>
                <h3 className="font-medium text-white text-sm">{finding.title}</h3>
              </div>

              {event_type !== 'RESOLVED' && !finding.ai_explanation && (
                <button
                  type="button"
                  disabled={explainingId === finding.id}
                  onClick={() => handleExplain(finding.id)}
                  className="argus-touch-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {explainingId === finding.id ? 'Analyzing...' : 'Explain & Fix with AI'}
                </button>
              )}
            </div>

            <pre className="text-xs bg-black/80 p-3 rounded-lg border border-zinc-800/80 text-zinc-300 overflow-x-auto">
              {JSON.stringify(finding.evidence, null, 2)}
            </pre>

            {finding.ai_explanation && (
              <div className="argus-amber-spotlight p-4 space-y-2 text-xs">
                <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" /> ARGUS AI Remediation Advisor
                </div>
                <p className="text-zinc-200">{finding.ai_explanation.summary}</p>
                <p className="text-zinc-400">
                  <strong className="text-zinc-200">Impact:</strong> {finding.ai_explanation.business_impact}
                </p>
                <div>
                  <strong className="text-zinc-200">How to Fix:</strong>
                  <div className="text-zinc-300 mt-1 space-y-1">
                    {finding.ai_explanation.remediation_steps.map((step, idx) => (
                      <div key={idx}>• {step}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};