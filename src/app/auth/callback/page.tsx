'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const workspaceByRole: Record<string, string> = {
  SUPER_ADMIN: '/admin/dashboard',
  ADMIN: '/admin/dashboard',
  WORKER: '/worker/dashboard',
  CLIENT: '/client/dashboard',
};

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFailed(true);
      return;
    }
    let cancelled = false;
    const finish = async () => {
      const code = searchParams.get('code');
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
      }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');
      const { data: profile } = await supabase
        .from('users')
        .select('role, status')
        .eq('auth_user_id', session.user.id)
        .maybeSingle();
      const destination = profile?.status === 'ACTIVE' ? workspaceByRole[profile.role] : undefined;
      if (!cancelled) router.replace(destination ?? '/auth');
    };
    finish().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [router, searchParams]);

  if (failed) {
    return (
      <div className="max-w-sm text-center">
        <p className="text-sm font-semibold text-slate-200">This confirmation link is invalid or has expired.</p>
        <Link href="/auth" className="mt-4 inline-block rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300">Back to sign in</Link>
      </div>
    );
  }

  return (
    <div className="max-w-sm text-center" role="status">
      <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-sky-400/20 border-t-sky-400" />
      <p className="text-sm font-semibold text-slate-200">Confirming your account</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080d18] px-6">
      <Suspense fallback={null}>
        <CallbackHandler />
      </Suspense>
    </main>
  );
}
