import { createContext, useContext } from 'react';
import { type Session, type User } from '@supabase/supabase-js';
import { type ProfileRow } from '../services/supabaseDataService';

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  isLoading: boolean;
  isConfigured: boolean;
  isAuthenticated: boolean;
  isEmailConfirmed: boolean;
  requiresMfa: boolean;
  mfaFactorId: string | null;
  refreshProfile: () => Promise<void>;
  refreshAuthState: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      session: null,
      user: null,
      profile: null,
      isLoading: false,
      isConfigured: false,
      isAuthenticated: false,
      isEmailConfirmed: false,
      requiresMfa: false,
      mfaFactorId: null,
      refreshProfile: async () => {},
      refreshAuthState: async () => {},
      signOut: async () => {},
    };
  }
  return ctx;
}
