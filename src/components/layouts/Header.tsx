'use client';

import React, { useState } from 'react';
import { Bell, Search, Plus, FileSpreadsheet, Download, Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { useNav } from '@/lib/nav/NavContext';
import { ExcelImportModal } from '@/components/excel/ExcelImportModal';
import { exportFinancialReport } from '@/lib/excel/excelService';
import { store } from '@/lib/db/store';

interface HeaderProps {
  onNewProject?: () => void;
  onNewClient?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onNewProject }) => {
  const { role, user } = useAuth();
  const { toggleMobileSidebar } = useNav();
  const [isExcelOpen, setIsExcelOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const isAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN';

  const notifications = [
    { title: 'New task review', desc: 'A team member submitted work for QA review.', time: '10m ago' },
    { title: 'Payment update', desc: 'A payment record was added to the workspace.', time: '1h ago' },
    { title: 'Upcoming deadline', desc: 'A project milestone is approaching.', time: '3h ago' },
  ];

  return (
    <>
      <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0b1220]/90 px-4 backdrop-blur-xl sm:px-6 xl:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button onClick={toggleMobileSidebar} className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-slate-400 transition hover:border-slate-700 hover:text-white md:hidden" aria-label="Open navigation">
            <Menu className="h-4 w-4" />
          </button>
          <div className="relative hidden w-full max-w-[420px] sm:block">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              placeholder="Search clients, projects, tasks..."
              aria-label="Search workspace"
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2.5 pl-10 pr-4 text-xs text-slate-200 placeholder:text-slate-600 transition focus:border-sky-400/50 focus:outline-none focus:ring-2 focus:ring-sky-400/10"
            />
            <span className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-800 px-1.5 py-0.5 text-[9px] text-slate-600 lg:block">⌘ K</span>
          </div>
          <div className="min-w-0 sm:hidden">
            <p className="truncate text-xs font-semibold text-slate-100">UP Web Tech</p>
            <p className="text-[10px] text-slate-500">{user?.fullName || 'Workspace'}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-3 py-1.5 lg:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="text-[10px] font-medium text-emerald-200">Workspace preview</span>
          </div>

          {isAdmin && (
            <>
              <button onClick={() => setIsExcelOpen(true)} className="hidden items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-[11px] font-semibold text-slate-300 transition hover:border-emerald-400/30 hover:text-white sm:flex" title="Import Excel spreadsheet">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                Import
              </button>
              <button onClick={() => exportFinancialReport(store.invoices, store.expenses)} className="hidden items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-[11px] font-semibold text-slate-300 transition hover:border-sky-400/30 hover:text-white lg:flex" title="Export financial report">
                <Download className="h-3.5 w-3.5 text-sky-300" />
                Export
              </button>
              {onNewProject && (
                <button onClick={onNewProject} className="flex items-center gap-2 rounded-xl bg-sky-500 px-3.5 py-2.5 text-[11px] font-bold text-slate-950 shadow-lg shadow-sky-950/30 transition hover:bg-sky-400">
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">New project</span>
                </button>
              )}
            </>
          )}

          <div className="relative">
            <button onClick={() => setShowNotifications((value) => !value)} className="relative rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-slate-400 transition hover:border-slate-700 hover:text-white" aria-label="Notifications" aria-expanded={showNotifications}>
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-sky-400" />
            </button>
            {showNotifications && (
              <div className="absolute right-0 mt-3 w-[min(88vw,340px)] rounded-2xl border border-slate-700 bg-[#101827] p-4 shadow-2xl shadow-black/40">
                <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <p className="text-xs font-bold text-white">Notifications</p>
                    <p className="mt-0.5 text-[10px] text-slate-500">Sample activity preview</p>
                  </div>
                  <button onClick={() => setShowNotifications(false)} aria-label="Close notifications" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-white"><X className="h-4 w-4" /></button>
                </div>
                <div className="space-y-2">
                  {notifications.map((item) => (
                    <div key={item.title} className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-200">{item.title}</span>
                        <span className="shrink-0 text-[9px] text-slate-600">{item.time}</span>
                      </div>
                      <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
      <ExcelImportModal isOpen={isExcelOpen} onClose={() => setIsExcelOpen(false)} />
    </>
  );
};
