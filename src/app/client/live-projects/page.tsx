'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FolderKanban, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import ProjectFilesPanel from '@/components/projects/ProjectFilesPanel';

type ClientTask = { id: string; project_id: string; title: string; status: string; updated_at: string; completed_at: string | null };
type Milestone = { id: string; title: string; status: string; sort_order: number };
type ProjectRow = {
  id: string; project_code: string; name: string; description: string | null;
  status: string; deadline: string | null; staging_url: string | null; updated_at: string;
  milestones: Milestone[]; tasks: ClientTask[];
};

const stages = ['LEAD','PLANNING','REQUIREMENTS','DESIGN','DEVELOPMENT','TESTING','CLIENT_REVIEW','REVISION','APPROVED','DEPLOYED','COMPLETED'];

export default function ClientLiveProjectsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase configure nahi hai.'); setLoading(false); return; }
    setLoading(true);
    const [projectResult, taskResult] = await Promise.all([
      supabase.from('projects').select('id, project_code, name, description, status, deadline, staging_url, updated_at, milestones(id, title, status, sort_order)').order('updated_at', { ascending: false }),
      supabase.from('client_task_progress').select('id, project_id, title, status, updated_at, completed_at').order('updated_at', { ascending: false }),
    ]);
    const failed = projectResult.error || taskResult.error;
    if (failed) setError(failed.message);
    else {
      const taskRows = (taskResult.data || []) as ClientTask[];
      const rows = (projectResult.data || []) as unknown as Omit<ProjectRow, 'tasks'>[];
      setProjects(rows.map((project) => ({
        ...project,
        milestones: project.milestones || [],
        tasks: taskRows.filter((task) => task.project_id === project.id),
      })));
      setError('');
    }
    setLoading(false);
  }, []);

  // The async loader synchronizes Supabase data after mount; state updates occur after its network request.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-cyan-300"><FolderKanban className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Client portal</span></div><h1 className="mt-2 text-2xl font-black text-white">My projects & progress</h1><p className="mt-1 text-xs text-slate-400">Your account: {user?.email || 'Client'} · Private project updates.</p></div><button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 disabled:opacity-50"><RefreshCw className="h-4 w-4" /> Refresh</button></header>
      {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-sm text-slate-400">Loading your projects…</div>
      : projects.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center text-sm text-slate-400">Abhi aapke account mein koi project nahi hai. Service request bhejne ke baad team project create karegi.</div>
      : <div className="space-y-3">{projects.map((p) => {
        const index = stages.indexOf(p.status);
        const milestones = [...p.milestones].sort((a,b) => a.sort_order-b.sort_order);
        const approvedTasks = p.tasks.filter((task) => task.status === 'DONE').length;
        return <article key={p.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><span className="font-mono text-[10px] text-cyan-300">{p.project_code}</span><h2 className="mt-1 text-lg font-bold text-white">{p.name}</h2><p className="mt-1 text-xs text-slate-400">Status: {p.status.replaceAll('_',' ')} · Target: {p.deadline || 'To be decided'}</p></div>{p.staging_url && <a href={p.staging_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-300 underline">Preview <ExternalLink className="h-3.5 w-3.5" /></a>}</div>
          {p.description && <p className="mt-3 text-sm leading-6 text-slate-300">{p.description}</p>}
          <ProjectFilesPanel projectId={p.id} />
          <div className="mt-5"><div className="mb-2 flex justify-between text-[10px] text-slate-500"><span>Project journey</span><span>{index < 0 ? 'Status update pending' : Math.round(((index+1)/stages.length)*100)+'%'}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-cyan-400" style={{width: index < 0 ? '0%' : ((index+1)/stages.length*100)+'%'}} /></div></div>
          {p.tasks.length > 0 && <div className="mt-5 border-t border-slate-800 pt-4"><div className="flex items-center justify-between"><h3 className="text-xs font-bold text-slate-200">Delivery progress</h3><span className="text-[10px] text-emerald-300">{approvedTasks}/{p.tasks.length} approved</span></div><div className="mt-3 space-y-2">{p.tasks.map((task) => <div key={task.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-950 px-3 py-2.5"><span className="text-xs text-slate-300">{task.title}</span><span className={`shrink-0 text-[10px] font-semibold ${task.status === 'DONE' ? 'text-emerald-300' : task.status === 'IN_REVIEW' ? 'text-amber-300' : 'text-slate-400'}`}>{task.status === 'DONE' ? <><CheckCircle2 className="mr-1 inline h-3 w-3" />Approved</> : task.status === 'IN_REVIEW' ? 'In review' : 'In progress'}</span></div>)}</div><p className="mt-2 text-[10px] text-slate-500">Only task title and delivery status are shared. Internal worker notes and review feedback remain private.</p></div>}
          {milestones.length > 0 && <div className="mt-4 border-t border-slate-800 pt-4"><h3 className="text-xs font-bold text-slate-200">Milestones</h3><div className="mt-2 grid gap-2 sm:grid-cols-2">{milestones.map((m) => <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2 text-xs"><span className="text-slate-300">{m.title}</span><span className="text-[10px] text-cyan-300">{m.status.replaceAll('_',' ')}</span></div>)}</div></div>}
        </article>;
      })}</div>}
    </div>
  );
}
