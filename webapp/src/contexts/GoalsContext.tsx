import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { GoalTemplate } from '../components/Goals/AddGoalModal';

export interface SavedGoal {
  id: string;
  template: GoalTemplate;
  targetAmount: string; // e.g. "$10,000"
  initialAmount: number; // The amount set during creation
}

interface GoalsContextType {
  goals: SavedGoal[];
  addGoal: (goal: SavedGoal) => void;
  deleteGoal: (id: string) => void;
  getGoalById: (id: string) => SavedGoal | undefined;
  calculateGoalProgress: (goalId: string, transactions: any[]) => number;
}

const GoalsContext = createContext<GoalsContextType | undefined>(undefined);

export function GoalsProvider({ children }: { children: React.ReactNode }) {
  const [goals, setGoals] = useState<SavedGoal[]>([
    {
      id: 'target-vacation',
      template: {
        id: 'vacation',
        name: 'Vacation Fund',
        emoji: '🏖️',
        desc: 'Because you spend on',
        section: 'recommended'
      },
      targetAmount: '$5,000',
      initialAmount: 1200
    },
    {
      id: 'target-emergency',
      template: {
        id: 'emergency',
        name: 'Emergency Fund',
        emoji: '🆘',
        desc: 'Good for financial wellbeing',
        section: 'recommended'
      },
      targetAmount: '$20,000',
      initialAmount: 8500
    }
  ]);

  const addGoal = useCallback((goal: SavedGoal) => {
    setGoals(prev => [...prev, goal]);
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setGoals(prev => prev.filter(g => g.id !== id));
  }, []);

  const getGoalById = useCallback((id: string) => {
    return goals.find(g => g.id === id);
  }, [goals]);

  const calculateGoalProgress = useCallback((goalId: string, transactions: any[]) => {
    const goal = getGoalById(goalId);
    if (!goal) return 0;

    const linkedSum = transactions.reduce((sum, tx) => {
      if (tx.goalId !== goalId) return sum;
      const amt = parseFloat(tx.amount.replace(/[^0-9.]/g, '')) || 0;
      return tx.income ? sum + amt : sum - amt;
    }, 0);

    return goal.initialAmount + linkedSum;
  }, [getGoalById]);

  const value = useMemo(() => ({
    goals,
    addGoal,
    deleteGoal,
    getGoalById,
    calculateGoalProgress
  }), [goals, addGoal, deleteGoal, getGoalById, calculateGoalProgress]);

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
