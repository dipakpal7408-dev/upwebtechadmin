'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Link2, Loader2, Plus, RefreshCw, Search, UserRoundPlus, Users } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type WorkerRow = {
  id: string;
  user_id: string | null;
  full_name: string;
  employee_code: string;
  designation: string;
  skills: string[] | null;
  email: string;
  phone: string;
  status: string;
  joining_date: string;
};

type AccountRow = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  auth_user_id: string | null;
};

const fieldClass = 'mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-400';

export default function WorkersPage() {
  const [workers, setWorkers] = useState<WorkerRow[]>([]);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [linkingId, setLinkingId] = useState('');
  const [selectedAccounts, setSelectedAccounts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fullName, setFullName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [skillsString, setSkillsString] = useState('React, Next.js, TypeScript');

  const loadWorkers = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase is not configured for this deployment.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const [{ data: workerData, error: workerError }, { data: accountData, error: accountError }] = await Promise.all([
      supabase.from('workers')
        .select('id,user_id,full_name,employee_code,designation,skills,email,phone,status,joining_date')
        .order('created_at', { ascending: false }),
      supabase.from('users')
        .select('id,email,full_name,role,status,auth_user_id')
        .eq('status', 'ACTIVE')
        .eq('role', 'CLIENT')
        .not('auth_user_id', 'is', null)
        .order('created_at', { ascending: false }),
    ]);
    if (workerError) setError(workerError.message);
    else setWorkers((workerData || []) as WorkerRow[]);
    if (accountError) setError(accountError.message);
    else setAccounts((accountData || []) as AccountRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadWorkers();
  }, [loadWorkers]);

  const filteredWorkers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return workers;
    return workers.filter((worker) =>
      [worker.full_name, worker.designation, worker.employee_code, worker.email, ...(worker.skills || [])]
        .some((value) => value?.toLowerCase().includes(term))
    );
  }, [workers, searchTerm]);

  const resetForm = () => {
    setFullName('');
    setEmployeeCode('');
    setDesignation('');
    setEmail('');
    setPhone('');
    setSkillsString('React, Next.js, TypeScript');
  };

  const handleCreateWorker = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    const { error: insertError } = await supabase.from('workers').insert({
      full_name: fullName.trim(),
      employee_code: employeeCode.trim().toUpperCase(),
      designation: designation.trim() || 'Specialist',
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      skills: skillsString.split(',').map((skill) => skill.trim()).filter(Boolean),
      status: 'ACTIVE',
    });
    if (insertError) {
      setError(insertError.message);
    } else {
      setNotice('Worker profile saved to the live database. Link a registered login when the worker account is ready.');
      resetForm();
      setIsAddOpen(false);
      await loadWorkers();
    }
    setSaving(false);
  };

  const linkWorkerAccount = async (workerId: string) => {
    const supabase = getSupabaseBrowserClient();
    const userId = selectedAccounts[workerId];
    if (!supabase || !userId) return;
    setLinkingId(workerId);
    setError('');
    setNotice('');
    const { error: linkError } = await supabase.rpc('assign_worker_login', {
      p_worker_id: workerId,
      p_user_id: userId,
    });
    if (linkError) {
      setError(linkError.message);
    } else {
      setNotice('Worker login linked. That account now opens the Worker workspace after signing in.');
      setSelectedAccounts((current) => ({ ...current, [workerId]: '' }));
      await loadWorkers();
    }
    setLinkingId('');
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-cyan-300"><Users className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wider">Live team directory</span></div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white">Workers & specialists</h1>
          <p className="mt-1 text-xs text-slate-400">Create real worker records and connect verified login accounts. No demo records are saved here.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void loadWorkers()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"><RefreshCw className="h-4 w-4" /> Refresh</button>
          <button type="button" onClick={() => { setIsAddOpen((open) => !open); setError(''); }} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-cyan-300"><Plus className="h-4 w-4" /> Add worker</button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{notice}</p>}

      {isAddOpen && (
        <section className="rounded-2xl border border-cyan-500/20 bg-slate-900 p-5 sm:p-6">
          <h2 className="text-base font-bold text-white">Create worker profile</h2>
          <p className="mt-1 text-xs text-slate-400">Use the worker’s real contact details. This creates a roster record, not a password or login.</p>
          <form onSubmit={handleCreateWorker} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-300">Full name *
              <input required maxLength={255} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Worker full name" className={fieldClass} />
            </label>
            <label className="text-xs font-semibold text-slate-300">Employee code *
              <input required maxLength={40} value={employeeCode} onChange={(event) => setEmployeeCode(event.target.value)} placeholder="UWT-EMP-001" className={fieldClass} />
            </label>
            <label className="text-xs font-semibold text-slate-300">Designation
              <input value={designation} onChange={(event) => setDesignation(event.target.value)} placeholder="Frontend developer / Designer" className={fieldClass} />
            </label>
            <label className="text-xs font-semibold text-slate-300">Work email *
              <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="worker@example.com" className={fieldClass} />
            </label>
            <label className="text-xs font-semibold text-slate-300">Phone *
              <input required type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91…" className={fieldClass} />
            </label>
            <label className="text-xs font-semibold text-slate-300">Skills (comma-separated)
              <input value={skillsString} onChange={(event) => setSkillsString(event.target.value)} placeholder="React, Figma, Video editing" className={fieldClass} />
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" onClick={() => { setIsAddOpen(false); resetForm(); }} className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300">Cancel</button>
              <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 disabled:opacity-60">{saving && <Loader2 className="h-4 w-4 animate-spin" />}{saving ? 'Saving…' : 'Save worker profile'}</button>
            </div>
          </form>
        </section>
      )}

      <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <Search className="h-4 w-4 text-slate-500" />
        <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search name, employee code, email or skill…" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
        <span className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300">{workers.length} total</span>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading live workers…</div>
      ) : filteredWorkers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-10 text-center">
          <UserRoundPlus className="mx-auto h-8 w-8 text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-slate-300">{workers.length === 0 ? 'No worker profiles yet' : 'No matching workers'}</p>
          <p className="mt-1 text-xs text-slate-500">{workers.length === 0 ? 'Add your first real team member to start building the delivery team.' : 'Try another search term.'}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredWorkers.map((worker) => (
            <article key={worker.id} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-700 text-base font-black text-white">{worker.full_name.charAt(0).toUpperCase()}</div>
                  <div className="min-w-0"><h2 className="truncate text-sm font-bold text-white">{worker.full_name}</h2><p className="mt-0.5 text-[11px] text-cyan-300">{worker.designation}</p><p className="text-[10px] font-mono text-slate-500">{worker.employee_code}</p></div>
                </div>
                <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${worker.status === 'ACTIVE' ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 text-slate-400'}`}>{worker.status}</span>
              </div>
              <div className="space-y-1 text-xs text-slate-400"><p className="break-all">{worker.email}</p><p>{worker.phone}</p></div>
              <div className="flex flex-wrap gap-1.5">{(worker.skills || []).map((skill) => <span key={skill} className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-slate-300">{skill}</span>)}</div>
              <div className="border-t border-slate-800 pt-3">
                {worker.user_id ? (
                  <p className="flex items-center gap-2 text-xs font-semibold text-emerald-300"><CheckCircle2 className="h-4 w-4" /> Login account linked</p>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-400">Link a registered worker account
                      <select value={selectedAccounts[worker.id] || ''} onChange={(event) => setSelectedAccounts((current) => ({ ...current, [worker.id]: event.target.value }))} className={fieldClass}>
                        <option value="">Select a client signup reserved for this worker</option>
                        {accounts.map((account) => <option key={account.id} value={account.id}>{account.full_name} · {account.email}</option>)}
                      </select>
                    </label>
                    <button type="button" disabled={!selectedAccounts[worker.id] || linkingId === worker.id} onClick={() => void linkWorkerAccount(worker.id)} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-40">
                      {linkingId === worker.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}{linkingId === worker.id ? 'Linking account…' : 'Link worker login'}
                    </button>
                    <p className="text-[10px] leading-5 text-amber-300/80">Only select an account created specifically for this worker. Linking changes its role from Client to Worker.</p>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
