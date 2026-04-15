import { createContext, useContext, useState, useCallback } from 'react';

interface HeaderActions {
  onAddGoal?: () => void;
  setOnAddGoal: (fn: (() => void) | undefined) => void;
}

const HeaderActionsContext = createContext<HeaderActions>({
  onAddGoal: undefined,
  setOnAddGoal: () => {},
});

export function HeaderActionsProvider({ children }: { children: React.ReactNode }) {
  const [onAddGoal, setOnAddGoalRaw] = useState<(() => void) | undefined>(undefined);

  const setOnAddGoal = useCallback((fn: (() => void) | undefined) => {
    // Wrap in a function to prevent useState treating it as an updater
    setOnAddGoalRaw(fn ? () => fn : undefined);
  }, []);

  return (
    <HeaderActionsContext.Provider value={{ onAddGoal, setOnAddGoal }}>
      {children}
    </HeaderActionsContext.Provider>
  );
}

export function useHeaderActions() {
  return useContext(HeaderActionsContext);
}
