'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FolderKanban, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type ProjectRow = { id: string; project_code: string; name: string; description: string | null; status: string; priority: string; deadline: string | null; staging_url: string | null; repository_url: string | null; updated_at: string };

export default function WorkerLiveProjectsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase configure nahi hai.'); setLoading(false); return; }
    const { data, error: queryError } = await supabase.from('projects').select('id, project_code, name, description, status, priority, deadline, staging_url, repository_url, updated_at').order('updated_at', { ascending: false });
    if (queryError) setError(queryError.message);
    else { setProjects((data || []) as ProjectRow[]); setError(''); }
    setLoading(false);
  }, []);

  // The async loader synchronizes Supabase data after mount; state updates occur after its network request.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-emerald-300"><FolderKanban className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Worker workspace</span></div><h1 className="mt-2 text-2xl font-black text-white">My assigned projects</h1><p className="mt-1 text-xs text-slate-400">Signed in as {user?.email || 'Worker'} · Sirf aapko assign projects dikhte hain.</p></div><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200"><RefreshCw className="h-4 w-4" /> Refresh</button></header>
      {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-sm text-slate-400">Loading assigned projects…</div> : projects.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center text-sm text-slate-400">Abhi aapko koi live project assign nahi hua hai.</div> : <div className="grid gap-3 md:grid-cols-2">{projects.map((p) => <article key={p.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center justify-between gap-2"><span className="font-mono text-[10px] text-emerald-300">{p.project_code}</span><span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] text-slate-300">{p.status.replaceAll('_', ' ')}</span></div><h2 className="mt-3 text-base font-bold text-white">{p.name}</h2><p className="mt-2 text-xs text-slate-400">Priority: {p.priority} · Deadline: {p.deadline || 'Not set'}</p>{p.description && <p className="mt-3 text-sm leading-6 text-slate-300">{p.description}</p>}<div className="mt-4 flex flex-wrap gap-3 text-xs">{p.staging_url && <a className="text-cyan-300 underline" href={p.staging_url} target="_blank" rel="noreferrer">Staging preview</a>}{p.repository_url && <a className="text-cyan-300 underline" href={p.repository_url} target="_blank" rel="noreferrer">Repository</a>}</div></article>)}</div>}
    </div>
  );
}
