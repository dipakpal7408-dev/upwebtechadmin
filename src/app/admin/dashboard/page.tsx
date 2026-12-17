'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity, AlertCircle, ArrowRight, ClipboardCheck, FolderKanban, BriefcaseBusiness,
  RefreshCw, Users, BriefcaseBusiness, Clock3, Loader2,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type ProjectRow = {
  id: string;
  project_code: string;
  name: string;
  status: string;
  deadline: string | null;
  updated_at: string;
};
type TaskRow = {
  id: string;
  title: string;
  status: string;
  deadline: string | null;
  updated_at: string;
};
type RequestRow = {
  id: string;
  title: string;
  service_type: string;
  status: string;
  created_at: string;
};

const statusLabel = (value: string) =>
  value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

function Metric({ label, value, hint, icon: Icon, tone = 'cyan' }: {
  label: string; value: number | string; hint: string;
  icon: React.ComponentType<{ className?: string }>; tone?: 'cyan' | 'violet' | 'amber' | 'emerald';
}) {
  const tones = {
    cyan: 'bg-cyan-500/10 text-cyan-300',
    violet: 'bg-violet-500/10 text-violet-300',
    amber: 'bg-amber-500/10 text-amber-300',
    emerald: 'bg-emerald-500/10 text-emerald-300',
  };
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <span className={`rounded-xl p-2 ${tones[tone]}`}><Icon className="h-4 w-4" /></span>
      </div>
      <p className="mt-3 text-3xl font-black text-white">{value}</p>
      <p className="mt-1 text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { user, isReady } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [clientCount, setClientCount] = useState(0);
  const [workerCount, setWorkerCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.id) {
      setError('Verified Supabase admin session is required to load live business data.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    const [projectResult, taskResult, requestResult, clientsResult, workersResult] = await Promise.all([
      supabase.from('projects')
        .select('id, project_code, name, status, deadline, updated_at')
        .order('updated_at', { ascending: false }).limit(8),
      supabase.from('tasks')
        .select('id, title, status, deadline, updated_at')
        .order('updated_at', { ascending: false }).limit(8),
      supabase.from('service_requests')
        .select('id, title, service_type, status, created_at')
        .order('created_at', { ascending: false }).limit(8),
      supabase.from('clients').select('id', { count: 'exact', head: true }),
      supabase.from('workers').select('id', { count: 'exact', head: true }),
    ]);

    const firstError = projectResult.error || taskResult.error || requestResult.error || clientsResult.error || workersResult.error;
    if (firstError) {
      setProjects([]);
      setTasks([]);
      setRequests([]);
      setClientCount(0);
      setWorkerCount(0);
      setError(firstError.message || 'Unable to load the live admin overview. Check your access and database policies.');
    } else {
      setProjects((projectResult.data || []) as ProjectRow[]);
      setTasks((taskResult.data || []) as TaskRow[]);
      setRequests((requestResult.data || []) as RequestRow[]);
      setClientCount(clientsResult.count || 0);
      setWorkerCount(workersResult.count || 0);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (isReady && user?.id) void loadDashboard();
  }, [isReady, user?.id, loadDashboard]);

  const activeProjects = useMemo(
    () => projects.filter((project) => !['COMPLETED', 'CANCELLED'].includes(project.status)).length,
    [projects],
  );
  const reviewTasks = useMemo(
    () => tasks.filter((task) => task.status === 'IN_REVIEW').length,
    [tasks],
  );
  const pendingRequests = useMemo(
    () => requests.filter((request) => ['SUBMITTED', 'REVIEWING', 'QUOTED'].includes(request.status)).length,
    [requests],
  );

  return (
    <main className="mx-auto max-w-7xl space-y-6">
      <div className="flex justify-end"><Link href="/admin/worker-applications" className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/20"><BriefcaseBusiness className="h-4 w-4" /> Worker Applications</Link></div>
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">
            <Activity className="h-3.5 w-3.5" /> Live operations
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-white">Admin Command Center</h1>
          <p className="mt-1 text-sm text-slate-400">Real client, project, task and service-request activity from Supabase.</p>
        </div>
        <button onClick={() => void loadDashboard()} disabled={loading || !user} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh data
        </button>
      </header>

      <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
        Financial totals and payment actions are intentionally excluded. Payment collection and money transfers remain LOCKED.
      </div>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Registered clients" value={loading ? '—' : clientCount} hint="Client records in the live database" icon={Users} tone="violet" />
        <Metric label="Workers" value={loading ? '—' : workerCount} hint="Worker profiles in the live database" icon={BriefcaseBusiness} tone="cyan" />
        <Metric label="Active projects" value={loading ? '—' : activeProjects} hint="Among the latest 8 updated projects" icon={FolderKanban} tone="emerald" />
        <Metric label="Tasks awaiting review" value={loading ? '—' : reviewTasks} hint="Among the latest 8 updated tasks" icon={ClipboardCheck} tone="amber" />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-800 p-5">
            <div><h2 className="text-sm font-bold text-white">Recent projects</h2><p className="mt-1 text-xs text-slate-400">Latest project updates</p></div>
            <Link href="/admin/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">Manage <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          {loading ? <div className="p-8 text-center text-xs text-slate-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading projects…</div> : projects.length === 0 ? <p className="p-6 text-center text-xs text-slate-400">No project records found.</p> : projects.slice(0, 6).map((project) => (
            <div key={project.id} className="flex items-center justify-between gap-3 border-b border-slate-800/70 p-4 last:border-0">
              <div className="min-w-0"><p className="truncate text-xs font-semibold text-white">{project.name}</p><p className="mt-1 font-mono text-[10px] text-slate-500">{project.project_code}</p></div>
              <div className="shrink-0 text-right"><span className="rounded-full border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-300">{statusLabel(project.status)}</span><p className="mt-2 text-[10px] text-slate-500">{project.deadline || 'No deadline'}</p></div>
            </div>
          ))}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-800 p-5">
            <div><h2 className="text-sm font-bold text-white">Task review queue</h2><p className="mt-1 text-xs text-slate-400">Recent worker task activity</p></div>
            <Link href="/admin/tasks" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">Review tasks <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          {loading ? <div className="p-8 text-center text-xs text-slate-400">Loading tasks…</div> : tasks.length === 0 ? <p className="p-6 text-center text-xs text-slate-400">No task records found.</p> : tasks.slice(0, 6).map((task) => (
            <div key={task.id} className="flex items-center justify-between gap-3 border-b border-slate-800/70 p-4 last:border-0">
              <div className="min-w-0"><p className="truncate text-xs font-semibold text-white">{task.title}</p><p className="mt-1 text-[10px] text-slate-500">Updated {new Date(task.updated_at).toLocaleDateString()}</p></div>
              <span className="shrink-0 rounded-full border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-300">{statusLabel(task.status)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-800 p-5">
          <div><h2 className="text-sm font-bold text-white">Incoming service requests</h2><p className="mt-1 text-xs text-slate-400">New work submitted by clients</p></div>
          <div className="flex items-center gap-3"><span className="text-[10px] text-amber-300">{loading ? '—' : pendingRequests} pending in latest 8</span><Link href="/admin/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">Open inbox <ArrowRight className="h-3.5 w-3.5" /></Link></div>
        </div>
        {loading ? <p className="p-6 text-center text-xs text-slate-400">Loading requests…</p> : requests.length === 0 ? <p className="p-6 text-center text-xs text-slate-400">No service requests found.</p> : requests.slice(0, 6).map((request) => (
          <div key={request.id} className="flex flex-col justify-between gap-2 border-b border-slate-800/70 p-4 last:border-0 sm:flex-row sm:items-center">
            <div><p className="text-xs font-semibold text-white">{request.title}</p><p className="mt-1 text-[10px] text-slate-500">{request.service_type} · {new Date(request.created_at).toLocaleDateString()}</p></div>
            <span className="w-fit rounded-full border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-300">{statusLabel(request.status)}</span>
          </div>
        ))}
      </section>

      <div className="flex items-center gap-2 text-[11px] text-slate-500"><Clock3 className="h-3.5 w-3.5" /> Data refreshes when this dashboard loads or when you select Refresh data.</div>
    </main>
  );
}
