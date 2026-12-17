'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

function describeAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code;
  const message = err instanceof Error ? err.message : '';
  switch (code) {
    case 'invalid_credentials':
    case 'user_not_found':
    case 'user_already_exists':
    case 'email_exists':
      return 'Invalid email or password.';
    case 'email_not_confirmed':
      return 'Please confirm your email address using the link we sent, then sign in.';
    case 'weak_password':
      return 'Please choose a stronger password (at least 8 characters).';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'email_address_invalid':
      return 'Please use a valid email address.';
  }
  if (message.startsWith('Your ')) return message;
  return 'Something went wrong while signing you in. Please try again.';
}

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');


  const signInWithGoogle = async () => {
    setError('');
    setMessage('');
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Google sign-in is unavailable because Supabase is not configured.');
      return;
    }
    setBusy(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/auth/callback' },
    });
    if (oauthError) {
      setBusy(false);
      setError(oauthError.message.toLowerCase().includes('provider is not enabled')
        ? 'Google sign-in is not enabled in Supabase. Enable Google under Authentication → Providers.'
        : 'Unable to start Google sign-in. Please try again.');
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Secure login is not configured yet. Add the Supabase URL and anon key to the deployment environment.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) throw signInError;
        const authUserId = data.user?.id;
        if (!authUserId) throw new Error('Your account session could not be verified. Please sign in again.');
        const { data: profile, error: profileError } = await supabase
          .from('users')
          .select('role, status')
          .eq('auth_user_id', authUserId)
          .maybeSingle();
        if (profileError) throw profileError;
        if (!profile || profile.status !== 'ACTIVE') {
          await supabase.auth.signOut();
          throw new Error('Your workspace profile is not active yet. Please contact the administrator.');
        }
        const workspaceByRole: Record<string, string> = {
          SUPER_ADMIN: '/admin/dashboard',
          ADMIN: '/admin/dashboard',
          WORKER: '/worker/dashboard',
          CLIENT: '/client/dashboard',
        };
        const destination = workspaceByRole[profile.role];
        if (!destination) {
          await supabase.auth.signOut();
          throw new Error('Your account does not have a supported workspace role.');
        }
        setMessage('Signed in. Opening your workspace…');
        router.replace(destination);
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          setMessage('Account created. Your client workspace is being prepared.');
          router.replace('/client/dashboard');
          router.refresh();
        } else {
          setMessage('Account created. Check your email to confirm your address, then sign in.');
          setMode('login');
        }
      }
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070b14] px-4 py-12 text-slate-100">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 h-96 w-96 rounded-full bg-blue-600/10 blur-3xl" />
      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950/90 shadow-2xl shadow-black/40 md:grid-cols-2">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-cyan-950 via-slate-900 to-blue-950 p-10 md:flex">
          <div>
            <div className="mb-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-400/10"><ShieldCheck className="h-6 w-6 text-cyan-300" /></div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">UP Web Tech Workspace</p>
            <h1 className="mt-5 text-4xl font-black leading-tight">One platform.<br />Every project.<br /><span className="text-cyan-300">Clear progress.</span></h1>
            <p className="mt-5 max-w-sm text-sm leading-7 text-slate-300">A dedicated place for clients, delivery teams and administrators to work together.</p>
          </div>
          <p className="text-xs text-slate-400">Secure access • Role-based workspaces • Payments currently locked</p>
        </div>
        <div className="p-7 sm:p-10">
          <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs font-semibold text-slate-400 transition hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to home</Link>
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">Welcome to UP Web Tech</p>
            <h2 className="mt-2 text-3xl font-black">{mode === 'login' ? 'Sign in' : 'Create your account'}</h2>
            <p className="mt-2 text-sm text-slate-400">{mode === 'login' ? 'Access your assigned workspace securely.' : 'New registrations start with client access.'}</p>
          </div>
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button type="button" onClick={() => { setMode('login'); setError(''); setMessage(''); }} className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${mode === 'login' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}>Sign in</button>
            <button type="button" onClick={() => { setMode('signup'); setError(''); setMessage(''); }} className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${mode === 'signup' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}>Create account</button>
          </div>

          <button type="button" onClick={signInWithGoogle} disabled={busy} className="mb-5 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-700 bg-white px-4 py-3 text-sm font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60">
            <span aria-hidden="true" className="text-lg font-black text-[#4285F4]">G</span>
            Continue with Google
          </button>
          <div className="mb-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600"><span className="h-px flex-1 bg-slate-800" />Or continue with email<span className="h-px flex-1 bg-slate-800" /></div>
          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && <label className="block text-xs font-semibold text-slate-300">Full name<div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3"><UserRound className="h-4 w-4 text-slate-500" /><input required value={fullName} onChange={e => setFullName(e.target.value)} className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-slate-600" placeholder="Your name" /></div></label>}
            <label className="block text-xs font-semibold text-slate-300">Email address<div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3"><Mail className="h-4 w-4 text-slate-500" /><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-slate-600" placeholder="you@example.com" /></div></label>
            <label className="block text-xs font-semibold text-slate-300">Password<div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3"><LockKeyhole className="h-4 w-4 text-slate-500" /><input required minLength={8} type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-slate-600" placeholder="At least 8 characters" /><button type="button" onClick={() => setShowPassword(v => !v)} className="text-slate-500 hover:text-white" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></label>
            {error && <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
            {message && <p role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{message}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center rounded-xl bg-cyan-400 px-4 py-3.5 text-sm font-black text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in securely' : 'Create client account'}</button>
          </form>
          <p className="mt-6 text-center text-[11px] leading-5 text-slate-500">Staff roles are assigned by an administrator. New self-service registrations cannot grant admin or worker privileges.</p>
        </div>
      </section>
    </main>
  );
}
