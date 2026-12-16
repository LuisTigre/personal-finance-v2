import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import api, { setAuthToken } from '../api/client';

const AUTH_TOKEN_STORAGE_KEY = 'pf_auth_token';

interface AuthResult {
  error: { message: string } | null;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: any;
  token: string | undefined;
  login: (email?: string, password?: string) => Promise<AuthResult>;
  register: (email: string, password: string, fullName?: string) => Promise<AuthResult>;
  loginWithGoogle: () => Promise<AuthResult>;
  logout: () => void;
  loading: boolean;
  session: { access_token: string } | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function errorMessage(err: any, fallback: string) {
  return err?.response?.data?.message || fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | undefined>(undefined);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (accessToken: string) => {
    setAuthToken(accessToken);
    setToken(accessToken);
    const res = await api.get('/api/me');
    const { id, firstName, lastName, email, photoUrl, environments, platformRole } = res.data;
    setUser({
      id,
      email,
      firstName,
      lastName,
      displayName: firstName || email,
      profilePictureUrl: photoUrl,
      environments,
      platformRole: platformRole || 'USER',
    });
  };

  useEffect(() => {
    const stored = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!stored) {
      setLoading(false);
      return;
    }

    loadProfile(stored)
      .catch(() => {
        setAuthToken(undefined);
        setToken(undefined);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email?: string, password?: string): Promise<AuthResult> => {
    if (!email || !password) {
      return { error: { message: 'Email and password are required.' } };
    }
    try {
      const res = await api.post('/api/auth/login', { email, password });
      await loadProfile(res.data.token);
      return { error: null };
    } catch (err: any) {
      return { error: { message: errorMessage(err, 'Invalid login credentials') } };
    }
  };

  const register = async (email: string, password: string, fullName?: string): Promise<AuthResult> => {
    try {
      const res = await api.post('/api/auth/register', { email, password, fullName });
      await loadProfile(res.data.token);
      return { error: null };
    } catch (err: any) {
      return { error: { message: errorMessage(err, 'Could not create the account.') } };
    }
  };

  const loginWithGoogle = async (): Promise<AuthResult> => {
    return { error: { message: 'Google sign-in is not available. Use email and password.' } };
  };

  const logout = () => {
    setAuthToken(undefined);
    setToken(undefined);
    setUser(null);
  };

  const value = {
    isAuthenticated: !!token && !!user,
    user,
    token,
    login,
    register,
    loginWithGoogle,
    logout,
    loading,
    session: token ? { access_token: token } : null,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

/** True for platform admins, who verify the shared bank and store catalogue. */
// eslint-disable-next-line react-refresh/only-export-components
export function useIsPlatformAdmin() {
  const { user } = useAuth();
  return user?.platformRole === 'ADMIN';
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
