import { createContext, useContext, useState, useCallback } from 'react';

interface HeaderActions {
  onAddGoal?: () => void;
  setOnAddGoal: (fn: (() => void) | undefined) => void;
  onEditCategory?: () => void;
  setOnEditCategory: (fn: (() => void) | undefined) => void;
  onRebalance?: () => void;
  setOnRebalance: (fn: (() => void) | undefined) => void;
  isCategoryEditing: boolean;
  setIsCategoryEditing: (v: boolean) => void;
}

const HeaderActionsContext = createContext<HeaderActions>({
  onAddGoal: undefined,
  setOnAddGoal: () => {},
  onEditCategory: undefined,
  setOnEditCategory: () => {},
  onRebalance: undefined,
  setOnRebalance: () => {},
  isCategoryEditing: false,
  setIsCategoryEditing: () => {},
});

export function HeaderActionsProvider({ children }: { children: React.ReactNode }) {
  const [onAddGoal, setOnAddGoalRaw] = useState<(() => void) | undefined>(undefined);
  const [onEditCategory, setOnEditCategoryRaw] = useState<(() => void) | undefined>(undefined);
  const [onRebalance, setOnRebalanceRaw] = useState<(() => void) | undefined>(undefined);
  const [isCategoryEditing, setIsCategoryEditing] = useState(false);

  const setOnAddGoal = useCallback((fn: (() => void) | undefined) => {
    setOnAddGoalRaw(fn ? () => fn : undefined);
  }, []);

  const setOnEditCategory = useCallback((fn: (() => void) | undefined) => {
    setOnEditCategoryRaw(fn ? () => fn : undefined);
  }, []);

  const setOnRebalance = useCallback((fn: (() => void) | undefined) => {
    setOnRebalanceRaw(fn ? () => fn : undefined);
  }, []);

  return (
    <HeaderActionsContext.Provider value={{ 
      onAddGoal, setOnAddGoal,
      onEditCategory, setOnEditCategory,
      onRebalance, setOnRebalance,
      isCategoryEditing, setIsCategoryEditing
    }}>
      {children}
    </HeaderActionsContext.Provider>
  );
}

export function useHeaderActions() {
  return useContext(HeaderActionsContext);
}
