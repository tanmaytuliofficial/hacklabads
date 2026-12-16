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
    <div className="min-h-screen w-full bg-white text-slate-900 grid lg:grid-cols-2">
      {/* Left Brand Half — Clean White with Soft Blue Ambient */}
      <div className="relative flex flex-col justify-between p-8 sm:p-12 lg:p-14 border-b lg:border-b-0 lg:border-r border-slate-200 bg-gradient-to-br from-white via-[#F8FAFC] to-[#EFF6FF] overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -left-24 w-[480px] h-[480px] rounded-full opacity-50 blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(0, 120, 255, 0.14) 0%, transparent 70%)' }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <HackLabAdsLogo size="md" theme="light" />
        </div>

        <div className="relative z-10 my-16 lg:my-0 max-w-lg">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.1]">
            HackLab Ads.
            <span className="block text-[#0078FF] italic mt-1">Manage Ads On a Go</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-4 leading-relaxed">
            Launch, target, and track campaigns across Settlr, HackRadar, Link &amp; QR, and the HackLab ecosystem.
          </p>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} HackLab Ads Platform
        </div>
      </div>

      {/* Right Auth Half — Clean White */}
      <div className="relative flex items-center justify-center p-8 sm:p-12 lg:p-16 bg-white">
        <div className="w-full max-w-[380px]">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              {mode === 'login' ? 'Log into HackLab Ads' : 'Create Ad Account'}
            </h2>
            <p className="text-xs text-slate-500 mt-1.5">
              {mode === 'login'
                ? 'Sign in with your advertiser credentials'
                : 'Set up your brand account to launch campaigns'}
            </p>
          </div>

          <div className="flex gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                mode === 'login' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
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
                mode === 'register' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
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
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0078FF] transition"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Brand / Business"
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0078FF] transition"
                  />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'INR' | 'USD')}
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-[#0078FF] transition"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <input
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="Website URL (https://...)"
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0078FF] transition"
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
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0078FF] transition"
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-4 py-3 pr-11 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0078FF] transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0078FF] hover:bg-[#0066E0] text-white font-semibold text-sm transition shadow-[0_6px_20px_rgba(0,120,255,0.24)] disabled:opacity-50"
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
