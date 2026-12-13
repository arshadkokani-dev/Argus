import React, { useState } from 'react';
import { Globe, CheckCircle2, Trash2, Play, Plus } from 'lucide-react';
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
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAddTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<TargetItem>('/api/v1/targets', {
        domain,
        verification_method: 'WELL_KNOWN_FILE',
      });
      setDomain('');
      await onRefreshTargets();
      onSelectTarget(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to add website.');
    } finally {
      setLoading(false);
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

  return (
    <div className="argus-glass-card p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between border-b border-zinc-800/90 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-amber-400" />
            Registered Websites
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Paste any live website URL to run an instant passive security audit.
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25">
          {targets.length} {targets.length === 1 ? 'Site' : 'Sites'}
        </span>
      </div>

      <form onSubmit={handleAddTarget} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          required
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="Paste website URL (e.g., https://vercel.app)"
          className="argus-input flex-1"
        />
        <button
          type="submit"
          disabled={loading}
          className="argus-btn-primary argus-touch-btn inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          {loading ? 'Adding...' : 'Add Website'}
        </button>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {targets.length === 0 && (
          <div className="border border-dashed border-zinc-800 rounded-xl p-8 text-center space-y-1">
            <p className="text-sm font-medium text-zinc-300">No websites added yet</p>
            <p className="text-xs text-zinc-500">Paste any public URL above and tap Scan Now.</p>
          </div>
        )}

        {targets.map((target) => (
          <div
            key={target.id}
            onClick={() => onSelectTarget(target)}
            className={`p-4 rounded-xl border transition cursor-pointer ${
              selectedTargetId === target.id
                ? 'bg-amber-500/[0.06] border-amber-500/50 shadow-lg'
                : 'bg-[#08080b] border-zinc-800/90 hover:border-amber-500/30'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-semibold text-white text-sm sm:text-base">{target.domain}</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/35">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Ready
                </span>
              </div>

              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  disabled={scanningTargetId === target.id}
                  onClick={() => onRunScan(target.id)}
                  className="argus-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  {scanningTargetId === target.id ? 'Scanning...' : 'Scan Now'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(target.id)}
                  className="p-2 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 transition cursor-pointer"
                  title="Delete website"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};