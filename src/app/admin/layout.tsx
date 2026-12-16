'use client';

import React from 'react';
import { NavProvider } from '@/lib/nav/NavContext';
import { Sidebar } from '@/components/layouts/Sidebar';
import { Header } from '@/components/layouts/Header';
import { AuthGuard } from '@/components/auth/AuthGuard';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
    <NavProvider>
      <div className="min-h-screen bg-transparent text-slate-100">
        <div className="mx-auto flex min-h-screen w-full max-w-[1800px]">
          <Sidebar />
          <div className="flex min-h-screen min-w-0 flex-1 flex-col">
            <Header />
            <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-6 sm:px-6 sm:py-8 xl:px-10">
              {children}
            </main>
            <footer className="border-t border-slate-800/70 px-6 py-4 text-center text-[11px] text-slate-500">
              UP Web Tech <span className="px-1.5 text-slate-700">·</span> Business workspace
            </footer>
          </div>
        </div>
      </div>
    </NavProvider>
    </AuthGuard>
  );
}
