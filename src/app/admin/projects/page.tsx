'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CalendarDays, ExternalLink, FolderKanban, Loader2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type ClientRow = { id: string; company_name: string; contact_name: string; email: string };
type WorkerRow = { id: string; full_name: string; designation: string; status: string };
type ServiceRow = { id: string; name: string; base_price: number };
type ProjectRow = {
  id: string; project_code: string; client_id: string; service_id: string | null;
  assigned_worker_id: string | null; name: string; description: string | null;
  status: string; priority: string; deadline: string | null; final_price: number | null;
  estimated_budget: number | null; website_url: string | null; staging_url: string | null;
  created_at: string; updated_at: string;
};

const statuses = ['LEAD', 'PLANNING', 'REQUIREMENTS', 'DESIGN', 'DEVELOPMENT', 'TESTING', 'CLIENT_REVIEW', 'REVISION', 'APPROVED', 'DEPLOYED', 'COMPLETED', 'ON_HOLD', 'CANCELLED'];
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const fieldClass = 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-500';

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [workers, setWorkers] = useState<WorkerRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [assignedWorkerId, setAssignedWorkerId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [deadline, setDeadline] = useState('');
  const [finalPrice, setFinalPrice] = useState('0');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [stagingUrl, setStagingUrl] = useState('');

  const loadData = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase is not configured for this deployment.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const [projectResult, clientResult, workerResult, serviceResult] = await Promise.all([
      supabase.from('projects').select('id,project_code,client_id,service_id,assigned_worker_id,name,description,status,priority,deadline,final_price,estimated_budget,website_url,staging_url,created_at,updated_at').order('updated_at', { ascending: false }),
      supabase.from('clients').select('id,company_name,contact_name,email').order('company_name'),
      supabase.from('workers').select('id,full_name,designation,status').eq('status', 'ACTIVE').order('full_name'),
      supabase.from('services').select('id,name,base_price').eq('status', 'ACTIVE').order('name'),
    ]);
    const failed = [projectResult, clientResult, workerResult, serviceResult].find((result) => result.error);
    if (failed?.error) setError(failed.error.message);
    else {
      setProjects((projectResult.data || []) as ProjectRow[]);
      setClients((clientResult.data || []) as ClientRow[]);
      setWorkers((workerResult.data || []) as WorkerRow[]);
      setServices((serviceResult.data || []) as ServiceRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.company_name])), [clients]);
  const workerNames = useMemo(() => new Map(workers.map((worker) => [worker.id, worker.full_name])), [workers]);
  const filteredProjects = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesText = !term || [project.name, project.project_code, clientNames.get(project.client_id) || '', workerNames.get(project.assigned_worker_id || '') || ''].some((value) => value.toLowerCase().includes(term));
      return matchesText && (statusFilter === 'ALL' || project.status === statusFilter);
    });
  }, [projects, searchTerm, statusFilter, clientNames, workerNames]);

  const resetForm = () => {
    setName(''); setDescription(''); setClientId(''); setServiceId('');
    setAssignedWorkerId(''); setPriority('MEDIUM'); setDeadline('');
    setFinalPrice('0'); setWebsiteUrl(''); setStagingUrl('');
  };

  const handleCreateProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const price = Number(finalPrice);
    if (!supabase || !clientId || !name.trim() || !Number.isFinite(price) || price < 0) {
      setError('Project name, client and a valid non-negative price are required.');
      return;
    }
    setSaving(true); setError(''); setNotice('');
    const projectCode = `UWT-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const { error: insertError } = await supabase.from('projects').insert({
      project_code: projectCode,
      client_id: clientId,
      service_id: serviceId || null,
      assigned_worker_id: assignedWorkerId || null,
      name: name.trim(),
      description: description.trim() || null,
      status: 'PLANNING',
      priority,
      start_date: new Date().toISOString().slice(0, 10),
      deadline: deadline || null,
      estimated_budget: price,
      final_price: price,
      website_url: websiteUrl.trim() || null,
      staging_url: stagingUrl.trim() || null,
    });
    if (insertError) setError(insertError.message);
    else {
      setNotice('Project successfully created in the live database.');
      resetForm(); setIsAddOpen(false); await loadData();
    }
    setSaving(false);
  };

  const updateStatus = async (projectId: string, status: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setError(''); setNotice('');
    const { error: updateError } = await supabase.from('projects').update({ status }).eq('id', projectId);
    if (updateError) setError(updateError.message);
    else { setNotice('Project status updated.'); await loadData(); }
  };

  const deleteProject = async (projectId: string, projectName: string) => {
    if (!window.confirm(`Delete project "${projectName}"? This cannot be undone.`)) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setError(''); setNotice('');
    const { error: deleteError } = await supabase.from('projects').delete().eq('id', projectId);
    if (deleteError) setError(deleteError.message);
    else { setNotice('Project deleted.'); await loadData(); }
  };

  return (
    <main className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-cyan-300"><FolderKanban className="h-4 w-4" /><span className="text-[11px] font-bold uppercase tracking-[0.2em]">Operations</span></div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white">Projects Portfolio <span className="ml-2 rounded-full bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300">{projects.length} total</span></h1>
          <p className="mt-1 text-sm text-slate-400">Create, assign and manage real client projects.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void loadData()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-slate-200 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Refresh</button>
          <button onClick={() => setIsAddOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-cyan-500"><Plus className="h-4 w-4" />New Project</button>
        </div>
      </header>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{notice}</p>}

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search project, code, client or worker…" className={fieldClass + ' pl-9'} /></div>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={fieldClass + ' sm:w-56'}><option value="ALL">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        {loading ? <div className="p-12 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading projects…</div> : filteredProjects.length === 0 ? <div className="p-12 text-center"><FolderKanban className="mx-auto h-8 w-8 text-slate-500" /><h2 className="mt-3 text-sm font-bold text-white">No projects found</h2><p className="mt-1 text-xs text-slate-400">Create a project to start tracking real work.</p></div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-left text-xs text-slate-300">
            <thead className="border-b border-slate-800 bg-slate-950/70 text-[10px] uppercase text-slate-500"><tr>{['Project','Client','Worker','Status','Priority','Deadline','Agreed price',''].map((label) => <th key={label} className="p-3.5">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-800/70">{filteredProjects.map((project) => (
              <tr key={project.id} className="hover:bg-slate-800/30">
                <td className="p-3.5"><div className="font-semibold text-white">{project.name}</div><div className="mt-1 font-mono text-[10px] text-cyan-300">{project.project_code}</div>{project.staging_url && <a href={project.staging_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] text-cyan-300">Staging <ExternalLink className="h-3 w-3" /></a>}</td>
                <td className="p-3.5 text-slate-200">{clientNames.get(project.client_id) || 'Unknown client'}</td>
                <td className="p-3.5">{workerNames.get(project.assigned_worker_id || '') || <span className="italic text-slate-500">Unassigned</span>}</td>
                <td className="p-3.5"><select aria-label={`Status for ${project.name}`} value={project.status} onChange={(event) => void updateStatus(project.id, event.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[10px] text-cyan-300">{statuses.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></td>
                <td className="p-3.5">{project.priority}</td>
                <td className="p-3.5"><span className="inline-flex items-center gap-1.5 text-slate-400"><CalendarDays className="h-3.5 w-3.5" />{project.deadline || 'Not set'}</span></td>
                <td className="p-3.5 font-semibold text-white">₹{Number(project.final_price || 0).toLocaleString('en-IN')}</td>
                <td className="p-3.5 text-right"><button onClick={() => void deleteProject(project.id, project.name)} title="Delete project" className="rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-rose-400"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      {isAddOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-2xl">
        <h2 className="text-lg font-bold">Create New Project</h2><p className="mt-1 text-xs text-slate-400">The project will be saved to Supabase and appear in the client workspace.</p>
        <form onSubmit={handleCreateProject} className="mt-5 space-y-4">
          <label className="block text-xs font-semibold text-slate-300">Project name *<input required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} className={fieldClass + ' mt-2'} placeholder="Website redesign, mobile app…" /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">Client *<select required value={clientId} onChange={(event) => setClientId(event.target.value)} className={fieldClass + ' mt-2'}><option value="">Choose client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.company_name} — {client.contact_name}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-300">Service<select value={serviceId} onChange={(event) => { setServiceId(event.target.value); const selected = services.find((service) => service.id === event.target.value); if (selected) setFinalPrice(String(selected.base_price)); }} className={fieldClass + ' mt-2'}><option value="">Choose service (optional)</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name} — ₹{Number(service.base_price).toLocaleString('en-IN')}</option>)}</select></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">Assign worker<select value={assignedWorkerId} onChange={(event) => setAssignedWorkerId(event.target.value)} className={fieldClass + ' mt-2'}><option value="">Unassigned</option>{workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.full_name} — {worker.designation}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-300">Priority<select value={priority} onChange={(event) => setPriority(event.target.value)} className={fieldClass + ' mt-2'}>{priorities.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">Agreed price (INR)<input type="number" min="0" step="0.01" value={finalPrice} onChange={(event) => setFinalPrice(event.target.value)} className={fieldClass + ' mt-2'} /></label>
            <label className="block text-xs font-semibold text-slate-300">Deadline<input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} className={fieldClass + ' mt-2'} /></label>
          </div>
          <label className="block text-xs font-semibold text-slate-300">Description<textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className={fieldClass + ' mt-2'} placeholder="Scope, requirements and deliverables…" /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">Staging URL<input type="url" value={stagingUrl} onChange={(event) => setStagingUrl(event.target.value)} className={fieldClass + ' mt-2'} placeholder="https://…" /></label>
            <label className="block text-xs font-semibold text-slate-300">Live website URL<input type="url" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} className={fieldClass + ' mt-2'} placeholder="https://…" /></label>
          </div>
          {clients.length === 0 && <p className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-300">No client profiles are available yet. Add/register a client before creating a project.</p>}
          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4"><button type="button" onClick={() => setIsAddOpen(false)} className="rounded-xl px-4 py-2 text-xs text-slate-400 hover:bg-slate-800">Cancel</button><button type="submit" disabled={saving || clients.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50">{saving && <Loader2 className="h-4 w-4 animate-spin" />}{saving ? 'Saving…' : 'Create project'}</button></div>
        </form>
      </div></div>}
      <p className="text-[10px] text-slate-500">Project management uses your existing Supabase access policies. Payments and money transfers remain disabled.</p>
    </main>
  );
}
