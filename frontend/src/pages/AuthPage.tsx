import React, { useState } from 'react';
import { Shield, Lock, Mail, AlertCircle, CheckCircle2, Sparkles, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(email, password);
      } else {
        await login(email, password);
      }
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      if (Array.isArray(detail) && detail.length > 0) {
        setError(detail[0]?.msg || 'Please check your email and password format.');
      } else {
        setError(typeof detail === 'string' ? detail : 'Authentication failed. Check your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const pillars = [
    {
      icon: <ShieldCheck className="w-4 h-4 text-amber-400" />,
      title: 'Authorized Domain Verification',
      desc: 'Cryptographic DNS TXT & .well-known checks with SSRF IP shielding.',
    },
    {
      icon: <Sparkles className="w-4 h-4 text-amber-400" />,
      title: 'Evidence-Grounded AI Advisor',
      desc: 'Plain-English impact & copy-paste Nginx/header fixes powered by Groq.',
    },
    {
      icon: <CheckCircle2 className="w-4 h-4 text-amber-400" />,
      title: 'Scan-to-Scan Fix Verification',
      desc: 'SHA-256 finding fingerprints track NEW, RECURRING, and RESOLVED bugs.',
    },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Value Proposition (Visible on Laptop/Desktop) */}
        <div className="hidden lg:block lg:col-span-7 space-y-6 pr-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <Shield className="w-3.5 h-3.5 text-amber-400" /> Continuous Website Security Intelligence
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white leading-tight">
            Detect vulnerabilities.{' '}
            <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
              Verify every fix.
            </span>
          </h1>

          <p className="text-sm text-zinc-400 leading-relaxed max-w-xl">
            ARGUS audits TLS certificates, HTTP security headers, session cookies, and exposed paths—then
            proves your remediations worked across consecutive scans.
          </p>

          <div className="space-y-3 pt-2">
            {pillars.map((item, idx) => (
              <div key={idx} className="nexa-kpi-card flex items-start gap-3.5 !p-4">
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 shrink-0 mt-0.5">
                  {item.icon}
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Spotlight Auth Card */}
        <div className="lg:col-span-5 w-full max-w-md mx-auto argus-amber-spotlight p-7 sm:p-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-extrabold tracking-tight text-white">ARGUS</div>
              <p className="text-xs text-amber-300/80">Always aware. Always ahead.</p>
            </div>
          </div>

          <p className="text-sm text-zinc-300 mt-4 mb-6">
            {isRegister
              ? 'Create your free security workspace in seconds.'
              : 'Sign in to access your security command center.'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center gap-2 text-sm text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@company.com"
                  className="argus-input w-full pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="argus-input w-full pl-10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="argus-btn-primary argus-touch-btn w-full py-2.5 text-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Authenticating...' : isRegister ? 'Join Today — Free' : 'Launch Console'}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-zinc-400">
            {isRegister ? 'Already have a workspace?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError(null);
              }}
              className="text-amber-400 hover:text-amber-300 hover:underline font-semibold cursor-pointer"
            >
              {isRegister ? 'Sign in' : 'Create one'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};