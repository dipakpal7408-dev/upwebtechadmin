'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, FolderKanban, Loader2, RefreshCw, CalendarDays, AlertCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type ProjectRow = {
  id: string;
  project_code: string;
  name: string;
  description: string | null;
  status: string;
  deadline: string | null;
  website_url: string | null;
  staging_url: string | null;
  updated_at: string;
};

const statusStyles: Record<string, string> = {
  LEAD: 'bg-slate-800 text-slate-300',
  PLANNING: 'bg-violet-500/10 text-violet-300',
  DESIGN: 'bg-fuchsia-500/10 text-fuchsia-300',
  DEVELOPMENT: 'bg-cyan-500/10 text-cyan-300',
  TESTING: 'bg-amber-500/10 text-amber-300',
  CLIENT_REVIEW: 'bg-orange-500/10 text-orange-300',
  COMPLETED: 'bg-emerald-500/10 text-emerald-300',
};

export default function ClientProjectsPage() {
  const { user, isReady } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProjects = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.id) {
      setProjects([]);
      setError(supabase ? 'Client account profile is not available. Please sign in again.' : 'Supabase is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error: queryError } = await supabase
      .from('projects')
      .select('id, project_code, name, description, status, deadline, website_url, staging_url, updated_at')
      .order('updated_at', { ascending: false });

    if (queryError) {
      setError(queryError.message);
      setProjects([]);
    } else {
      // Project RLS limits this result to the signed-in client and staff-visible rows.
      setProjects((data || []) as ProjectRow[]);
      setError('');
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (isReady && user) void loadProjects();
  }, [isReady, user, loadProjects]);

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-cyan-300"><FolderKanban className="h-4 w-4" /><span className="text-[11px] font-bold uppercase tracking-[0.2em]">Client workspace</span></div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white">My projects</h1>
          <p className="mt-1 text-sm text-slate-400">Your project progress, staging previews and published deliverables.</p>
        </div>
        <button onClick={() => void loadProjects()} disabled={loading || !user} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-slate-200 disabled:opacity-50">
          <RefreshCw className="h-4 w-4" />Refresh
        </button>
      </header>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading your projects…</div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-slate-500" />
          <h2 className="mt-3 text-sm font-bold text-white">No projects yet</h2>
          <p className="mt-1 text-xs text-slate-400">When your service request is approved and converted into a project, it will appear here.</p>
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <article key={project.id} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] text-cyan-300">{project.project_code}</span>
                  <h2 className="mt-1 text-base font-bold text-white">{project.name}</h2>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${statusStyles[project.status] || statusStyles.LEAD}`}>{project.status.replaceAll('_', ' ')}</span>
              </div>
              {project.description && <p className="whitespace-pre-wrap text-xs leading-5 text-slate-400">{project.description}</p>}
              <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                <span className="flex items-center gap-1.5 text-slate-400"><CalendarDays className="h-3.5 w-3.5" />Target date</span>
                <span className="text-slate-200">{project.deadline ? new Date(project.deadline + 'T00:00:00').toLocaleDateString() : 'Not scheduled'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {project.staging_url && <a href={project.staging_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20">Preview project <ExternalLink className="h-3.5 w-3.5" /></a>}
                {project.website_url && <a href={project.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500">Open live website <ExternalLink className="h-3.5 w-3.5" /></a>}
              </div>
              <p className="text-[10px] text-slate-500">Last updated {new Date(project.updated_at).toLocaleString()}</p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
