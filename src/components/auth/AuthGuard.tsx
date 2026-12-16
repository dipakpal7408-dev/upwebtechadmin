'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { UserRole } from '@/types';

export function AuthGuard({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: UserRole[] }) {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const allowed = !!user && user.status === 'ACTIVE' && allowedRoles.includes(user.role);

  useEffect(() => {
    if (isReady && !allowed) router.replace('/auth');
  }, [allowed, isReady, router]);

  if (!isReady || !allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080d18] px-6 text-center">
        <div className="max-w-sm">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-sky-400/20 border-t-sky-400" />
          <p className="text-sm font-semibold text-slate-200">Checking workspace access</p>
          <p className="mt-1 text-xs text-slate-500">Please wait while your session is verified.</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
