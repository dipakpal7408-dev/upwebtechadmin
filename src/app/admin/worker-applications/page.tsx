'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BriefcaseBusiness, ExternalLink, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type Application = { id: string; full_name: string; email: string; phone: string; skills: string; experience: string; portfolio_url: string | null; message: string | null; status: string; created_at: string };
const statuses = ['PENDING','REVIEWING','APPROVED','REJECTED'];

export default function WorkerApplicationsAdminPage() {
  const { user, role, isReady } = useAuth();
  const [items,setItems] = useState<Application[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState('');
  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) { setLoading(false); return; }
    setLoading(true); setError('');
    const {data,error:loadError}=await supabase.from('worker_applications').select('*').order('created_at',{ascending:false}).limit(100);
    if(loadError) setError('Applications could not be loaded. Confirm your admin role and database access.');
    else setItems((data || []) as Application[]);
    setLoading(false);
  },[user]);
  useEffect(()=>{ if(isReady && user) void load(); else if(isReady) setLoading(false); },[isReady,user,load]);
  const changeStatus=async(id:string,status:string)=>{
    const supabase=getSupabaseBrowserClient(); if(!supabase) return;
    setSaving(id); setError('');
    const {error:updateError}=await supabase.from('worker_applications').update({status,reviewed_at:new Date().toISOString(),reviewed_by:user?.id}).eq('id',id);
    if(updateError) setError('Could not update application status. Check administrator permissions.');
    else setItems(current=>current.map(item=>item.id===id?{...item,status}:item));
    setSaving('');
  };
  if(isReady && !['SUPER_ADMIN','ADMIN'].includes(role)) return <main className="p-8 text-sm text-rose-300">Administrator access required.</main>;
  return <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
    <Link href="/admin/dashboard" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4"/> Admin dashboard</Link>
    <header className="flex flex-wrap items-end justify-between gap-3"><div><span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300"><BriefcaseBusiness className="h-4 w-4"/> Team recruitment</span><h1 className="mt-2 text-3xl font-black text-white">Worker Applications</h1><p className="mt-1 text-sm text-slate-400">Review applicants before creating or assigning any worker account.</p></div><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-200"><RefreshCw className="h-4 w-4"/> Refresh</button></header>
    {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
    {loading ? <p className="p-8 text-center text-sm text-slate-400">Loading applications…</p> : items.length===0 ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">No worker applications received yet.</div> : <div className="space-y-4">{items.map(item=><article key={item.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold text-white">{item.full_name}</h2><p className="mt-1 text-xs text-slate-400">{item.email} · {item.phone}</p><p className="mt-1 text-[11px] text-slate-500">Applied {new Date(item.created_at).toLocaleString()}</p></div><select disabled={saving===item.id} value={item.status} onChange={e=>void changeStatus(item.id,e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white">{statuses.map(status=><option key={status}>{status}</option>)}</select></div>
      <p className="mt-4 text-xs font-bold text-emerald-300">Skills</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">{item.skills}</p><p className="mt-3 text-xs text-slate-400">Experience: {item.experience}</p>{item.message && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{item.message}</p>}{item.portfolio_url && <a href={item.portfolio_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-cyan-300">Open portfolio <ExternalLink className="h-3 w-3"/></a>}
    </article>)}</div>}
  </main>;
}
