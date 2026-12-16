'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, FolderKanban, RefreshCw, UserRoundCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type WorkerRow = { id: string; employee_code: string; designation: string; email: string; status: string };
type ProjectRow = {
  id: string; project_code: string; name: string; description: string | null;
  status: string; priority: string; deadline: string | null; assigned_worker_id: string | null;
  updated_at: string; clients: { company_name: string; contact_name: string } | null;
};

export default function AdminLiveProjectsPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [workers, setWorkers] = useState<WorkerRow[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase configure nahi hai. .env.local settings check karein.'); setLoading(false); return; }
    setLoading(true);
    const [projectResult, workerResult] = await Promise.all([
      supabase.from('projects').select('id, project_code, name, description, status, priority, deadline, assigned_worker_id, updated_at, clients(company_name, contact_name)').order('updated_at', { ascending: false }),
      supabase.from('workers').select('id, employee_code, designation, email, status').eq('status', 'ACTIVE').order('employee_code'),
    ]);
    if (projectResult.error) setError(projectResult.error.message);
    else {
      const rows = (projectResult.data || []) as unknown as ProjectRow[];
      setProjects(rows);
      setAssignments(Object.fromEntries(rows.map((p) => [p.id, p.assigned_worker_id || ''])));
    }
    if (workerResult.error) setError((current) => current || workerResult.error.message);
    else setWorkers((workerResult.data || []) as WorkerRow[]);
    setLoading(false);
  }, []);

  // The async loader synchronizes Supabase data after mount; state updates occur after its network request.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const assign = async (projectId: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSavingId(projectId); setError(''); setNotice('');
    const { error: result } = await supabase.rpc('assign_project_worker', {
      target_project_id: projectId,
      target_worker_id: assignments[projectId] || null,
    });
    if (result) setError(result.message);
    else { setNotice('Worker assignment save ho gaya.'); await load(); }
    setSavingId('');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div><div className="flex items-center gap-2 text-cyan-300"><FolderKanban className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Live database</span></div><h1 className="mt-2 text-2xl font-black text-white">Project control room</h1><p className="mt-1 text-xs text-slate-400">Supabase projects ko dekhein aur active workers assign karein.</p></div>
        <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200"><RefreshCw className="h-4 w-4" /> Refresh</button>
      </header>
      {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="mr-2 inline h-4 w-4" />{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{notice}</p>}
      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-sm text-slate-400">Loading live projects…</div> : projects.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center text-sm text-slate-400">Abhi Supabase mein koi project nahi hai. Accepted service request ko project mein convert karein.</div> : (
        <div className="space-y-3">{projects.map((project) => (
          <article key={project.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-[10px] text-cyan-300">{project.project_code}</span><span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] text-slate-300">{project.status.replaceAll('_', ' ')}</span><span className="text-[10px] text-slate-500">Priority: {project.priority}</span></div>
                <h2 className="mt-2 text-base font-bold text-white">{project.name}</h2>
                <p className="mt-1 text-xs text-slate-400">{project.clients?.company_name || project.clients?.contact_name || 'Client'} · Deadline: {project.deadline || 'Not set'}</p>
                {project.description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{project.description}</p>}
              </div>
              <div className="flex w-full flex-col gap-2 lg:max-w-xs">
                <label className="text-[11px] font-semibold text-slate-400">Assign delivery worker
                  <select value={assignments[project.id] || ''} onChange={(e) => setAssignments((current) => ({ ...current, [project.id]: e.target.value }))} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white">
                    <option value="">Unassigned</option>
                    {workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.employee_code} · {worker.designation} · {worker.email}</option>)}
                  </select>
                </label>
                <button disabled={savingId === project.id || (assignments[project.id] || '') === (project.assigned_worker_id || '')} onClick={() => void assign(project.id)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-3 py-2.5 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"><UserRoundCheck className="h-4 w-4" />{savingId === project.id ? 'Saving…' : 'Save assignment'}</button>
              </div>
            </div>
          </article>
        ))}</div>
      )}
    </div>
  );
}
