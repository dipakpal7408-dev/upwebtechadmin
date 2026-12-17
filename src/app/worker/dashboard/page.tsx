'use client';

/* eslint-disable react-hooks/set-state-in-effect -- Supabase data is loaded asynchronously after session verification. */

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Bell, CheckCircle2, Clock3, FolderKanban, Loader2, RefreshCw, ShieldCheck, ListTodo } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type WorkerProfile = { id: string; full_name: string; designation: string; employee_code: string; status: string };
type TaskRow = { id: string; title: string; status: string; priority: string; deadline: string | null; project: { name: string; project_code: string } | null };
type SprintRow = { id: string; duration_minutes: number; notes: string; log_date: string; created_at: string };
type NoticeRow = { id: string; title: string; content: string; category: string; priority: string; created_at: string };

const statusLabel: Record<string, string> = {
  TODO: 'To do', IN_PROGRESS: 'In progress', BLOCKED: 'Blocked',
  IN_REVIEW: 'Awaiting review', CHANGES_REQUIRED: 'Changes requested', DONE: 'Approved',
};

export default function WorkerDashboardPage() {
  const { user, isReady } = useAuth();
  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [sprints, setSprints] = useState<SprintRow[]>([]);
  const [notice, setNotice] = useState<NoticeRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.id) {
      setError('A verified worker session and Supabase connection are required.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const { data: profile, error: profileError } = await supabase
      .from('workers')
      .select('id, full_name, designation, employee_code, status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (profileError) {
      setError(profileError.message);
      setLoading(false);
      return;
    }
    if (!profile || profile.status !== 'ACTIVE') {
      setWorker(null);
      setTasks([]);
      setSprints([]);
      setNotice(null);
      setError('Your active worker profile is not linked yet. Please contact the administrator.');
      setLoading(false);
      return;
    }

    setWorker(profile as WorkerProfile);
    const [{ data: taskRows, error: taskError }, { data: sprintRows, error: sprintError }, { data: noticeRows, error: noticeError }] = await Promise.all([
      supabase.from('tasks')
        .select('id,title,status,priority,deadline,project:projects(name,project_code)')
        .eq('assigned_worker_id', profile.id)
        .order('deadline', { ascending: true, nullsFirst: false })
        .limit(8),
      supabase.from('sprint_logs')
        .select('id,duration_minutes,notes,log_date,created_at')
        .eq('worker_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(8),
      supabase.from('notices')
        .select('id,title,content,category,priority,created_at')
        .or('audience.eq.ALL,audience.eq.WORKER')
        .order('created_at', { ascending: false })
        .limit(1),
    ]);

    if (taskError) setError(taskError.message);
    else setTasks((taskRows || []) as unknown as TaskRow[]);
    if (sprintError) setError(sprintError.message);
    else setSprints((sprintRows || []) as SprintRow[]);
    if (noticeError) setError(noticeError.message);
    else setNotice(((noticeRows || [])[0] as NoticeRow | undefined) || null);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (isReady && user) void loadDashboard();
  }, [isReady, user, loadDashboard]);

  const activeTasks = tasks.filter((task) => !['DONE', 'IN_REVIEW'].includes(task.status));
  const reviewTasks = tasks.filter((task) => task.status === 'IN_REVIEW');
  const completedTasks = tasks.filter((task) => task.status === 'DONE');
  const minutesLogged = sprints.reduce((total, sprint) => total + sprint.duration_minutes, 0);

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-emerald-300"><ShieldCheck className="h-4 w-4" /><span className="text-[11px] font-bold uppercase tracking-[0.2em]">Worker workspace · Live data</span></div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white">Welcome, {worker?.full_name || 'Worker'}</h1>
          <p className="mt-1 text-sm text-slate-400">{worker ? `${worker.designation} · ${worker.employee_code}` : 'Your assigned work and updates appear here.'}</p>
          <p className="mt-1 text-xs text-slate-500">Signed in as {user?.email || 'Worker'}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/worker/tasks" className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300"><ListTodo className="h-4 w-4" /> Open my tasks</Link>
          <button type="button" onClick={() => void loadDashboard()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin" />Loading your live workspace…</div> : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-center gap-2 text-xs text-slate-400"><ListTodo className="h-4 w-4 text-cyan-300" /> Active tasks</div><p className="mt-2 text-2xl font-black text-white">{activeTasks.length}</p></div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-center gap-2 text-xs text-slate-400"><Clock3 className="h-4 w-4 text-amber-300" /> Awaiting review</div><p className="mt-2 text-2xl font-black text-amber-300">{reviewTasks.length}</p></div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-center gap-2 text-xs text-slate-400"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> Approved tasks</div><p className="mt-2 text-2xl font-black text-emerald-300">{completedTasks.length}</p></div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-center gap-2 text-xs text-slate-400"><Activity className="h-4 w-4 text-purple-300" /> Logged hours</div><p className="mt-2 text-2xl font-black text-white">{(minutesLogged / 60).toFixed(1)}<span className="ml-1 text-xs font-semibold text-slate-500">hrs</span></p></div>
          </section>

          <section className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
            <div className="space-y-3">
              <div className="flex items-center justify-between"><div><h2 className="text-base font-bold text-white">Assigned tasks</h2><p className="mt-1 text-xs text-slate-500">Only tasks assigned to your worker account.</p></div><Link href="/worker/tasks" className="text-xs font-semibold text-cyan-300 hover:underline">View all →</Link></div>
              {tasks.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center"><FolderKanban className="mx-auto h-7 w-7 text-slate-600" /><p className="mt-3 text-sm font-semibold text-slate-300">No tasks assigned yet</p><p className="mt-1 text-xs text-slate-500">New tasks from the admin team will appear here.</p></div> : tasks.slice(0, 5).map((task) => <article key={task.id} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-[10px] font-mono text-cyan-300">{task.project?.project_code || 'Project'} · {task.project?.name || 'Project details'}</p><h3 className="mt-1 truncate text-sm font-bold text-white">{task.title}</h3><p className="mt-1 text-[11px] text-slate-500">Deadline: {task.deadline || 'Not set'}</p></div><span className="w-fit shrink-0 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-300">{statusLabel[task.status] || task.status}</span></article>)}
            </div>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <div className="flex items-center gap-2 text-emerald-300"><Bell className="h-4 w-4" /><h2 className="text-sm font-bold text-white">Latest team notice</h2></div>
                {notice ? <><p className="mt-3 text-xs font-bold text-cyan-300">{notice.category} · {notice.priority}</p><h3 className="mt-1 text-sm font-bold text-white">{notice.title}</h3><p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-400">{notice.content}</p><p className="mt-3 text-[10px] text-slate-600">{new Date(notice.created_at).toLocaleString('en-IN')}</p></> : <p className="mt-3 text-xs text-slate-500">No team notices have been published yet.</p>}
                <Link href="/worker/notices" className="mt-4 inline-block text-xs font-semibold text-cyan-300 hover:underline">Open notice board →</Link>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <h2 className="text-sm font-bold text-white">Recent sprint logs</h2>
                {sprints.length === 0 ? <p className="mt-3 text-xs text-slate-500">No time logs recorded yet.</p> : <div className="mt-3 space-y-3">{sprints.slice(0, 4).map((sprint) => <div key={sprint.id} className="border-b border-slate-800 pb-3 last:border-0 last:pb-0"><div className="flex justify-between gap-2 text-xs"><span className="text-slate-300">{sprint.log_date}</span><strong className="text-emerald-300">{sprint.duration_minutes} min</strong></div><p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{sprint.notes || 'Sprint work'}</p></div>)}</div>}
              </div>
            </aside>
          </section>
        </>
      )}
    </main>
  );
}
