'use client';

/* eslint-disable react-hooks/set-state-in-effect -- async Supabase loader updates state after the request resolves. */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, ExternalLink, Loader2, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import ProjectFilesPanel from '@/components/projects/ProjectFilesPanel';

type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'IN_REVIEW' | 'CHANGES_REQUIRED' | 'DONE';
type TaskRow = {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  priority: string;
  status: TaskStatus;
  deadline: string | null;
  worker_notes: string | null;
  submission_url: string | null;
  submitted_at: string | null;
  review_feedback: string | null;
  project: { name: string; project_code: string } | null;
};

const statusLabel: Record<TaskStatus, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  BLOCKED: 'Blocked',
  IN_REVIEW: 'Waiting for admin review',
  CHANGES_REQUIRED: 'Changes requested',
  DONE: 'Approved',
};

const statusStyle: Record<TaskStatus, string> = {
  TODO: 'border-slate-700 bg-slate-800 text-slate-300',
  IN_PROGRESS: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  BLOCKED: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  IN_REVIEW: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  CHANGES_REQUIRED: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  DONE: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

export default function WorkerTasksPage() {
  const { user, isReady } = useAuth();
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [links, setLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyTask, setBusyTask] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Live task workspace ke liye Supabase configure karna zaroori hai.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: queryError } = await supabase
      .from('tasks')
      .select('id, project_id, title, description, priority, status, deadline, worker_notes, submission_url, submitted_at, review_feedback, project:projects(name, project_code)')
      .order('deadline', { ascending: true, nullsFirst: false });

    if (queryError) {
      setError(queryError.message);
    } else {
      const rows = (data || []) as unknown as TaskRow[];
      setTasks(rows);
      setNotes((current) => Object.fromEntries(rows.map((task) => [task.id, current[task.id] ?? task.worker_notes ?? ''])));
      setLinks((current) => Object.fromEntries(rows.map((task) => [task.id, current[task.id] ?? task.submission_url ?? ''])));
      setError('');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isReady && user) void load();
  }, [isReady, user, load]);

  const updateTask = async (task: TaskRow, status: TaskStatus) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusyTask(task.id);
    setError('');
    setNotice('');
    const payload = {
      status,
      worker_notes: notes[task.id] || null,
      submission_url: links[task.id]?.trim() || null,
      ...(status === 'IN_REVIEW' ? { submitted_at: new Date().toISOString() } : {}),
    };
    const { error: updateError } = await supabase.from('tasks').update(payload).eq('id', task.id);
    if (updateError) {
      setError(updateError.message);
    } else {
      setNotice(status === 'IN_REVIEW' ? 'Task admin review ke liye submit ho gaya.' : 'Task status update ho gaya.');
      await load();
    }
    setBusyTask(null);
  };

  const activeCount = tasks.filter((task) => !['DONE', 'IN_REVIEW'].includes(task.status)).length;
  const reviewCount = tasks.filter((task) => task.status === 'IN_REVIEW').length;
  const doneCount = tasks.filter((task) => task.status === 'DONE').length;

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-emerald-300"><ShieldCheck className="h-4 w-4" /><span className="text-[11px] font-bold uppercase tracking-[0.2em]">Worker workspace</span></div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white">My tasks</h1>
          <p className="mt-1 text-sm text-slate-400">Apne assigned tasks par kaam karein aur complete hone par admin review ke liye bhejein.</p>
          <p className="mt-1 text-xs text-slate-500">Signed in as {user?.email || 'Worker'}</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh tasks</button>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Active work</p><p className="mt-2 text-2xl font-black text-white">{activeCount}</p></div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Awaiting review</p><p className="mt-2 text-2xl font-black text-amber-300">{reviewCount}</p></div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Approved tasks</p><p className="mt-2 text-2xl font-black text-emerald-300">{doneCount}</p></div>
      </section>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300"><CheckCircle2 className="h-4 w-4 shrink-0" />{notice}</div>}

      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin" />Loading your assigned tasks…</div>
      : tasks.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-emerald-300" /><h2 className="mt-3 font-bold text-white">No tasks assigned</h2><p className="mt-1 text-sm text-slate-400">Jab admin aapko task assign karega, woh yahan dikhai dega.</p></div>
      : <div className="grid gap-4 lg:grid-cols-2">{tasks.map((task) => <article key={task.id} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusStyle[task.status]}`}>{statusLabel[task.status]}</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{task.priority} priority</span>
          </div>
          <div>
            <p className="text-[10px] font-mono text-cyan-300">{task.project?.project_code || 'Project'} · {task.project?.name || 'Project details unavailable'}</p>
            <h2 className="mt-2 text-base font-bold text-white">{task.title}</h2>
            {task.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-400">{task.description}</p>}
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><Clock3 className="h-3.5 w-3.5" />Deadline: {task.deadline || 'Not set'}</p>
          </div>

          {task.project_id && <ProjectFilesPanel projectId={task.project_id} />}
          {task.review_feedback && <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-orange-300">Admin feedback</p><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-300">{task.review_feedback}</p></div>}
          {task.status !== 'DONE' && task.status !== 'IN_REVIEW' && <>
            <div><label htmlFor={`notes-${task.id}`} className="mb-1.5 block text-xs font-semibold text-slate-300">Work notes / review summary</label><textarea id={`notes-${task.id}`} value={notes[task.id] || ''} onChange={(event) => setNotes((current) => ({ ...current, [task.id]: event.target.value }))} rows={3} maxLength={10000} placeholder="What have you completed? Mention pending items…" className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-500" /></div>
            <div><label htmlFor={`link-${task.id}`} className="mb-1.5 block text-xs font-semibold text-slate-300">Deliverable link (optional)</label><input id={`link-${task.id}`} type="url" value={links[task.id] || ''} onChange={(event) => setLinks((current) => ({ ...current, [task.id]: event.target.value }))} maxLength={2048} placeholder="https://…" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-500" /></div>
            <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
              {task.status !== 'IN_PROGRESS' && <button disabled={busyTask === task.id} onClick={() => void updateTask(task, 'IN_PROGRESS')} className="rounded-lg border border-cyan-500/30 px-3 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-50">Start / Resume</button>}
              <button disabled={busyTask === task.id} onClick={() => void updateTask(task, 'BLOCKED')} className="rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/10 disabled:opacity-50">Mark blocked</button>
              <button disabled={busyTask === task.id} onClick={() => void updateTask(task, 'IN_REVIEW')} className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300 disabled:opacity-50"><Send className="h-3.5 w-3.5" />Submit for review</button>
            </div>
          </>}
          {task.status === 'IN_REVIEW' && <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">Your submission is waiting for admin review.</div>}
          {task.status === 'DONE' && <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-300"><CheckCircle2 className="h-4 w-4" />Admin approved this task.</div>}
          {task.submission_url && <a href={task.submission_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-cyan-300 underline">Open submitted work <ExternalLink className="h-3 w-3" /></a>}
          {busyTask === task.id && <p className="text-[11px] text-slate-500">Saving task update…</p>}
        </article>)}</div>}
    </main>
  );
}
