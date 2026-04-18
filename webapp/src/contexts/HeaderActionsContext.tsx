import { createContext, useContext, useState, useCallback, useMemo } from 'react';

interface SortConfig {
  key: 'date' | 'amount';
  direction: 'asc' | 'desc';
  label: string;
}

interface HeaderActions {
  onAddGoal?: () => void;
  setOnAddGoal: (fn: (() => void) | undefined) => void;
  onEditCategory?: () => void;
  setOnEditCategory: (fn: (() => void) | undefined) => void;
  onRebalance?: () => void;
  setOnRebalance: (fn: (() => void) | undefined) => void;
  isCategoryEditing: boolean;
  setIsCategoryEditing: (v: boolean) => void;
  onAddTransaction?: () => void;
  setOnAddTransaction: (fn: (() => void) | undefined) => void;
  onAddCategory?: () => void;
  setOnAddCategory: (fn: (() => void) | undefined) => void;
  // Dynamic Filtering Signal
  onAddFilter?: (filter: { id: string; label: string; type: string }) => void;
  setOnAddFilter: (fn: ((f: { id: string; label: string; type: string }) => void) | undefined) => void;
  // Menu Trigger Signal
  onOpenFilterMenu?: () => void;
  setOnOpenFilterMenu: (fn: (() => void) | undefined) => void;
  // Search Signal
  onSearch?: (query: string) => void;
  setOnSearch: (fn: ((q: string) => void) | undefined) => void;
  // Sorting State
  sortConfig: SortConfig | null;
  setSortConfig: (config: SortConfig | null) => void;
}

const HeaderActionsContext = createContext<HeaderActions>({
  onAddGoal: undefined,
  setOnAddGoal: () => { },
  onEditCategory: undefined,
  setOnEditCategory: () => { },
  onRebalance: undefined,
  setOnRebalance: () => { },
  isCategoryEditing: false,
  setIsCategoryEditing: () => { },
  onAddTransaction: undefined,
  setOnAddTransaction: () => { },
  onAddCategory: undefined,
  setOnAddCategory: () => { },
  onAddFilter: undefined,
  setOnAddFilter: () => { },
  onOpenFilterMenu: undefined,
  setOnOpenFilterMenu: () => { },
  onSearch: undefined,
  setOnSearch: () => { },
  sortConfig: null,
  setSortConfig: () => { },
});

export function HeaderActionsProvider({ children }: { children: React.ReactNode }) {
  const [onAddGoal, setOnAddGoalRaw] = useState<(() => void) | undefined>(undefined);
  const [onEditCategory, setOnEditCategoryRaw] = useState<(() => void) | undefined>(undefined);
  const [onRebalance, setOnRebalanceRaw] = useState<(() => void) | undefined>(undefined);
  const [onAddTransaction, setOnAddTransactionRaw] = useState<(() => void) | undefined>(undefined);
  const [onAddCategory, setOnAddCategoryRaw] = useState<(() => void) | undefined>(undefined);
  const [isCategoryEditing, setIsCategoryEditing] = useState(false);

  const [onAddFilter, setOnAddFilterRaw] = useState<((f: { id: string; label: string; type: string }) => void) | undefined>(undefined);
  const [onOpenFilterMenu, setOnOpenFilterMenuRaw] = useState<(() => void) | undefined>(undefined);
  const [onSearch, setOnSearchRaw] = useState<((q: string) => void) | undefined>(undefined);
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);

  const setOnAddGoal = useCallback((fn: (() => void) | undefined) => {
    setOnAddGoalRaw(fn ? () => fn : undefined);
  }, []);

  const setOnEditCategory = useCallback((fn: (() => void) | undefined) => {
    setOnEditCategoryRaw(fn ? () => fn : undefined);
  }, []);

  const setOnAddTransaction = useCallback((fn: (() => void) | undefined) => {
    setOnAddTransactionRaw(fn ? () => fn : undefined);
  }, []);

  const setOnAddCategory = useCallback((fn: (() => void) | undefined) => {
    setOnAddCategoryRaw(fn ? () => fn : undefined);
  }, []);

  const setOnRebalance = useCallback((fn: (() => void) | undefined) => {
    setOnRebalanceRaw(fn ? () => fn : undefined);
  }, []);

  const setOnAddFilter = useCallback((fn: ((f: { id: string; label: string; type: string }) => void) | undefined) => {
    setOnAddFilterRaw(fn ? () => fn : undefined);
  }, []);

  const setOnOpenFilterMenu = useCallback((fn: (() => void) | undefined) => {
    setOnOpenFilterMenuRaw(fn ? () => fn : undefined);
  }, []);

  const setOnSearch = useCallback((fn: ((q: string) => void) | undefined) => {
    setOnSearchRaw(fn ? () => fn : undefined);
  }, []);

  const value = useMemo(() => ({
    onAddGoal, setOnAddGoal,
    onEditCategory, setOnEditCategory,
    onRebalance, setOnRebalance,
    isCategoryEditing, setIsCategoryEditing,
    onAddTransaction, setOnAddTransaction,
    onAddCategory, setOnAddCategory,
    onAddFilter, setOnAddFilter,
    onOpenFilterMenu, setOnOpenFilterMenu,
    onSearch, setOnSearch,
    sortConfig, setSortConfig
  }), [
    onAddGoal, setOnAddGoal,
    onEditCategory, setOnEditCategory,
    onRebalance, setOnRebalance,
    isCategoryEditing,
    onAddTransaction, setOnAddTransaction,
    onAddCategory, setOnAddCategory,
    onAddFilter, setOnAddFilter,
    onOpenFilterMenu, setOnOpenFilterMenu,
    onSearch, setOnSearch,
    sortConfig, setSortConfig
  ]);

  return (
    <HeaderActionsContext.Provider value={value}>
      {children}
    </HeaderActionsContext.Provider>
  );
}

export function useHeaderActions() {
  return useContext(HeaderActionsContext);
}
