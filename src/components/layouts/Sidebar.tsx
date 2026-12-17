'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  LayoutDashboard, Users, FolderKanban, CheckSquare, Receipt, ClipboardList,
  TrendingDown, BarChart3, ScrollText, Settings, UserCheck,
  LogOut, Layers, Bell, ExternalLink, X, ShieldCheck, Sparkles,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { useNav } from '@/lib/nav/NavContext';
import { Logo } from '@/components/branding/Logo';

export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const { role, user, isDemoMode, loginAs, logout } = useAuth();
  const { isMobileSidebarOpen, closeMobileSidebar } = useNav();
  const [unreadCount, setUnreadCount] = useState(0);
  const loadUnreadCount = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setUnreadCount(0); return; }
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setUnreadCount(0); return; }
    const { data: profile } = await supabase.from('users').select('id').eq('auth_user_id', auth.user.id).maybeSingle();
    if (!profile?.id) { setUnreadCount(0); return; }
    const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', profile.id).eq('is_read', false);
    if (!error) setUnreadCount(count || 0);
  }, []);

  useEffect(() => {
    void loadUnreadCount();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange(() => { window.setTimeout(() => { void loadUnreadCount(); }, 0); });
    return () => listener.subscription.unsubscribe();
  }, [loadUnreadCount, pathname]);

  const adminNav = [
    { name: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Clients', href: '/admin/clients', icon: Users },
    { name: 'Team members', href: '/admin/workers', icon: UserCheck },
    { name: 'Projects', href: '/admin/projects', icon: FolderKanban },
    { name: 'Live project control', href: '/admin/live-projects', icon: FolderKanban },
    { name: 'Service requests', href: '/admin/service-requests', icon: ClipboardList },
    { name: 'Tasks & delivery', href: '/admin/tasks', icon: CheckSquare },
    { name: 'Project messages', href: '/admin/messages', icon: Bell },
    { name: 'Notifications', href: '/admin/notifications', icon: Bell },
    { name: 'Notice board', href: '/worker/notices', icon: Bell },
    { name: 'Staging previews', href: '/staging/apollo-retail', icon: ExternalLink },
    { name: 'Service catalogue', href: '/admin/services', icon: Layers },
    { name: 'Invoices', href: '/admin/invoices', icon: Receipt },
    { name: 'Expenses', href: '/admin/expenses', icon: TrendingDown },
    { name: 'Reports', href: '/admin/reports', icon: BarChart3 },
    { name: 'Activity log', href: '/admin/activity', icon: ScrollText },
    { name: 'Settings', href: '/admin/settings', icon: Settings },
  ];

  const workerNav = [
    { name: 'My overview', href: '/worker/dashboard', icon: LayoutDashboard },
    { name: 'My projects', href: '/worker/projects', icon: FolderKanban },
    { name: 'Assigned projects', href: '/worker/live-projects', icon: FolderKanban },
    { name: 'Tasks & sprints', href: '/worker/tasks', icon: CheckSquare },
    { name: 'Project messages', href: '/worker/messages', icon: Bell },
    { name: 'Notifications', href: '/worker/notifications', icon: Bell },
    { name: 'Notice board', href: '/worker/notices', icon: Bell },
    { name: 'Staging previews', href: '/staging/apollo-retail', icon: ExternalLink },
  ];

  const clientNav = [
    { name: 'My workspace', href: '/client/dashboard', icon: LayoutDashboard },
    { name: 'Projects', href: '/client/projects', icon: FolderKanban },
    { name: 'Deliverables & revisions', href: '/client/deliverables', icon: CheckSquare },
    { name: 'Project progress', href: '/client/live-projects', icon: FolderKanban },
    { name: 'Project messages', href: '/client/messages', icon: Bell },
    { name: 'Notifications', href: '/client/notifications', icon: Bell },
    { name: 'Request a service', href: '/client/requests', icon: ClipboardList },
    { name: 'Invoices & receipts', href: '/client/invoices', icon: Receipt },
    { name: 'Updates & notices', href: '/client/notices', icon: Bell },
    { name: 'Live preview', href: '/staging/apollo-retail', icon: ExternalLink },
  ];

  const navItems = role === 'CLIENT' ? clientNav : role === 'WORKER' ? workerNav : adminNav;
  const workspaceName = role === 'CLIENT' ? 'Client workspace' : role === 'WORKER' ? 'Delivery workspace' : 'Management workspace';

  const content = (
    <div className="flex h-full flex-col border-r border-slate-800/80 bg-[#0b1220]">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
        <Link href="/" className="min-w-0" onClick={closeMobileSidebar}>
          <Logo size="sm" />
        </Link>
        <button onClick={closeMobileSidebar} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white md:hidden" aria-label="Close navigation">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pb-4 pt-5">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Workspace</span>
          {isDemoMode && <span className="rounded-full border border-slate-700/80 bg-slate-900 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">Preview</span>}
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-sky-400/15 bg-sky-400/[0.06] p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300">
            {role === 'CLIENT' ? <Users className="h-4 w-4" /> : role === 'WORKER' ? <Layers className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-100">{workspaceName}</p>
            <p className="mt-0.5 text-[10px] text-slate-500">UP Web Tech operations</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
          {role === 'CLIENT' ? 'Your account' : role === 'WORKER' ? 'Your delivery' : 'Manage business'}
        </p>
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMobileSidebar}
              aria-current={active ? 'page' : undefined}
              className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[12px] font-medium transition-all duration-150 ${active
                ? 'border-sky-400/20 bg-sky-400/10 text-sky-200 shadow-[inset_2px_0_0_0_#38bdf8]'
                : 'border-transparent text-slate-400 hover:border-slate-700/70 hover:bg-slate-800/60 hover:text-slate-100'}`}
            >
              <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-sky-300' : 'text-slate-500 group-hover:text-slate-300'}`} />
              <span className="flex-1">{item.name}</span>
              {item.href.endsWith('/notifications') && unreadCount > 0 && <span aria-label={unreadCount + ' unread notifications'} className="min-w-5 rounded-full bg-cyan-400 px-1.5 py-0.5 text-center text-[9px] font-black text-slate-950">{unreadCount > 99 ? '99+' : unreadCount}</span>}
              {active && <span className="h-1.5 w-1.5 rounded-full bg-sky-300" />}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 p-4">
        {isDemoMode && <div className="mb-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold text-amber-200">
            <Sparkles className="h-3.5 w-3.5" /> Demo role switcher
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-500">Preview each portal. This is not production authentication.</p>
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-950/70 p-1">
            {([
              { label: 'Admin', value: 'SUPER_ADMIN', active: role === 'SUPER_ADMIN' || role === 'ADMIN' },
              { label: 'Worker', value: 'WORKER', active: role === 'WORKER' },
              { label: 'Client', value: 'CLIENT', active: role === 'CLIENT' },
            ] as const).map((item) => (
              <button key={item.value} onClick={() => loginAs(item.value)} className={`rounded-md px-1 py-1.5 text-[10px] font-semibold transition ${item.active ? 'bg-sky-400 text-slate-950' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
                {item.label}
              </button>
            ))}
          </div>
        </div>}

        <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 text-sm font-bold text-slate-950">
            {user?.fullName?.charAt(0) || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-100">{user?.fullName || 'Workspace user'}</p>
            <p className="truncate text-[10px] text-slate-500">{user?.email || 'user@upwebtech.com'}</p>
          </div>
          <button onClick={logout} title="Log out of preview" aria-label="Log out" className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-800 hover:text-rose-300">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 z-30 hidden h-screen w-[264px] shrink-0 md:flex">
        {content}
      </aside>
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm md:hidden" onClick={closeMobileSidebar}>
          <div className="h-full w-[min(86vw,300px)] shadow-2xl" onClick={(event) => event.stopPropagation()}>
            {content}
          </div>
        </div>
      )}
    </>
  );
};
