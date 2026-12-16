'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageCircle, RefreshCw, Send } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type Project = { id: string; name: string; project_code: string };
type Message = { id: string; sender_id: string; message: string; created_at: string };

export default function ProjectMessagesPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [profileId, setProfileId] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadProjects = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase configure nahi hai.'); setLoading(false); return; }
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError('Messages dekhne ke liye sign in karein.'); setLoading(false); return; }
    const [profile, projectRows] = await Promise.all([
      supabase.from('users').select('id').eq('auth_user_id', auth.user.id).maybeSingle(),
      supabase.from('projects').select('id, name, project_code').order('updated_at', { ascending: false }),
    ]);
    if (profile.error || projectRows.error) setError(profile.error?.message || projectRows.error?.message || 'Projects load nahi ho sake.');
    else {
      setProfileId(profile.data?.id || '');
      setProjects((projectRows.data || []) as Project[]);
      setSelected((current) => current || projectRows.data?.[0]?.id || '');
      setError('');
    }
    setLoading(false);
  }, []);

  const loadMessages = useCallback(async () => {
    if (!selected) { setMessages([]); return; }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data, error: queryError } = await supabase.from('messages')
      .select('id, sender_id, message, created_at')
      .eq('project_id', selected).order('created_at', { ascending: true }).limit(200);
    if (queryError) setError(queryError.message);
    else { setMessages((data || []) as Message[]); setError(''); }
  }, [selected]);

  useEffect(() => { void loadProjects(); }, [loadProjects]);
  useEffect(() => { void loadMessages(); }, [loadMessages]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !selected || !profileId || sending) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSending(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('messages').insert({
      project_id: selected, sender_id: profileId, receiver_id: null, message,
    });
    if (insertError) setError(insertError.message);
    else { setDraft(''); setNotice('Message project conversation mein bhej diya gaya.'); await loadMessages(); }
    setSending(false);
  };

  const activeProject = projects.find((project) => project.id === selected);
  return (
    <main className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><div className="flex items-center gap-2 text-cyan-300"><MessageCircle className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Project communication</span></div><h1 className="mt-2 text-2xl font-black text-white">Messages</h1><p className="mt-1 text-sm text-slate-400">Client, delivery team aur admin ke beech project-wise conversation.</p></div>
        <button type="button" onClick={() => { void loadProjects(); void loadMessages(); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200"><RefreshCw className="h-4 w-4" /> Refresh</button>
      </header>
      {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{notice}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="border-b border-slate-800 p-4">
          <label htmlFor="message-project" className="mb-2 block text-xs font-semibold text-slate-300">Choose project</label>
          <select id="message-project" value={selected} onChange={(event) => setSelected(event.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500">
            <option value="">Select a project</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.project_code} · {project.name}</option>)}
          </select>
        </div>
        <div className="min-h-[320px] space-y-3 p-4">
          {loading ? <p className="text-sm text-slate-500">Loading conversations…</p>
          : !selected ? <p className="py-12 text-center text-sm text-slate-500">Abhi aapke account ke liye koi project available nahi hai.</p>
          : messages.length === 0 ? <p className="py-12 text-center text-sm text-slate-500">Is project mein abhi koi message nahi. Conversation yahan shuru karein.</p>
          : messages.map((item) => <div key={item.id} className={`flex ${item.sender_id === profileId ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 ${item.sender_id === profileId ? 'bg-cyan-500/15 text-cyan-50' : 'bg-slate-950 text-slate-200'}`}><p className="whitespace-pre-wrap break-words text-sm">{item.message}</p><p className="mt-2 text-right text-[10px] text-slate-500">{item.sender_id === profileId ? 'You' : 'Project team'} · {new Date(item.created_at).toLocaleString()}</p></div></div>)}
        </div>
        <form onSubmit={send} className="flex flex-col gap-2 border-t border-slate-800 p-4 sm:flex-row">
          <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={5000} rows={2} placeholder={activeProject ? `Write a message about ${activeProject.name}…` : 'Select a project first…'} disabled={!selected || sending} className="min-h-12 flex-1 resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-50" />
          <button type="submit" disabled={!selected || !draft.trim() || sending || !profileId} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 hover:bg-cyan-300 disabled:opacity-50"><Send className="h-4 w-4" />{sending ? 'Sending…' : 'Send'}</button>
        </form>
      </section>
      <p className="text-[11px] text-slate-500">Messages are scoped to project participants by database policies. Attachments and real-time push notifications are not enabled yet.</p>
    </main>
  );
}
