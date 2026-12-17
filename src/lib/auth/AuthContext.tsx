'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/types';
import { store } from '@/lib/db/store';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface AuthContextType {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  isReady: boolean;
  isDemoMode: boolean;
  loginAs: (role: UserRole, userEmail?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const SESSION_KEY = 'up_web_tech_role';
const VALID_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'WORKER', 'CLIENT'];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      const savedRole = sessionStorage.getItem(SESSION_KEY) as UserRole | null;
      if (savedRole && VALID_ROLES.includes(savedRole)) {
        const savedUser = store.users.find((candidate) => candidate.role === savedRole && candidate.status === 'ACTIVE');
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (savedUser) setUser(savedUser);
        else sessionStorage.removeItem(SESSION_KEY);
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsReady(true);
      return;
    }

    let active = true;
    let profileRequest = 0;

    const loadProfile = async (authUserId: string) => {
      const requestId = ++profileRequest;
      try {
        // Fetch only the fields needed by the UI; never trust role data from auth metadata.
        const { data, error } = await supabase
          .from('users')
          .select('id, email, full_name, phone, avatar_url, role, status, created_at, updated_at, last_login_at')
          .eq('auth_user_id', authUserId)
          .maybeSingle();

        if (!active || requestId !== profileRequest) return;
        if (error || !data || data.status !== 'ACTIVE' || !VALID_ROLES.includes(data.role as UserRole)) {
          // Fail closed if the profile cannot be verified or is inactive.
          setUser(null);
          return;
        }

        setUser({
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          phone: data.phone || undefined,
          avatarUrl: data.avatar_url || undefined,
          role: data.role as UserRole,
          status: data.status,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
          lastLoginAt: data.last_login_at || undefined,
        });
      } catch {
        if (active && requestId === profileRequest) setUser(null);
      }
    };

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.id) {
        // Defer Supabase queries until after the auth callback has completed.
        window.setTimeout(() => { if (active) void loadProfile(session.user.id); }, 0);
      } else {
        profileRequest += 1;
        setUser(null);
      }
    });

    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data.session?.user.id) {
          profileRequest += 1;
          setUser(null);
          return;
        }
        return loadProfile(data.session.user.id);
      })
      .catch(() => {
        if (active) {
          profileRequest += 1;
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setIsReady(true);
      });

    return () => {
      active = false;
      profileRequest += 1;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loginAs = (targetRole: UserRole, userEmail?: string) => {
    // With Supabase configured, identities come only from a verified Supabase session.
    if (getSupabaseBrowserClient()) {
      window.location.assign('/auth');
      return;
    }
    const matchedUser = store.users.find((candidate) =>
      candidate.status === 'ACTIVE' &&
      (userEmail ? candidate.email.toLowerCase() === userEmail.toLowerCase() : candidate.role === targetRole)
    );

    // Demo access must map to a seeded account; never manufacture an identity.
    if (!matchedUser || matchedUser.role !== targetRole) return;
    sessionStorage.setItem(SESSION_KEY, targetRole);
    setUser(matchedUser);
  };

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setUser(null);
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      void supabase.auth.signOut().finally(() => window.location.assign('/auth'));
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      role: user?.role || 'CLIENT',
      isAuthenticated: !!user,
      isReady,
      isDemoMode: !getSupabaseBrowserClient(),
      loginAs,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
