import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SUPERADMIN_EMAILS } from '../data/settingsConstants.js';
import { authClient } from '../lib/authClient.js';

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  role?: string | null;
  accountStatus?: string | null;
  subscriptionTier?: string | null;
  subscriptionStatus?: string | null;
  memberType?: string | null;
  emailVerified?: boolean;
  mcpToken?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  session: Record<string, unknown> | null;
  loading: boolean;
  billingTier: string;
  isSuperAdmin: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: false,
  billingTier: 'free',
  isSuperAdmin: false,
  refresh: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState<boolean>(typeof window !== 'undefined');

  const refresh = useCallback(async () => {
    if (typeof window === 'undefined') return;
    setLoading(true);
    try {
      const res = await fetch('/api/auth/get-session', { credentials: 'include' });
      if (!res.ok) {
        setUser(null);
        setSession(null);
        return;
      }
      const data = (await res.json().catch(() => null)) as {
        user?: AuthUser | null;
        session?: Record<string, unknown> | null;
      } | null;
      setUser(data?.user ?? null);
      setSession(data?.session ?? null);
    } catch {
      setUser(null);
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/auth/get-session', { credentials: 'include' });
        if (cancelled) return;
        if (!res.ok) {
          setUser(null);
          setSession(null);
          return;
        }
        const data = (await res.json().catch(() => null)) as {
          user?: AuthUser | null;
          session?: Record<string, unknown> | null;
        } | null;
        if (cancelled) return;
        setUser(data?.user ?? null);
        setSession(data?.session ?? null);
      } catch {
        if (!cancelled) {
          setUser(null);
          setSession(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authClient.signOut();
    } catch {
      // ignore error
    }
    setUser(null);
    setSession(null);
  }, []);

  const isSuperAdmin = useMemo(() => {
    if (!user) return false;
    return user.role === 'admin' || SUPERADMIN_EMAILS.includes((user.email || '').toLowerCase());
  }, [user]);

  const billingTier = useMemo(() => {
    if (isSuperAdmin) return 'admin';
    return user?.subscriptionTier || user?.memberType || 'free';
  }, [isSuperAdmin, user]);

  const value = useMemo(
    () => ({
      user,
      session,
      loading,
      billingTier,
      isSuperAdmin,
      refresh,
      signOut,
    }),
    [user, session, loading, billingTier, isSuperAdmin, refresh, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
