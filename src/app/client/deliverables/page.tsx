'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Download, ExternalLink, FileCheck2, FileText, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type Project = { id: string; name: string; project_code: string; status: string; updated_at: string };
type Deliverable = { id: string; project_id: string | null; file_name: string; file_url: string; file_type: string | null; file_size: number | null; visibility: string; created_at: string };
type Revision = { id: string; project_id: string; description: string; attachment_url: string | null; status: string; created_at: string; completed_at: string | null };

const dateLabel = (value: string) => new Date(value).toLocaleString();
const sizeLabel = (bytes: number | null) => {
  if (bytes === null) return 'Size unavailable';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

export default function ClientDeliverablesPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [files, setFiles] = useState<Deliverable[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return; }
    setLoading(true);
    const [projectResult, fileResult, revisionResult] = await Promise.all([
      supabase.from('projects').select('id, name, project_code, status, updated_at').order('updated_at', { ascending: false }),
      supabase.from('files').select('id, project_id, file_name, file_url, file_type, file_size, visibility, created_at').in('visibility', ['CLIENT_VISIBLE', 'PUBLIC']).order('created_at', { ascending: false }),
      supabase.from('revisions').select('id, project_id, description, attachment_url, status, created_at, completed_at').order('created_at', { ascending: false }),
    ]);
    const failure = projectResult.error || fileResult.error || revisionResult.error;
    if (failure) {
      setError(failure.message);
      setProjects([]); setFiles([]); setRevisions([]);
    } else {
      setProjects((projectResult.data || []) as Project[]);
      setFiles((fileResult.data || []) as Deliverable[]);
      setRevisions((revisionResult.data || []) as Revision[]);
      setError('');
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const projectMap = new Map(projects.map((project) => [project.id, project]));
  const projectName = (id: string | null) => id ? projectMap.get(id)?.name || 'Project' : 'General file';
  const statusTone: Record<string, string> = {
    OPEN: 'text-amber-300 bg-amber-500/10', IN_PROGRESS: 'text-cyan-300 bg-cyan-500/10',
    COMPLETED: 'text-emerald-300 bg-emerald-500/10', REJECTED: 'text-rose-300 bg-rose-500/10',
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-cyan-300"><FileCheck2 className="h-4 w-4" /><span className="text-[11px] font-bold uppercase tracking-[0.2em]">Client workspace</span></div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white">Deliverables & revisions</h1>
          <p className="mt-1 text-sm text-slate-400">Files shared by the UP Web Tech team and the revision history visible to your account.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-slate-200 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Refresh</button>
      </header>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}

      {loading ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading your shared files…</div> : (
        <>
          <section className="space-y-3">
            <div className="flex items-center justify-between"><h2 className="text-sm font-bold text-white">Shared deliverables</h2><span className="text-[11px] text-slate-500">{files.length} files</span></div>
            {files.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center"><FileText className="mx-auto h-7 w-7 text-slate-500" /><p className="mt-2 text-sm font-semibold text-slate-300">No deliverables shared yet</p><p className="mt-1 text-xs text-slate-500">Files marked client-visible by your project team will appear here.</p></div> :
              <div className="grid gap-3 md:grid-cols-2">{files.map((file) => (
                <article key={file.id} className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-300"><FileText className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-white">{file.file_name}</h3>
                    <p className="mt-1 truncate text-[11px] text-slate-400">{projectName(file.project_id)} · {sizeLabel(file.file_size)}</p>
                    <p className="mt-1 text-[10px] text-slate-500">Shared {dateLabel(file.created_at)}</p>
                    <a href={file.file_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"><Download className="h-3.5 w-3.5" />Open / download <ExternalLink className="h-3 w-3" /></a>
                  </div>
                </article>
              ))}</div>}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-bold text-white"><RotateCcw className="h-4 w-4 text-violet-300" />Revision history</h2><span className="text-[11px] text-slate-500">{revisions.length} requests</span></div>
            {revisions.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center"><p className="text-sm font-semibold text-slate-300">No revision history</p><p className="mt-1 text-xs text-slate-500">Revision updates for your projects will appear here.</p></div> :
              <div className="space-y-3">{revisions.filter((revision) => projectMap.has(revision.project_id)).map((revision) => (
                <article key={revision.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-cyan-300">{projectName(revision.project_id)}</p><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusTone[revision.status] || 'bg-slate-800 text-slate-300'}`}>{revision.status.replaceAll('_', ' ')}</span></div>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-300">{revision.description}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500"><span>Requested {dateLabel(revision.created_at)}</span>{revision.completed_at && <span>Completed {dateLabel(revision.completed_at)}</span>}</div>
                  {revision.attachment_url && <a href={revision.attachment_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-cyan-300 underline">View attachment <ExternalLink className="h-3 w-3" /></a>}
                </article>
              ))}</div>}
          </section>
        </>
      )}
    </main>
  );
}
