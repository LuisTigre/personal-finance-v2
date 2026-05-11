import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import api, { setAuthToken } from '../api/client';
import type { Session, User } from '@supabase/supabase-js';

interface AuthContextType {
  isAuthenticated: boolean;
  user: any;
  token: string | undefined;
  login: (email?: string, password?: string) => Promise<any>;
  register: (email: string, password: string, fullName?: string) => Promise<any>;
  loginWithGoogle: () => Promise<any>;
  logout: () => void;
  loading: boolean;
  session: Session | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initial session check
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        handleUserSession(session);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        handleUserSession(session);
      } else {
        setUser(null);
        setAuthToken(undefined);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleUserSession = async (session: Session) => {
    const token = session.access_token;
    setAuthToken(token);

    const { user: sbUser } = session;
    
    // Provision/Get user from backend
    try {
      const res = await api.get('/api/me');
      const { firstName, lastName, photoUrl, environments } = res.data;
      
      setUser({
        id: sbUser.id,
        email: sbUser.email,
        firstName,
        lastName,
        displayName: firstName || sbUser.user_metadata?.full_name || sbUser.email,
        profilePictureUrl: photoUrl || sbUser.user_metadata?.avatar_url,
        environments
      });
    } catch (err) {
      console.error("User provisioning failed", err);
      // Fallback to local metadata if backend fails
      const fullName = sbUser.user_metadata?.full_name || sbUser.email;
      setUser({
        id: sbUser.id,
        email: sbUser.email,
        displayName: fullName,
        firstName: fullName.split(' ')[0],
        profilePictureUrl: sbUser.user_metadata?.avatar_url
      });
    } finally {
      setLoading(false);
    }
  };

  const login = async (email?: string, password?: string) => {
    if (!email || !password) return;
    return await supabase.auth.signInWithPassword({ email, password });
  };

  const register = async (email: string, password: string, fullName?: string) => {
    return await supabase.auth.signUp({ 
      email, 
      password,
      options: {
        data: {
          full_name: fullName
        }
      }
    });
  };

  const loginWithGoogle = async () => {
    return await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  const value = {
    isAuthenticated: !!session,
    user,
    token: session?.access_token,
    login,
    register,
    loginWithGoogle,
    logout,
    loading,
    session
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
