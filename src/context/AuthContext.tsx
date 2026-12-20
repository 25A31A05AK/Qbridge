import React, { useCallback, useEffect, useState } from 'react';
import { type Session, type User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getMfaStatus, signOutFromSupabase } from '../services/supabaseAuthService';
import { fetchProfile, type ProfileRow } from '../services/supabaseDataService';
import { AuthContext } from './authContextStore';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [requiresMfa, setRequiresMfa] = useState<boolean>(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);

  const syncUserState = useCallback(async (nextSession: Session | null) => {
    const nextUser = nextSession?.user ?? null;
    if (!nextSession || !nextUser || !nextUser.email_confirmed_at || !isSupabaseConfigured) {
      setProfile(null);
      setRequiresMfa(false);
      setMfaFactorId(null);
      return;
    }

    try {
      const mfa = await getMfaStatus();
      setRequiresMfa(mfa.requiresMfa);
      setMfaFactorId(mfa.verifiedTotpFactors[0]?.id ?? null);

      if (mfa.requiresMfa) {
        // Hold profile loading until aal2 MFA verification completes
        setProfile(null);
        return;
      }

      const row = await fetchProfile(nextUser.id);
      setProfile(row);
    } catch {
      setProfile(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    await syncUserState(session);
  }, [syncUserState, session]);

  const refreshAuthState = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const currentSession = data.session ?? null;
    setSession(currentSession);
    setUser(currentSession?.user ?? null);
    await syncUserState(currentSession);
  }, [syncUserState]);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        const currentSession = data.session ?? null;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        await syncUserState(currentSession);
        if (mounted) setIsLoading(false);
      })
      .catch(() => {
        if (mounted) setIsLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return;
        if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setProfile(null);
          setRequiresMfa(false);
          setMfaFactorId(null);
          setIsLoading(false);
          return;
        }
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        void syncUserState(nextSession);
        setIsLoading(false);
      },
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [syncUserState]);

  const signOut = useCallback(async () => {
    await signOutFromSupabase();
    setSession(null);
    setUser(null);
    setProfile(null);
    setRequiresMfa(false);
    setMfaFactorId(null);
  }, []);

  const isEmailConfirmed = Boolean(user?.email_confirmed_at);
  const isAuthenticated = Boolean(session && user && isEmailConfirmed && !requiresMfa);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        isLoading,
        isConfigured: isSupabaseConfigured,
        isAuthenticated,
        isEmailConfirmed,
        requiresMfa,
        mfaFactorId,
        refreshProfile,
        refreshAuthState,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
