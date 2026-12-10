import React, { useState } from 'react';
import { Globe, CheckCircle2, Clock, Copy, Trash2, Play, ShieldCheck, Plus } from 'lucide-react';
import { api } from '../services/api';

export interface TargetItem {
  id: string;
  domain: string;
  base_url: string;
  verification_token: string;
  verification_method: 'DNS_TXT' | 'WELL_KNOWN_FILE';
  is_verified: boolean;
  created_at: string;
}

interface TargetPanelProps {
  targets: TargetItem[];
  selectedTargetId: string | null;
  onSelectTarget: (target: TargetItem) => void;
  onRefreshTargets: () => Promise<void>;
  onRunScan: (targetId: string) => Promise<void>;
  scanningTargetId: string | null;
}

export const TargetPanel: React.FC<TargetPanelProps> = ({
  targets,
  selectedTargetId,
  onSelectTarget,
  onRefreshTargets,
  onRunScan,
  scanningTargetId,
}) => {
  const [domain, setDomain] = useState('');
  const [method, setMethod] = useState<'DNS_TXT' | 'WELL_KNOWN_FILE'>('DNS_TXT');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAddTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<TargetItem>('/api/v1/targets', {
        domain,
        verification_method: method,
      });
      setDomain('');
      await onRefreshTargets();
      onSelectTarget(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to add domain.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (targetId: string) => {
    setError(null);
    setVerifyingId(targetId);
    try {
      await api.post(`/api/v1/targets/${targetId}/verify`);
      await onRefreshTargets();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Domain verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDelete = async (targetId: string) => {
    try {
      await api.delete(`/api/v1/targets/${targetId}`);
      await onRefreshTargets();
    } catch {
      setError('Failed to delete target.');
    }
  };

  const copyToken = (id: string, token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="argus-glass-card p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-400" />
            Registered Websites
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Verify domain ownership before running passive security scans.
          </p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-800 text-slate-300">
          {targets.length} {targets.length === 1 ? 'Site' : 'Sites'}
        </span>
      </div>

      <form onSubmit={handleAddTarget} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <input
          type="text"
          required
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="Enter domain (e.g., example.com)"
          className="argus-input sm:col-span-6"
        />
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as 'DNS_TXT' | 'WELL_KNOWN_FILE')}
          className="argus-input sm:col-span-3 text-xs"
        >
          <option value="DNS_TXT">DNS TXT</option>
          <option value="WELL_KNOWN_FILE">.well-known</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="argus-touch-btn sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {loading ? 'Adding...' : 'Add'}
        </button>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {targets.length === 0 && (
          <div className="border border-dashed border-slate-800 rounded-xl p-8 text-center space-y-1">
            <p className="text-sm font-medium text-slate-300">No domains registered yet</p>
            <p className="text-xs text-slate-500">Add your first website above to generate a verification token.</p>
          </div>
        )}

        {targets.map((target) => (
          <div
            key={target.id}
            onClick={() => onSelectTarget(target)}
            className={`p-4 rounded-xl border transition cursor-pointer ${
              selectedTargetId === target.id
                ? 'bg-slate-800/80 border-emerald-500/60 shadow-lg'
                : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-semibold text-white text-sm sm:text-base">{target.domain}</span>
                {target.is_verified ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    <Clock className="w-3.5 h-3.5" /> Pending Verification
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {target.is_verified && (
                  <button
                    type="button"
                    disabled={scanningTargetId === target.id}
                    onClick={() => onRunScan(target.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {scanningTargetId === target.id ? 'Scanning...' : 'Scan Now'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(target.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-900 transition cursor-pointer"
                  title="Delete domain"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!target.is_verified && (
              <div
                className="mt-3.5 pt-3.5 border-t border-slate-800/90 text-xs text-slate-300 space-y-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="text-slate-400">
                  {target.verification_method === 'DNS_TXT'
                    ? `Publish a DNS TXT record on ${target.domain} with this token:`
                    : `Host a file at ${target.base_url}/.well-known/argus-verify.txt containing:`}
                </p>
                <div className="flex items-center justify-between gap-2 bg-slate-900 p-2.5 rounded-lg border border-slate-800 font-mono text-emerald-300">
                  <span className="truncate">{target.verification_token}</span>
                  <button
                    type="button"
                    onClick={() => copyToken(target.id, target.verification_token)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-white shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedId === target.id ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={verifyingId === target.id}
                  onClick={() => handleVerify(target.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-semibold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {verifyingId === target.id ? 'Verifying DNS/File...' : 'Verify Ownership'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};