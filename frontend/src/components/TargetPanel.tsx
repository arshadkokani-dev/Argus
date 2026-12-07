import React, { useState } from 'react';
import { Globe, CheckCircle2, Clock, Copy, Trash2, Play, ShieldCheck } from 'lucide-react';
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
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-4">
        <Globe className="w-5 h-5 text-emerald-400" />
        Registered Websites
      </h2>

      <form onSubmit={handleAddTarget} className="flex flex-col sm:flex-row gap-2 mb-4">
        <input
          type="text"
          required
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="example.com"
          className="flex-1 px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
        />
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as 'DNS_TXT' | 'WELL_KNOWN_FILE')}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300"
        >
          <option value="DNS_TXT">DNS TXT Record</option>
          <option value="WELL_KNOWN_FILE">.well-known File</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
        >
          {loading ? 'Adding...' : 'Add Domain'}
        </button>
      </form>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {targets.length === 0 && (
          <p className="text-sm text-slate-400 py-4 text-center">
            No domains registered yet. Add your first website above.
          </p>
        )}

        {targets.map((target) => (
          <div
            key={target.id}
            onClick={() => onSelectTarget(target)}
            className={`p-4 rounded-xl border transition cursor-pointer ${
              selectedTargetId === target.id
                ? 'bg-slate-800/70 border-emerald-500/50'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-medium text-white">{target.domain}</span>
                {target.is_verified ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 className="w-3 h-3" /> Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    <Clock className="w-3 h-3" /> Unverified
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {target.is_verified && (
                  <button
                    type="button"
                    disabled={scanningTargetId === target.id}
                    onClick={() => onRunScan(target.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {scanningTargetId === target.id ? 'Scanning...' : 'Scan Now'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(target.id)}
                  className="p-1.5 text-slate-400 hover:text-red-400 transition cursor-pointer"
                  title="Delete domain"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!target.is_verified && (
              <div
                className="mt-3 pt-3 border-t border-slate-800 text-xs text-slate-300 space-y-2"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="text-slate-400">
                  {target.verification_method === 'DNS_TXT'
                    ? `Add a DNS TXT record on ${target.domain} with value:`
                    : `Host a file at ${target.base_url}/.well-known/argus-verify.txt containing:`}
                </p>
                <div className="flex items-center justify-between gap-2 bg-slate-900 p-2 rounded-lg border border-slate-800 font-mono text-emerald-300">
                  <span className="truncate">{target.verification_token}</span>
                  <button
                    type="button"
                    onClick={() => copyToken(target.id, target.verification_token)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-white shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedId === target.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={verifyingId === target.id}
                  onClick={() => handleVerify(target.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-medium cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {verifyingId === target.id ? 'Checking...' : 'Verify Ownership'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};