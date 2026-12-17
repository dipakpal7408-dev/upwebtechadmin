'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BriefcaseBusiness, CheckCircle2, FileText, Loader2, Send } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function WorkWithUsPage() {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', skills: '', experience: '', portfolio_url: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const update = (field: keyof typeof form, value: string) => setForm(current => ({ ...current, [field]: value }));

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Application form is temporarily unavailable. Please try again later.'); setBusy(false); return; }
    const { error: insertError } = await supabase.from('worker_applications').insert({
      full_name: form.full_name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim(),
      skills: form.skills.trim(), experience: form.experience, portfolio_url: form.portfolio_url.trim() || null,
      message: form.message.trim() || null, status: 'PENDING',
    });
    if (insertError) {
      setError(insertError.code === '42P01' || insertError.code === 'PGRST205'
        ? 'Application system is being configured. Please try again shortly.'
        : 'Your application could not be submitted. Please check your details and try again.');
    } else {
      setSubmitted(true);
      setForm({ full_name: '', email: '', phone: '', skills: '', experience: '', portfolio_url: '', message: '' });
    }
    setBusy(false);
  };

  return <main className="min-h-screen bg-[#070b14] px-4 py-10 text-slate-100 sm:py-16"><div className="mx-auto max-w-3xl">
    <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to UP Web Tech</Link>
    <section className="mt-7 overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl">
      <div className="border-b border-slate-800 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-cyan-950/70 p-7 sm:p-9">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300"><BriefcaseBusiness className="h-4 w-4" /> Join our delivery team</span>
        <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Work With Us</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Are you a designer, developer, editor or digital specialist? Share your details. Our admin team will review your application and contact you if there is a suitable opportunity.</p>
      </div>
      <div className="p-6 sm:p-9">{submitted ? <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-7 text-center" role="status">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-300" /><h2 className="mt-3 text-xl font-bold text-white">Application received</h2>
        <p className="mt-2 text-sm text-emerald-100/80">Your application is pending admin review. This does not create a worker account or grant portal access.</p>
        <button onClick={() => setSubmitted(false)} className="mt-5 rounded-xl border border-emerald-400/30 px-4 py-2 text-sm font-bold text-emerald-200 hover:bg-emerald-400/10">Submit another application</button>
      </div> : <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-300">Full name *<input required minLength={2} maxLength={100} value={form.full_name} onChange={e => update('full_name',e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none focus:border-emerald-400" placeholder="Your full name" /></label>
          <label className="block text-xs font-semibold text-slate-300">Email address *<input required type="email" maxLength={254} value={form.email} onChange={e => update('email',e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none focus:border-emerald-400" placeholder="you@example.com" /></label>
          <label className="block text-xs font-semibold text-slate-300">Phone / WhatsApp *<input required type="tel" minLength={7} maxLength={25} value={form.phone} onChange={e => update('phone',e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none focus:border-emerald-400" placeholder="+91..." /></label>
          <label className="block text-xs font-semibold text-slate-300">Experience *<select required value={form.experience} onChange={e => update('experience',e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none focus:border-emerald-400"><option value="">Select experience</option><option>Beginner / Learning</option><option>Less than 1 year</option><option>1–3 years</option><option>3–5 years</option><option>5+ years</option></select></label>
        </div>
        <label className="block text-xs font-semibold text-slate-300">Your skills and services *<textarea required minLength={2} maxLength={1200} rows={3} value={form.skills} onChange={e => update('skills',e.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-emerald-400" placeholder="React, Next.js, graphic design, video editing..." /></label>
        <label className="block text-xs font-semibold text-slate-300">Portfolio / work sample link (optional)<input type="url" maxLength={500} value={form.portfolio_url} onChange={e => update('portfolio_url',e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none focus:border-emerald-400" placeholder="https://..." /></label>
        <label className="block text-xs font-semibold text-slate-300">Tell us about yourself (optional)<textarea rows={4} maxLength={2000} value={form.message} onChange={e => update('message',e.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-emerald-400" placeholder="What kind of work would you like to do?" /></label>
        {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs leading-5 text-slate-400"><FileText className="mr-2 inline h-4 w-4 text-emerald-300" />Submitting sends an application only. It does not create an account, promise work, or grant Worker access. Admin approval is required.</div>
        <button disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{busy ? 'Submitting…' : 'Submit Worker Application'}</button>
      </form>}</div>
    </section></div></main>;
}
