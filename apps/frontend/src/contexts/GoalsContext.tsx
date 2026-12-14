import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { listGoals, createGoal, updateGoal, deleteGoal } from '../api/goalService';
import type { CreateGoalRequest, UpdateGoalRequest } from '../api/goalService';
import { useEnvironment } from './EnvironmentContext';
import { useAuth } from './AuthContext';

export interface SavedGoal {
  id: string;
  name: string;
  emoji?: string;
  description?: string;
  targetAmount: number;
  initialAmount: number;
  createdAt?: string;
}

interface GoalsContextType {
  goals: SavedGoal[];
  loading: boolean;
  addGoal: (request: CreateGoalRequest) => Promise<SavedGoal>;
  updateGoal: (id: string, request: UpdateGoalRequest) => Promise<SavedGoal>;
  deleteGoal: (id: string) => Promise<void>;
  getGoalById: (id: string) => SavedGoal | undefined;
  calculateGoalProgress: (goalId: string, transactions: any[]) => number;
}

const GoalsContext = createContext<GoalsContextType | undefined>(undefined);

function mapGoal(raw: { id: string; name: string; emoji?: string; description?: string; targetAmount: number; initialAmount: number; createdAt?: string }): SavedGoal {
  return {
    id: raw.id,
    name: raw.name,
    emoji: raw.emoji,
    description: raw.description,
    targetAmount: raw.targetAmount,
    initialAmount: raw.initialAmount,
    createdAt: raw.createdAt,
  };
}

export function GoalsProvider({ children }: { children: React.ReactNode }) {
  const { currentEnvironmentId } = useEnvironment();
  const { user } = useAuth();
  const [goals, setGoals] = useState<SavedGoal[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentEnvironmentId || !user) return;
    setLoading(true);
    listGoals(currentEnvironmentId)
      .then((data) => setGoals(data.map(mapGoal)))
      .catch((err) => console.error('Failed to load goals:', err))
      .finally(() => setLoading(false));
  }, [currentEnvironmentId, user]);

  const addGoal = useCallback(async (request: CreateGoalRequest): Promise<SavedGoal> => {
    if (!currentEnvironmentId) throw new Error('No active environment');
    const created = await createGoal(currentEnvironmentId, request);
    const goal = mapGoal(created);
    setGoals(prev => [...prev, goal]);
    return goal;
  }, [currentEnvironmentId]);

  const updateGoalFn = useCallback(async (id: string, request: UpdateGoalRequest): Promise<SavedGoal> => {
    if (!currentEnvironmentId) throw new Error('No active environment');
    const updated = await updateGoal(currentEnvironmentId, id, request);
    const goal = mapGoal(updated);
    setGoals(prev => prev.map(g => g.id === id ? goal : g));
    return goal;
  }, [currentEnvironmentId]);

  const deleteGoalFn = useCallback(async (id: string): Promise<void> => {
    if (!currentEnvironmentId) throw new Error('No active environment');
    await deleteGoal(currentEnvironmentId, id);
    setGoals(prev => prev.filter(g => g.id !== id));
  }, [currentEnvironmentId]);

  const getGoalById = useCallback((id: string) => {
    return goals.find(g => g.id === id);
  }, [goals]);

  const calculateGoalProgress = useCallback((goalId: string, transactions: any[]) => {
    const goal = getGoalById(goalId);
    if (!goal) return 0;

    const linkedSum = transactions.reduce((sum, tx) => {
      if (tx.goalId !== goalId) return sum;
      // Use the numeric amount: parsing the display text read "140,00 zł" as 14000.
      const amt = typeof tx.amountValue === 'number'
        ? Math.abs(tx.amountValue)
        : Math.abs(parseFloat(String(tx.amount ?? '').replace(/\s/g, '').replace(',', '.').replace(/[^0-9.-]/g, '')) || 0);
      return tx.income ? sum + amt : sum - amt;
    }, 0);

    return goal.initialAmount + linkedSum;
  }, [getGoalById]);

  const value = useMemo(() => ({
    goals,
    loading,
    addGoal,
    updateGoal: updateGoalFn,
    deleteGoal: deleteGoalFn,
    getGoalById,
    calculateGoalProgress,
  }), [goals, loading, addGoal, updateGoalFn, deleteGoalFn, getGoalById, calculateGoalProgress]);

  return (
    <GoalsContext.Provider value={value}>
      {children}
    </GoalsContext.Provider>
  );
}

export function useGoals() {
  const context = useContext(GoalsContext);
  if (context === undefined) {
    throw new Error('useGoals must be used within a GoalsProvider');
  }
  return context;
}
