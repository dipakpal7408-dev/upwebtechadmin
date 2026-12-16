'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, RefreshCw } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type RequestRow = {
  id: string;
  service_type: string;
  title: string;
  description: string;
  budget_range: string | null;
  reference_url: string | null;
  status: string;
  created_at: string;
  clients: { company_name: string; contact_name: string; email: string } | null;
};

const statuses = ['SUBMITTED', 'REVIEWING', 'QUOTED', 'ACCEPTED', 'DECLINED'];

export default function AdminServiceRequestsPage() {
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [convertingId, setConvertingId] = useState('');

  const loadRequests = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase is not configured in this environment.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: queryError } = await supabase
      .from('service_requests')
      .select('id, service_type, title, description, budget_range, reference_url, status, created_at, clients(company_name, contact_name, email)')
      .order('created_at', { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      setRequests((data || []) as unknown as RequestRow[]);
      setError('');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // The async loader owns its loading/error state; this is the initial fetch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadRequests();
  }, [loadRequests]);

  const convertToProject = async (id: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setConvertingId(id);
    setError('');
    const { error: conversionError } = await supabase.rpc('convert_service_request_to_project', { request_id: id });
    if (conversionError) setError(conversionError.message);
    else await loadRequests();
    setConvertingId('');
  };

  const updateStatus = async (id: string, status: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSavingId(id);
    const { error: updateError } = await supabase
      .from('service_requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (updateError) setError(updateError.message);
    else setRequests((current) => current.map((request) => request.id === id ? { ...request, status } : request));
    setSavingId('');
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-cyan-300"><ClipboardList className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Client intake</span></div>
          <h1 className="mt-2 text-2xl font-black text-white">Service requests</h1>
          <p className="mt-1 text-xs text-slate-400">Review incoming briefs and update their progress. No payment is initiated here.</p>
        </div>
        <button type="button" onClick={() => void loadRequests()} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"><RefreshCw className="h-4 w-4" /> Refresh</button>
      </header>
      {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-sm text-slate-400">Loading requests…</div> : requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-10 text-center"><ClipboardList className="mx-auto h-8 w-8 text-slate-600" /><p className="mt-3 text-sm font-semibold text-slate-300">No service requests yet</p><p className="mt-1 text-xs text-slate-500">New client briefs will appear here.</p></div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <article key={request.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">{request.service_type}</span><span className="text-[10px] text-slate-600">·</span><span className="text-[10px] text-slate-500">{new Date(request.created_at).toLocaleString('en-IN')}</span></div>
                  <h2 className="mt-1 text-base font-bold text-white">{request.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">{request.clients?.company_name || request.clients?.contact_name || 'Client'} · {request.clients?.email || 'No email'}</p>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{request.description}</p>
                  <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-500">{request.budget_range && <span>Budget: {request.budget_range}</span>}{request.reference_url && <a href={request.reference_url} target="_blank" rel="noreferrer" className="text-cyan-400 underline">Reference link</a>}</div>
                </div>
                <div className="flex min-w-44 flex-col gap-3">
                <label className="block text-xs font-semibold text-slate-400">Request status
                  <select disabled={savingId === request.id} value={request.status} onChange={(event) => void updateStatus(request.id, event.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400 disabled:opacity-60">
                    {statuses.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
                  </select>
                </label>
                {request.status === 'ACCEPTED' && <button type="button" disabled={convertingId === request.id} onClick={() => void convertToProject(request.id)} className="rounded-xl bg-cyan-400 px-3 py-2.5 text-xs font-black text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60">{convertingId === request.id ? 'Creating project…' : 'Convert to project'}</button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
