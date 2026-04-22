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
  const { user } = useAuth();
  const [environments, setEnvironments] = useState<UserEnvironment[]>([]);
  const [currentEnvironmentId, setCurrentEnvironmentIdState] = useState<string | null>(
    localStorage.getItem('activeEnvironmentId')
  );

  useEffect(() => {
    const envs = user?.environments as UserEnvironment[] | undefined;
    if (envs?.length) {
      setEnvironments(envs);
      const storedId = localStorage.getItem('activeEnvironmentId');
      const found = envs.find(e => e.id === storedId);
      if (!found) {
        setCurrentEnvironmentIdState(envs[0].id);
        localStorage.setItem('activeEnvironmentId', envs[0].id);
      }
    }
  }, [user?.environments]);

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
