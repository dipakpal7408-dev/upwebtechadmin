'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollText, Search, RefreshCw, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type Log = { id: string; user_id: string | null; action: string; entity_type: string; entity_id: string | null; description: string; created_at: string };
type Profile = { id: string; full_name: string };

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase configure nahi hai. Live audit events ke liye database connect karein.'); setLoading(false); return; }
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError('Audit trail sirf signed-in admin ke liye available hai.'); setLoading(false); return; }
    const { data, error: queryError } = await supabase.from('activity_logs')
      .select('id,user_id,action,entity_type,entity_id,description,created_at')
      .order('created_at', { ascending: false }).limit(200);
    if (queryError) { setError(queryError.message); setLoading(false); return; }
    const rows = (data || []) as Log[];
    const ids = Array.from(new Set(rows.map(row => row.user_id).filter((id): id is string => !!id)));
    if (ids.length) {
      const { data: profiles } = await supabase.from('users').select('id,full_name').in('id', ids);
      const map: Record<string, string> = {};
      ((profiles || []) as Profile[]).forEach(profile => { map[profile.id] = profile.full_name; });
      setNames(map);
    } else setNames({});
    setLogs(rows); setError(''); setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return logs.filter(log => [log.description, log.action, log.entity_type, names[log.user_id || ''] || ''].some(value => value.toLowerCase().includes(term)));
  }, [logs, names, search]);

  return <main className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-cyan-300"><ShieldCheck className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Admin security</span></div><h1 className="mt-2 flex items-center gap-2 text-2xl font-black text-white">System Activity &amp; Audit Trail</h1><p className="mt-1 text-sm text-slate-400">Latest 200 database audit events · newest first</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200"><RefreshCw className="h-4 w-4" /> Refresh</button></header>
    <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"><div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search actor, action or description…" className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-cyan-500" /></div><span className="text-xs text-slate-400">{filtered.length} events</span></section>
    {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      {loading ? <p className="p-10 text-center text-sm text-slate-400">Loading audit trail…</p> : filtered.length === 0 ? <div className="p-12 text-center"><ScrollText className="mx-auto h-8 w-8 text-slate-600" /><p className="mt-3 text-sm text-slate-300">No activity events found.</p><p className="mt-1 text-xs text-slate-500">Events will appear when recorded in the database.</p></div> : <div className="divide-y divide-slate-800">{filtered.map(log => <article key={log.id} className="grid gap-2 p-4 sm:grid-cols-[180px_150px_140px_1fr] sm:items-start"><time className="text-[11px] text-slate-500">{new Date(log.created_at).toLocaleString()}</time><span className="truncate text-xs font-semibold text-cyan-300">{names[log.user_id || ''] || (log.user_id ? 'User' : 'System')}</span><span className="w-fit rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-slate-300">{log.action} · {log.entity_type}</span><p className="break-words text-sm text-slate-200">{log.description}</p></article>)}</div>}
    </section>
    <p className="text-[11px] text-slate-500">This page reads existing audit rows only. It does not fabricate events or allow log editing.</p>
  </main>;
}
