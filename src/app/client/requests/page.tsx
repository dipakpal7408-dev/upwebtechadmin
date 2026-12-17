'use client';

import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { ClipboardList, ExternalLink, Loader2, PlusCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type ServiceRequest = {
  id: string;
  service_type: string;
  title: string;
  description: string;
  budget_range: string | null;
  status: string;
  created_at: string;
  reference_url: string | null;
};

const serviceTypes = [
  'Website',
  'Web application',
  'Mobile app',
  'YouTube thumbnail',
  'Banner / graphic design',
  'Video editing',
  'Other',
];

const statusStyles: Record<string, string> = {
  SUBMITTED: 'border-sky-400/20 bg-sky-400/10 text-sky-300',
  REVIEWING: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
  QUOTED: 'border-violet-400/20 bg-violet-400/10 text-violet-300',
  ACCEPTED: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  DECLINED: 'border-rose-400/20 bg-rose-400/10 text-rose-300',
  CONVERTED: 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300',
};

const statusLabels: Record<string, string> = {
  SUBMITTED: 'Submitted',
  REVIEWING: 'Under review',
  QUOTED: 'Quote ready',
  ACCEPTED: 'Accepted',
  DECLINED: 'Not accepted',
  CONVERTED: 'Project created',
};

export default function ClientRequestsPage() {
  const { user, isDemoMode } = useAuth();
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [serviceType, setServiceType] = useState(serviceTypes[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budgetRange, setBudgetRange] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRequests = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.id) {
      setError('Secure database is not configured or your account session is unavailable.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: queryError } = await supabase
      .from('service_requests')
      .select('id, service_type, title, description, budget_range, reference_url, status, created_at')
      .order('created_at', { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      setRequests((data || []) as ServiceRequest[]);
      setError('');
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    // The async loader owns its loading/error state; this is the initial fetch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadRequests();
  }, [loadRequests]);

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.id) {
      setError('Please sign in again after secure database setup.');
      return;
    }
    setSaving(true);
    try {
      const { data: client, error: clientError } = await supabase
        .from('clients')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (clientError) throw clientError;
      if (!client) throw new Error('Your client profile is not linked yet. Please contact UP Web Tech support.');

      const { error: insertError } = await supabase.from('service_requests').insert({
        client_id: client.id,
        created_by: user.id,
        service_type: serviceType,
        title: title.trim(),
        description: description.trim(),
        budget_range: budgetRange || null,
        reference_url: referenceUrl.trim() || null,
      });
      if (insertError) throw insertError;

      setTitle('');
      setDescription('');
      setBudgetRange('');
      setReferenceUrl('');
      setNotice('Your request has been submitted. The UP Web Tech team can now review it.');
      await loadRequests();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit your request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <header>
        <div className="flex items-center gap-2 text-cyan-300">
          <ClipboardList className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-[0.18em]">New work request</span>
        </div>
        <h1 className="mt-2 text-2xl font-black text-white">What can we create for you?</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Tell us what you need. Our team will review your brief and follow up with the next steps.
        </p>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <form onSubmit={submitRequest} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
          <h2 className="text-base font-bold text-white">Request details</h2>
          <label className="block text-xs font-semibold text-slate-300">
            Type of service
            <select value={serviceType} onChange={(event) => setServiceType(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-cyan-400">
              {serviceTypes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-300">
            Project title
            <input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Business website for my company" className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-400" />
          </label>
          <label className="block text-xs font-semibold text-slate-300">
            Describe what you need
            <textarea required minLength={15} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Features, style, audience, deadlines, examples…" className="mt-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-400" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">
              Approximate budget
              <select value={budgetRange} onChange={(event) => setBudgetRange(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-cyan-400">
                <option value="">Not decided</option>
                <option value="Under ₹5,000">Under ₹5,000</option>
                <option value="₹5,000–₹15,000">₹5,000–₹15,000</option>
                <option value="₹15,000–₹50,000">₹15,000–₹50,000</option>
                <option value="₹50,000–₹1,00,000">₹50,000–₹1,00,000</option>
                <option value="Above ₹1,00,000">Above ₹1,00,000</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-300">
              Reference link (optional)
              <input type="url" value={referenceUrl} onChange={(event) => setReferenceUrl(event.target.value)} placeholder="https://…" className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-400" />
            </label>
          </div>
          {error && <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
          {notice && <p role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{notice}</p>}
          {isDemoMode && <p className="rounded-lg border border-amber-400/20 bg-amber-400/10 p-3 text-xs leading-5 text-amber-200">Preview mode is read-only. Connect Supabase and sign in with a verified client account to submit a real request.</p>}
          <button disabled={saving || isDemoMode} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />}
            {saving ? 'Submitting…' : 'Submit work request'}
          </button>
          <p className="text-[11px] text-slate-500">Submitting a request does not trigger a payment or create a paid order.</p>
        </form>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">Your requests</h2>
              <p className="mt-1 text-xs text-slate-500">Private to your client account</p>
            </div>
            <button type="button" onClick={() => void loadRequests()} className="rounded-lg border border-slate-700 p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white" aria-label="Refresh requests">
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          {loading ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">Loading your requests…</div>
          ) : requests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/60 p-6 text-center">
              <ClipboardList className="mx-auto h-7 w-7 text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-300">No requests yet</p>
              <p className="mt-1 text-xs text-slate-500">Your submitted work requests will appear here.</p>
            </div>
          ) : requests.map((request) => (
            <article key={request.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">{request.service_type}</p>
                  <h3 className="mt-1 break-words text-sm font-bold text-white">{request.title}</h3>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusStyles[request.status] || 'border-slate-700 bg-slate-950 text-slate-300'}`}>{statusLabels[request.status] || request.status}</span>
              </div>
              <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-slate-400">{request.description}</p>
              {request.budget_range && <p className="mt-3 text-[11px] text-slate-500">Budget: {request.budget_range}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <p className="text-[10px] text-slate-600">Submitted {new Date(request.created_at).toLocaleDateString('en-IN')}</p>
                {request.reference_url && <a href={request.reference_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300 hover:text-cyan-200">View reference <ExternalLink className="h-3 w-3" /></a>}
              </div>
            </article>
          ))}
        </section>
      </section>
    </div>
  );
}
