import React, { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { api } from '../services/api';
import type { ScanDetail } from './ScanPanel';

interface AIAdvisorProps {
  activeScan: ScanDetail | null;
  onGoToReports: () => void;
}

export const AIAdvisor: React.FC<AIAdvisorProps> = ({ activeScan, onGoToReports }) => {
  const explainedFindings = activeScan?.events.filter((e) => e.finding.ai_explanation) || [];
  const [questions, setQuestions] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [askingId, setAskingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAsk = async (findingId: string) => {
    const q = (questions[findingId] || '').trim();
    if (!q) return;
    setError(null);
    setAskingId(findingId);
    try {
      const res = await api.post<{ answer: string }>(`/api/v1/findings/${findingId}/ask`, {
        question: q,
      });
      setAnswers((prev) => ({ ...prev, [findingId]: res.data.answer }));
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to get AI response.');
    } finally {
      setAskingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400" /> AI Remediation Coach
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Evidence-grounded fix guides and interactive server troubleshooting powered by ARGUS AI.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {explainedFindings.length === 0 ? (
        <div className="argus-glass-card p-8 text-center space-y-3">
          <p className="text-sm text-zinc-400">
            No AI explanations generated for the current scan yet.
          </p>
          <button
            type="button"
            onClick={onGoToReports}
            className="argus-btn-primary px-4 py-2 text-xs cursor-pointer"
          >
            Open Scan Report & Click "Explain & Fix with AI"
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {explainedFindings.map(({ finding }) => (
            <div key={finding.id} className="argus-amber-spotlight p-5 space-y-3 text-xs">
              <div className="font-bold text-amber-300 text-sm">{finding.title}</div>
              <p className="text-zinc-200">{finding.ai_explanation?.summary}</p>
              <p className="text-zinc-400">
                <strong className="text-zinc-200">Business Impact:</strong>{' '}
                {finding.ai_explanation?.business_impact}
              </p>
              <div className="text-zinc-300 space-y-1 pt-1">
                {finding.ai_explanation?.remediation_steps.map((step, i) => (
                  <div key={i}>• {step}</div>
                ))}
              </div>

              {/* Interactive Follow-Up Input */}
              <div className="pt-3 border-t border-amber-500/20 space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={questions[finding.id] || ''}
                    onChange={(e) =>
                      setQuestions((prev) => ({ ...prev, [finding.id]: e.target.value }))
                    }
                    placeholder="Ask a follow-up (e.g., How to configure this in Nginx or Vercel?)"
                    className="argus-input flex-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={askingId === finding.id}
                    onClick={() => handleAsk(finding.id)}
                    className="argus-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {askingId === finding.id ? 'Asking...' : 'Ask AI'}
                  </button>
                </div>

                {answers[finding.id] && (
                  <div className="p-3.5 rounded-xl bg-black/70 border border-amber-500/30 text-zinc-200 whitespace-pre-line leading-relaxed">
                    {answers[finding.id]}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};