'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type Notification = { id: string; title: string; message: string; type: string; related_project_id: string | null; is_read: boolean; created_at: string };

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError('Supabase configure nahi hai.'); setLoading(false); return; }
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError('Notifications dekhne ke liye sign in karein.'); setLoading(false); return; }
    const { data: profile, error: profileError } = await supabase.from('users').select('id').eq('auth_user_id', auth.user.id).maybeSingle();
    if (profileError || !profile?.id) { setError(profileError?.message || 'User profile nahi mila.'); setLoading(false); return; }
    const { data, error: queryError } = await supabase.from('notifications').select('id,title,message,type,related_project_id,is_read,created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(100);
    if (queryError) setError(queryError.message);
    else { setItems((data || []) as Notification[]); setError(''); }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const markRead = async (id: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || busy) return;
    setBusy(id); setError('');
    const { error: updateError } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    if (updateError) setError(updateError.message);
    else setItems(current => current.map(item => item.id === id ? { ...item, is_read: true } : item));
    setBusy('');
  };

  const markAllRead = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || busy) return;
    setBusy('all'); setError('');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError('Please sign in again.'); setBusy(''); return; }
    const { data: profile } = await supabase.from('users').select('id').eq('auth_user_id', auth.user.id).maybeSingle();
    if (!profile?.id) { setError('User profile nahi mila.'); setBusy(''); return; }
    const { error: updateError } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', profile.id).eq('is_read', false);
    if (updateError) setError(updateError.message);
    else setItems(current => current.map(item => ({ ...item, is_read: true })));
    setBusy('');
  };

  const unread = items.filter(item => !item.is_read).length;
  const visible = filter === 'UNREAD' ? items.filter(item => !item.is_read) : items;
  return <main className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><div className="flex items-center gap-2 text-cyan-300"><Bell className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Workspace updates</span></div><h1 className="mt-2 text-2xl font-black text-white">Notifications</h1><p className="mt-1 text-sm text-slate-400">{unread} unread · Latest 100 account notifications</p></div>
      <div className="flex gap-2"><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200"><RefreshCw className="h-4 w-4" /> Refresh</button><button type="button" disabled={!unread || !!busy} onClick={() => void markAllRead()} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"><CheckCheck className="h-4 w-4" /> Mark all read</button></div>
    </header>
    <div className="flex gap-2"><button onClick={() => setFilter('ALL')} className={`rounded-lg px-3 py-2 text-xs font-semibold ${filter === 'ALL' ? 'bg-slate-700 text-white' : 'border border-slate-800 text-slate-400'}`}>All ({items.length})</button><button onClick={() => setFilter('UNREAD')} className={`rounded-lg px-3 py-2 text-xs font-semibold ${filter === 'UNREAD' ? 'bg-slate-700 text-white' : 'border border-slate-800 text-slate-400'}`}>Unread ({unread})</button></div>
    {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      {loading ? <p className="p-8 text-center text-sm text-slate-400">Loading notifications…</p> : visible.length === 0 ? <div className="p-12 text-center"><Bell className="mx-auto h-8 w-8 text-slate-600" /><p className="mt-3 text-sm text-slate-300">You are all caught up.</p><p className="mt-1 text-xs text-slate-500">New project updates will appear here.</p></div> : visible.map(item => <article key={item.id} className={`flex flex-col gap-3 border-b border-slate-800 p-4 sm:flex-row sm:items-start sm:justify-between ${item.is_read ? '' : 'bg-cyan-400/[0.035]'}`}><div className="flex min-w-0 gap-3"><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${item.is_read ? 'bg-slate-700' : 'bg-cyan-400'}`} /><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-bold text-white">{item.title}</h2><span className="rounded-md border border-slate-700 px-2 py-0.5 text-[9px] font-semibold uppercase text-slate-400">{item.type}</span></div><p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-300">{item.message}</p><p className="mt-2 text-[10px] text-slate-500">{new Date(item.created_at).toLocaleString()}</p></div></div>{!item.is_read && <button type="button" disabled={!!busy} onClick={() => void markRead(item.id)} className="self-start whitespace-nowrap rounded-lg border border-cyan-400/20 px-3 py-2 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-400/10 disabled:opacity-50">{busy === item.id ? 'Saving…' : 'Mark read'}</button>}</article>)}
    </section>
    <p className="text-[11px] text-slate-500">Notifications are private to your signed-in account. Email, SMS and push alerts are not enabled.</p>
  </main>;
}
