'use client';

import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { Download, FileText, Loader2, Paperclip, Upload } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type StoredFile = { name: string; created_at?: string | null; metadata?: { size?: number; mimetype?: string } | null };

const allowedTypes = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'text/plain',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

function safeName(name: string) {
  return name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-120) || 'file';
}

export default function ProjectFilesPanel({ projectId }: { projectId: string }) {
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('File storage ke liye Supabase configure karein.'); setLoading(false); return; }
    setLoading(true);
    const root = await supabase.storage.from('project-files').list(projectId, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
    if (root.error) { setError(root.error.message); setLoading(false); return; }
    const folders = (root.data || []).filter((item) => !item.id);
    const results = await Promise.all(folders.map(async (folder) => {
      const response = await supabase.storage.from('project-files').list(`${projectId}/${folder.name}`, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
      return (response.data || []).filter((item) => item.id).map((item) => ({ ...item, name: `${folder.name}/${item.name}` }));
    }));
    setFiles(results.flat().sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')));
    setError('');
    setLoading(false);
  }, [projectId]);

  useEffect(() => { void load(); }, [load]);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!allowedTypes.has(file.type)) { setError('Is file type ki permission nahi hai. PDF, images, text, ZIP ya Office file upload karein.'); return; }
    if (file.size > 25 * 1024 * 1024) { setError('File size 25 MB se kam honi chahiye.'); return; }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setUploading(true); setError(''); setNotice('');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError('Upload ke liye dobara sign in karein.'); setUploading(false); return; }
    const path = `${projectId}/${auth.user.id}/${Date.now()}-${safeName(file.name)}`;
    const result = await supabase.storage.from('project-files').upload(path, file, { contentType: file.type, upsert: false });
    if (result.error) setError(result.error.message);
    else { setNotice('File securely upload ho gayi.'); await load(); }
    setUploading(false);
  };

  const download = async (name: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const result = await supabase.storage.from('project-files').createSignedUrl(`${projectId}/${name}`, 60);
    if (result.error) setError(result.error.message);
    else if (result.data?.signedUrl) window.open(result.data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="mt-5 border-t border-slate-800 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="flex items-center gap-2 text-xs font-bold text-slate-200"><Paperclip className="h-3.5 w-3.5 text-cyan-300" />Project files</h3><p className="mt-1 text-[10px] text-slate-500">Private files · maximum 25 MB each</p></div>
        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-500/30 px-3 py-2 text-xs font-bold text-cyan-300 ${uploading ? 'pointer-events-none opacity-50' : 'hover:bg-cyan-500/10'}`}><Upload className="h-3.5 w-3.5" />{uploading ? 'Uploading…' : 'Upload file'}<input type="file" className="sr-only" disabled={uploading} onChange={(event) => void upload(event)} /></label>
      </div>
      {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
      {notice && <p role="status" className="mt-3 text-xs text-emerald-300">{notice}</p>}
      {loading ? <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" />Loading files…</p>
      : files.length === 0 ? <p className="mt-3 text-xs text-slate-500">Abhi is project mein koi file nahi hai.</p>
      : <ul className="mt-3 space-y-2">{files.map((file) => <li key={file.name} className="flex items-center justify-between gap-3 rounded-lg bg-slate-950 px-3 py-2"><span className="flex min-w-0 items-center gap-2 text-xs text-slate-300"><FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" /><span className="truncate">{file.name.split('/').slice(1).join('/')}</span></span><button type="button" onClick={() => void download(file.name)} className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline"><Download className="h-3.5 w-3.5" />Download</button></li>)}</ul>}
      <p className="mt-2 text-[10px] text-slate-600">Access is checked by private storage policies. Download links expire after 60 seconds.</p>
    </section>
  );
}
