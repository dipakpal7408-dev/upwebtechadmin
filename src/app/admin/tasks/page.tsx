'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardList, Loader2, Plus, RefreshCw, Search, Send, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type ProjectOption = { id: string; name: string; project_code: string };
type WorkerOption = { id: string; designation: string; email: string; user_id: string | null };
type TaskRow = {
  id: string; project_id: string; assigned_worker_id: string | null; title: string;
  description: string | null; priority: string; status: string; deadline: string | null;
  worker_notes: string | null; submission_url: string | null; submitted_at: string | null;
  review_feedback: string | null; updated_at: string;
};
const inputClass = 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-500';
const statusClass: Record<string, string> = {
  TODO: 'text-slate-300 bg-slate-800', IN_PROGRESS: 'text-cyan-300 bg-cyan-500/10',
  BLOCKED: 'text-rose-300 bg-rose-500/10', IN_REVIEW: 'text-amber-300 bg-amber-500/10',
  CHANGES_REQUIRED: 'text-orange-300 bg-orange-500/10', DONE: 'text-emerald-300 bg-emerald-500/10',
};

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [workers, setWorkers] = useState<WorkerOption[]>([]);
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [workerId, setWorkerId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [deadline, setDeadline] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase configure nahi hai. Live admin task workflow ke liye environment setup karein.'); setLoading(false); return; }
    setLoading(true);
    const [taskResult, projectResult, workerResult] = await Promise.all([
      supabase.from('tasks').select('id, project_id, assigned_worker_id, title, description, priority, status, deadline, worker_notes, submission_url, submitted_at, review_feedback, updated_at').order('updated_at', { ascending: false }),
      supabase.from('projects').select('id, name, project_code').order('created_at', { ascending: false }),
      supabase.from('workers').select('id, designation, email, user_id').eq('status', 'ACTIVE').order('email'),
    ]);
    const failed = taskResult.error || projectResult.error || workerResult.error;
    if (failed) setError(failed.message);
    else {
      setTasks((taskResult.data || []) as TaskRow[]);
      setProjects((projectResult.data || []) as ProjectOption[]);
      setWorkers((workerResult.data || []) as WorkerOption[]);
      setError('');
    }
    setLoading(false);
  }, []);

  // The async loader synchronizes Supabase data after mount; state updates occur after its network request.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const projectName = (id: string) => projects.find((item) => item.id === id)?.name || 'Project';
  const workerName = (id: string | null) => {
    if (!id) return 'Unassigned';
    const worker = workers.find((item) => item.id === id);
    return worker ? worker.email : 'Worker account not linked';
  };
  const filtered = tasks.filter((task) =>
    (statusFilter === 'ALL' || task.status === statusFilter) &&
    [task.title, task.description || '', projectName(task.project_id), workerName(task.assigned_worker_id)]
      .some((value) => value.toLowerCase().includes(search.toLowerCase()))
  );

  const createTask = async (event: React.FormEvent) => {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !title.trim() || !projectId) return;
    setBusy(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('tasks').insert({
      title: title.trim(), description: description.trim() || null, project_id: projectId,
      assigned_worker_id: workerId || null, priority, status: 'TODO', deadline: deadline || null,
    });
    if (insertError) setError(insertError.message);
    else {
      setNotice('Task successfully created and assigned.');
      setTitle(''); setDescription(''); setProjectId(''); setWorkerId(''); setDeadline('');
      setShowCreate(false); await load();
    }
    setBusy(false);
  };

  const reviewTask = async (task: TaskRow, decision: 'DONE' | 'CHANGES_REQUIRED') => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    if (decision === 'CHANGES_REQUIRED' && !feedback[task.id]?.trim()) {
      setError('Changes request karne se pehle worker ke liye feedback likhein.'); return;
    }
    setBusy(true); setError(''); setNotice('');
    const { error: updateError } = await supabase.from('tasks').update({
      status: decision,
      review_feedback: feedback[task.id]?.trim() || null,
      reviewed_at: new Date().toISOString(),
    }).eq('id', task.id);
    if (updateError) setError(updateError.message);
    else { setNotice(decision === 'DONE' ? 'Task approved. Worker workspace updated.' : 'Changes requested. Worker can resume the task.'); await load(); }
    setBusy(false);
  };

  const pendingReview = tasks.filter((task) => task.status === 'IN_REVIEW').length;

  return (
    <main className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><div className="flex items-center gap-2 text-cyan-300"><ShieldCheck className="h-4 w-4" /><span className="text-[11px] font-bold uppercase tracking-[0.2em]">Admin operations</span></div><h1 className="mt-2 text-2xl font-black text-white">Tasks & work review</h1><p className="mt-1 text-sm text-slate-400">Assign work, inspect deliverables, approve completion or request changes.</p></div>
        <div className="flex gap-2"><button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-slate-200"><RefreshCw className="h-4 w-4" />Refresh</button><button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-black text-slate-950"><Plus className="h-4 w-4" />Assign task</button></div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">All tasks</p><p className="mt-2 text-2xl font-black text-white">{tasks.length}</p></div>
        <div className="rounded-2xl border border-amber-500/20 bg-slate-900 p-4"><p className="text-xs text-slate-400">Awaiting review</p><p className="mt-2 text-2xl font-black text-amber-300">{pendingReview}</p></div>
        <div className="rounded-2xl border border-emerald-500/20 bg-slate-900 p-4"><p className="text-xs text-slate-400">Approved</p><p className="mt-2 text-2xl font-black text-emerald-300">{tasks.filter((task) => task.status === 'DONE').length}</p></div>
      </section>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="h-4 w-4" />{error}</p>}
      {notice && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300"><CheckCircle2 className="h-4 w-4" />{notice}</p>}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks, projects, workers…" className={inputClass + ' pl-9'} /></div>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={inputClass + ' sm:w-56'}><option value="ALL">All statuses</option>{['TODO','IN_PROGRESS','BLOCKED','IN_REVIEW','CHANGES_REQUIRED','DONE'].map((status) => <option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select>
      </div>

      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading live tasks…</div>
      : filtered.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center"><ClipboardList className="mx-auto h-8 w-8 text-slate-500" /><p className="mt-3 text-sm text-slate-300">No tasks match this filter.</p></div>
      : <div className="grid gap-4 lg:grid-cols-2">{filtered.map((task) => <article key={task.id} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusClass[task.status] || statusClass.TODO}`}>{task.status.replaceAll('_',' ')}</span><span className="text-[10px] font-semibold uppercase text-slate-500">{task.priority} · Due {task.deadline || 'not set'}</span></div>
          <div><p className="text-[10px] font-mono text-cyan-300">{projectName(task.project_id)} · {workerName(task.assigned_worker_id)}</p><h2 className="mt-1 text-base font-bold text-white">{task.title}</h2>{task.description && <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-400">{task.description}</p>}</div>
          {task.status === 'IN_REVIEW' && <div className="space-y-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Worker submission {task.submitted_at ? '· ' + new Date(task.submitted_at).toLocaleString() : ''}</p>
            {task.worker_notes && <p className="whitespace-pre-wrap text-xs leading-5 text-slate-200">{task.worker_notes}</p>}
            {task.submission_url && <a href={task.submission_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-cyan-300 underline">Open deliverable <Send className="h-3 w-3" /></a>}
            <textarea rows={2} maxLength={10000} value={feedback[task.id] ?? task.review_feedback ?? ''} onChange={(event) => setFeedback((current) => ({ ...current, [task.id]: event.target.value }))} placeholder="Review feedback for the worker…" className={inputClass} />
            <div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => void reviewTask(task, 'CHANGES_REQUIRED')} className="rounded-lg border border-orange-500/30 px-3 py-2 text-xs font-bold text-orange-300 disabled:opacity-50">Request changes</button><button disabled={busy} onClick={() => void reviewTask(task, 'DONE')} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-black text-slate-950 disabled:opacity-50">Approve completion</button></div>
          </div>}
          {task.status === 'CHANGES_REQUIRED' && task.review_feedback && <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-3"><p className="text-[10px] font-bold uppercase text-orange-300">Feedback sent to worker</p><p className="mt-1 whitespace-pre-wrap text-xs text-slate-300">{task.review_feedback}</p></div>}
          {task.status === 'DONE' && <p className="flex items-center gap-2 text-xs text-emerald-300"><CheckCircle2 className="h-4 w-4" />Approved and completed</p>}
        </article>)}</div>}

      {showCreate && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><section className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"><h2 className="text-lg font-black text-white">Assign a new task</h2><p className="mt-1 text-xs text-slate-400">Task will be saved to the live project database.</p><form onSubmit={createTask} className="mt-5 space-y-3">
        <label className="block text-xs font-semibold text-slate-300">Task title *<input required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass + ' mt-1.5'} /></label>
        <label className="block text-xs font-semibold text-slate-300">Project *<select required value={projectId} onChange={(event) => setProjectId(event.target.value)} className={inputClass + ' mt-1.5'}><option value="">Choose project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name} ({project.project_code})</option>)}</select></label>
        <label className="block text-xs font-semibold text-slate-300">Assign worker<select value={workerId} onChange={(event) => setWorkerId(event.target.value)} className={inputClass + ' mt-1.5'}><option value="">Unassigned</option>{workers.filter((worker) => worker.user_id).map((worker) => <option key={worker.id} value={worker.id}>{worker.email} · {worker.designation}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-300">Priority<select value={priority} onChange={(event) => setPriority(event.target.value)} className={inputClass + ' mt-1.5'}>{['LOW','MEDIUM','HIGH','URGENT'].map((item) => <option key={item}>{item}</option>)}</select></label><label className="block text-xs font-semibold text-slate-300">Deadline<input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} className={inputClass + ' mt-1.5'} /></label></div>
        <label className="block text-xs font-semibold text-slate-300">Task specification<textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className={inputClass + ' mt-1.5'} /></label>
        <div className="flex justify-end gap-2 border-t border-slate-800 pt-4"><button type="button" onClick={() => setShowCreate(false)} className="rounded-xl px-4 py-2 text-xs text-slate-400">Cancel</button><button disabled={busy} type="submit" className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-50">{busy ? 'Saving…' : 'Create task'}</button></div>
      </form></section></div>}
    </main>
  );
}
