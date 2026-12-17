'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FolderKanban, ClipboardList, RefreshCw, Loader2, AlertCircle,
  CalendarDays, ExternalLink, ArrowRight, Sparkles,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type ProjectRow = {
  id: string;
  project_code: string;
  name: string;
  description: string | null;
  status: string;
  deadline: string | null;
  staging_url: string | null;
  website_url: string | null;
  updated_at: string;
};

type RequestRow = {
  id: string;
  service_type: string;
  title: string;
  status: string;
  created_at: string;
};

const projectStatus: Record<string, string> = {
  LEAD: 'Lead', PLANNING: 'Planning', DESIGN: 'Design', DEVELOPMENT: 'Development',
  TESTING: 'Testing', CLIENT_REVIEW: 'Client review', COMPLETED: 'Completed',
};
const requestStatus: Record<string, string> = {
  SUBMITTED: 'Submitted', REVIEWING: 'Under review', QUOTED: 'Quote ready',
  ACCEPTED: 'Accepted', DECLINED: 'Declined', CONVERTED: 'Converted to project',
};

export default function ClientDashboardPage() {
  const { user, isReady } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.id) {
      setProjects([]);
      setRequests([]);
      setError(supabase ? 'Your client profile is not available. Please sign in again.' : 'Live workspace is unavailable because Supabase is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    const [projectResult, requestResult] = await Promise.all([
      supabase.from('projects')
        .select('id, project_code, name, description, status, deadline, staging_url, website_url, updated_at')
        .order('updated_at', { ascending: false }),
      supabase.from('service_requests')
        .select('id, service_type, title, status, created_at')
        .order('created_at', { ascending: false }),
    ]);

    if (projectResult.error || requestResult.error) {
      setError(projectResult.error?.message || requestResult.error?.message || 'Unable to load your workspace.');
      setProjects([]);
      setRequests([]);
    } else {
      // Supabase RLS scopes both queries to the authenticated client's own records.
      setProjects((projectResult.data || []) as ProjectRow[]);
      setRequests((requestResult.data || []) as RequestRow[]);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (isReady && user?.id) void loadWorkspace();
  }, [isReady, user?.id, loadWorkspace]);

  const activeProjects = projects.filter((project) => project.status !== 'COMPLETED');

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" /> Client workspace
          </div>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-white">Welcome, {user?.fullName || 'Client'}</h1>
          <p className="mt-1 text-sm text-slate-400">Your real project progress and service requests, all in one place.</p>
        </div>
        <button onClick={() => void loadWorkspace()} disabled={loading || !user} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh workspace
        </button>
      </header>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs text-slate-400">Total projects</p>
          <p className="mt-2 text-3xl font-black text-white">{loading ? '—' : projects.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs text-slate-400">In progress</p>
          <p className="mt-2 text-3xl font-black text-cyan-300">{loading ? '—' : activeProjects.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs text-slate-400">Service requests</p>
          <p className="mt-2 text-3xl font-black text-white">{loading ? '—' : requests.length}</p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white"><FolderKanban className="h-4 w-4 text-cyan-300" /> My projects</h2>
            <p className="mt-1 text-xs text-slate-400">Live status and delivery links from your project records.</p>
          </div>
          <Link href="/client/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200">All projects <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading your projects…</div>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center">
            <FolderKanban className="mx-auto h-7 w-7 text-slate-500" />
            <h3 className="mt-3 text-sm font-bold text-white">No projects yet</h3>
            <p className="mt-1 text-xs text-slate-400">Once your service request is approved and converted, your project will appear here.</p>
            <Link href="/client/services" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-cyan-500">Explore services <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {projects.slice(0, 4).map((project) => (
              <article key={project.id} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] text-cyan-300">{project.project_code}</span>
                    <h3 className="mt-1 text-sm font-bold text-white">{project.name}</h3>
                  </div>
                  <span className="shrink-0 rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-[10px] font-semibold text-slate-300">{projectStatus[project.status] || project.status.replaceAll('_', ' ')}</span>
                </div>
                {project.description && <p className="line-clamp-2 text-xs leading-5 text-slate-400">{project.description}</p>}
                <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                  <span className="flex items-center gap-1.5 text-slate-400"><CalendarDays className="h-3.5 w-3.5" /> Target date</span>
                  <span className="text-slate-200">{project.deadline ? new Date(project.deadline + 'T00:00:00').toLocaleDateString() : 'Not scheduled'}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {project.staging_url && <a href={project.staging_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300">Preview <ExternalLink className="h-3.5 w-3.5" /></a>}
                  {project.website_url && <a href={project.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300">Live website <ExternalLink className="h-3.5 w-3.5" /></a>}
                </div>
                <p className="text-[10px] text-slate-500">Updated {new Date(project.updated_at).toLocaleString()}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white"><ClipboardList className="h-4 w-4 text-violet-300" /> Service requests</h2>
            <p className="mt-1 text-xs text-slate-400">Track the requests you have submitted to UP Web Tech.</p>
          </div>
          <Link href="/client/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200">View requests <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        {!loading && requests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-6 text-center text-xs text-slate-400">No service requests found yet.</div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
            {loading ? <div className="p-6 text-center text-xs text-slate-400">Loading requests…</div> : requests.slice(0, 5).map((request) => (
              <div key={request.id} className="flex flex-col justify-between gap-2 border-b border-slate-800 p-4 last:border-0 sm:flex-row sm:items-center">
                <div><p className="text-xs font-semibold text-white">{request.title}</p><p className="mt-1 text-[10px] text-slate-400">{request.service_type} · {new Date(request.created_at).toLocaleDateString()}</p></div>
                <span className="w-fit rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-[10px] font-semibold text-slate-300">{requestStatus[request.status] || request.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-col gap-3 rounded-2xl border border-cyan-500/15 bg-cyan-500/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-sm font-bold text-white">Need a new website, app or creative service?</h2><p className="mt-1 text-xs text-slate-400">Send a service request and our team will review your brief.</p></div>
        <Link href="/client/services" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-cyan-500">Browse services <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>
    </main>
  );
}
