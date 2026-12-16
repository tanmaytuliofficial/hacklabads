import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { apiFetch, setToken } from '../api';
import type { AuthUser } from '../types';
import { HackLabAdsLogo } from './HackLabAdsLogo';

interface Props {
  onSuccess: (user: AuthUser) => void;
}

export const AuthScreen: React.FC<Props> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { email, password, name, businessName, websiteUrl, currency };
      const res = await apiFetch<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#04060A] text-zinc-100 grid lg:grid-cols-2">
      {/* Left Brand Half — Full Height */}
      <div className="relative flex flex-col justify-between p-8 sm:p-12 lg:p-14 border-b lg:border-b-0 lg:border-r border-white/[0.06] overflow-hidden">
        {/* Deep ambient radial glow matching HackLab portal */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 48% 35%, rgba(0, 120, 255, 0.16) 0%, rgba(10, 25, 55, 0.14) 38%, rgba(4, 6, 10, 0) 72%)',
          }}
        />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <HackLabAdsLogo size="md" />
        </div>

        {/* Center Hero Headline */}
        <div className="relative z-10 my-16 lg:my-0 max-w-lg">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
            HackLab Ads.
            <span className="block text-[#2196F3] italic mt-1">Manage Ads On a Go</span>
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 mt-4 leading-relaxed">
            Launch, target, and track campaigns across Settlr, HackRadar, Link &amp; QR, and the HackLab ecosystem.
          </p>
        </div>

        {/* Bottom Copyright */}
        <div className="relative z-10 text-xs text-zinc-500">
          © {new Date().getFullYear()} HackLab Ads Platform
        </div>
      </div>

      {/* Right Auth Half — Full Height */}
      <div className="relative flex items-center justify-center p-8 sm:p-12 lg:p-16 bg-[#050608]">
        <div className="w-full max-w-[380px]">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              {mode === 'login' ? 'Log into HackLab Ads' : 'Create Ad Account'}
            </h2>
            <p className="text-xs text-zinc-400 mt-1.5">
              {mode === 'login'
                ? 'Sign in with your advertiser credentials'
                : 'Set up your brand account to launch campaigns'}
            </p>
          </div>

          <div className="flex gap-1 p-1 bg-[#0B0D12] rounded-xl border border-white/[0.07] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                mode === 'login' ? 'bg-[#0078FF] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                mode === 'register' ? 'bg-[#0078FF] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={submit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-4 py-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#0078FF] transition"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Brand / Business"
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#0078FF] transition"
                  />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'INR' | 'USD')}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#0078FF] transition"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <input
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="Website URL (https://...)"
                  className="w-full px-4 py-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#0078FF] transition"
                />
              </>
            )}

            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Work email"
              className="w-full px-4 py-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#0078FF] transition"
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-4 py-3 pr-11 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#0078FF] transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0066FF] to-[#0088FF] hover:from-[#1474FF] hover:to-[#1E96FF] text-white font-semibold text-sm transition shadow-[0_8px_28px_rgba(0,120,255,0.32)] disabled:opacity-50"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Log in'
                : 'Create Ad Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
