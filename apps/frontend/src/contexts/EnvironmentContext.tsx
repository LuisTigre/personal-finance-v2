import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import api from '../api/client';

export interface UserEnvironment {
  id: string;
  name: string;
  type: string;
  role: string;
  baseCurrency: string;
}

// Kept for any legacy imports
export type EnvironmentType = string;

interface EnvironmentContextType {
  currentEnvironmentId: string | null;
  currentEnvironment: UserEnvironment | null;
  environments: UserEnvironment[];
  setCurrentEnvironmentId: (id: string) => void;
  setEnvironments: (envs: UserEnvironment[]) => void;
  createEnvironment: (name: string, type: string, baseCurrency?: string) => Promise<UserEnvironment>;
  updateEnvironment: (id: string, name: string, type: string, baseCurrency?: string) => Promise<UserEnvironment>;
  deleteEnvironment: (id: string) => Promise<void>;
}

const EnvironmentContext = createContext<EnvironmentContextType | undefined>(undefined);

export function EnvironmentProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [environments, setEnvironments] = useState<UserEnvironment[]>([]);
  const [currentEnvironmentId, setCurrentEnvironmentIdState] = useState<string | null>(
    localStorage.getItem('activeEnvironmentId')
  );

  const normalizeEnvironment = (raw: any, role: string): UserEnvironment => ({
    id: raw.id,
    name: raw.name,
    type: raw.type,
    role,
    baseCurrency: raw.baseCurrency ?? 'PLN',
  });

  const prioritizePersonal = (envs: UserEnvironment[]) => {
    return [...envs].sort((a, b) => {
      if (a.type === 'PERSONAL' && b.type !== 'PERSONAL') return -1;
      if (a.type !== 'PERSONAL' && b.type === 'PERSONAL') return 1;
      return 0;
    });
  };

  const syncActiveEnvironment = (envs: UserEnvironment[]) => {
    const storedId = localStorage.getItem('activeEnvironmentId');
    const personalId = envs.find((e) => e.type === 'PERSONAL')?.id;
    const nextId = envs.find((e) => e.id === storedId)?.id ?? personalId ?? envs[0]?.id ?? null;
    setCurrentEnvironmentIdState(nextId);
    if (nextId) {
      localStorage.setItem('activeEnvironmentId', nextId);
    } else {
      localStorage.removeItem('activeEnvironmentId');
    }
  };

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!user) {
      setEnvironments([]);
      syncActiveEnvironment([]);
      return;
    }

    const roleById = new Map<string, string>(
      ((user.environments as UserEnvironment[] | undefined) ?? []).map((env) => [env.id, env.role])
    );

    const loadEnvironments = async () => {
      try {
        const res = await api.get('/api/v1/environments');
        const live = prioritizePersonal((Array.isArray(res.data) ? res.data : []).map((env: any) =>
          normalizeEnvironment(env, roleById.get(env.id) ?? 'ADMIN')
        ));
        setEnvironments(live);
        syncActiveEnvironment(live);
      } catch {
        const fallback = prioritizePersonal(((user.environments as UserEnvironment[] | undefined) ?? []).map((env) =>
          normalizeEnvironment(env, env.role ?? 'ADMIN')
        ));
        setEnvironments(fallback);
        syncActiveEnvironment(fallback);
      }
    };

    void loadEnvironments();
  }, [user, loading]);

  const setCurrentEnvironmentId = (id: string) => {
    if (id === currentEnvironmentId) return;
    setCurrentEnvironmentIdState(id);
    localStorage.setItem('activeEnvironmentId', id);
    window.location.reload();
  };

  const currentEnvironment = environments.find(e => e.id === currentEnvironmentId) ?? environments[0] ?? null;

  const createEnvironment = async (name: string, type: string, baseCurrency = 'PLN'): Promise<UserEnvironment> => {
    const res = await api.post('/api/v1/environments', { name, type, baseCurrency });
    const newEnv: UserEnvironment = {
      id: res.data.id,
      name: res.data.name,
      type: res.data.type,
      role: 'ADMIN',
      baseCurrency: res.data.baseCurrency ?? 'PLN',
    };
    setEnvironments(prev => [...prev, newEnv]);
    return newEnv;
  };

  const updateEnvironment = async (id: string, name: string, type: string, baseCurrency?: string): Promise<UserEnvironment> => {
    const existing = environments.find(e => e.id === id);
    try {
      const res = await api.put(`/api/v1/environments/${id}`, { name, type, baseCurrency: baseCurrency ?? existing?.baseCurrency ?? 'PLN' });
      const updatedEnv: UserEnvironment = {
        id: res.data.id,
        name: res.data.name,
        type: res.data.type,
        role: existing?.role ?? 'ADMIN',
        baseCurrency: res.data.baseCurrency ?? 'PLN',
      };
      setEnvironments(prev => prev.map(env => env.id === id ? { ...env, ...updatedEnv } : env));
      return updatedEnv;
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 404 || status === 400) {
        try {
          const res = await api.get('/api/v1/environments');
          const refreshed = prioritizePersonal((Array.isArray(res.data) ? res.data : []).map((env: any) =>
            normalizeEnvironment(env, environments.find((e) => e.id === env.id)?.role ?? 'ADMIN')
          ));
          setEnvironments(refreshed);
          syncActiveEnvironment(refreshed);
        } catch {
          // If refresh also fails, keep original error handling.
        }
      }

      if (status === 404) {
        throw new Error('Selected workspace no longer exists. The list was refreshed; please try again.');
      }
      throw error;
    }
  };

  const deleteEnvironment = async (id: string): Promise<void> => {
    await api.delete(`/api/v1/environments/${id}`);
    setEnvironments(prev => {
      const next = prev.filter(env => env.id !== id);
      if (currentEnvironmentId === id) {
        const fallbackId = next[0]?.id ?? null;
        setCurrentEnvironmentIdState(fallbackId);
        if (fallbackId) {
          localStorage.setItem('activeEnvironmentId', fallbackId);
        } else {
          localStorage.removeItem('activeEnvironmentId');
        }
      }
      return next;
    });
  };

  return (
    <EnvironmentContext.Provider value={{
      currentEnvironmentId,
      currentEnvironment,
      environments,
      setCurrentEnvironmentId,
      setEnvironments,
      createEnvironment,
      updateEnvironment,
      deleteEnvironment,
    }}>
      {children}
    </EnvironmentContext.Provider>
  );
}

export function useEnvironment() {
  const context = useContext(EnvironmentContext);
  if (context === undefined) {
    throw new Error('useEnvironment must be used within an EnvironmentProvider');
  }
  return context;
}
