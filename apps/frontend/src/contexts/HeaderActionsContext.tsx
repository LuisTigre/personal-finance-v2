import { createContext, useContext, useState, useCallback, useMemo } from 'react';

interface SortConfig {
  key: 'date' | 'amount';
  direction: 'asc' | 'desc';
  label: string;
}

interface HeaderValues {
  onAddGoal?: () => void;
  onEditGoal?: () => void;
  onDeleteGoal?: () => void;
  onAddAccount?: () => void;
  onEditCategory?: () => void;
  onDeleteCategory?: () => void;
  onRebalance?: () => void;
  onAddTransaction?: () => void;
  onAddCategory?: () => void;
  onToggleCategoryInlineEdit?: () => void;
  onAddFilter?: (filter: { id: string; label: string; type: string }) => void;
  onOpenFilterMenu?: () => void;
  onSearch?: (query: string) => void;
  onSplitTransaction?: (mode: 'even' | 'custom') => void;
  onScanReceipt?: () => void;
  onDeleteTransaction?: () => void;
  onTransactionsViewModeChange?: (mode: 'transaction' | 'item') => void;
  transactionsViewMode?: 'transaction' | 'item';
  handleRecurringClick?: (anchorRect?: DOMRect | null) => void;
  onAddRecurring?: () => void;
  onEditRecurring?: () => void;
  onRemoveRecurring?: () => void;
  recurringHeaderTitle?: string;
  isReviewed?: boolean;
  handleReviewClick?: () => void;
  sortConfig: SortConfig | null;
  isSplitMenuOpen: boolean;
  isRecurringMenuOpen: boolean;
  isMoreMenuOpen: boolean;
  isCategoryEditing: boolean;
  isCategoryInlineEditMode: boolean;
}

interface HeaderSetters {
  setOnAddGoal: (fn: (() => void) | undefined) => void;
  setOnEditGoal: (fn: (() => void) | undefined) => void;
  setOnDeleteGoal: (fn: (() => void) | undefined) => void;
  setOnAddAccount: (fn: (() => void) | undefined) => void;
  setOnEditCategory: (fn: (() => void) | undefined) => void;
  setOnDeleteCategory: (fn: (() => void) | undefined) => void;
  setOnRebalance: (fn: (() => void) | undefined) => void;
  setIsCategoryEditing: (v: boolean) => void;
  setOnAddTransaction: (fn: (() => void) | undefined) => void;
  setOnAddCategory: (fn: (() => void) | undefined) => void;
  setOnToggleCategoryInlineEdit: (fn: (() => void) | undefined) => void;
  setOnAddFilter: (fn: ((f: { id: string; label: string; type: string }) => void) | undefined) => void;
  setOnOpenFilterMenu: (fn: (() => void) | undefined) => void;
  setOnSearch: (fn: ((q: string) => void) | undefined) => void;
  setOnSplitTransaction: (fn: ((mode: 'even' | 'custom') => void) | undefined) => void;
  setOnScanReceipt: (fn: (() => void) | undefined) => void;
  setOnDeleteTransaction: (fn: (() => void) | undefined) => void;
  setOnTransactionsViewModeChange: (fn: ((mode: 'transaction' | 'item') => void) | undefined) => void;
  setTransactionsViewMode: (mode: 'transaction' | 'item' | undefined) => void;
  setOnRecurringClick: (fn: ((anchorRect?: DOMRect | null) => void) | undefined) => void;
  setOnAddRecurring: (fn: (() => void) | undefined) => void;
  setOnEditRecurring: (fn: (() => void) | undefined) => void;
  setOnRemoveRecurring: (fn: (() => void) | undefined) => void;
  setRecurringHeaderTitle: (title: string | undefined) => void;
  setIsReviewed: (v: boolean | undefined) => void;
  setOnReviewClick: (fn: (() => void) | undefined) => void;
  setSortConfig: (config: SortConfig | null) => void;
  setIsSplitMenuOpen: (v: boolean) => void;
  setIsRecurringMenuOpen: (v: boolean) => void;
  setIsMoreMenuOpen: (v: boolean) => void;
  setIsCategoryInlineEditMode: (v: boolean) => void;
}

const HeaderActionsContext = createContext<HeaderValues | undefined>(undefined);
const HeaderSettersContext = createContext<HeaderSetters | undefined>(undefined);

export function HeaderActionsProvider({ children }: { children: React.ReactNode }) {
  const [onAddGoal, setOnAddGoalRaw] = useState<(() => void) | undefined>(undefined);
  const [onEditGoal, setOnEditGoalRaw] = useState<(() => void) | undefined>(undefined);
  const [onDeleteGoal, setOnDeleteGoalRaw] = useState<(() => void) | undefined>(undefined);
  const [onAddAccount, setOnAddAccountRaw] = useState<(() => void) | undefined>(undefined);
  const [onEditCategory, setOnEditCategoryRaw] = useState<(() => void) | undefined>(undefined);
  const [onDeleteCategory, setOnDeleteCategoryRaw] = useState<(() => void) | undefined>(undefined);
  const [onRebalance, setOnRebalanceRaw] = useState<(() => void) | undefined>(undefined);
  const [onAddTransaction, setOnAddTransactionRaw] = useState<(() => void) | undefined>(undefined);
  const [onAddCategory, setOnAddCategoryRaw] = useState<(() => void) | undefined>(undefined);
  const [onToggleCategoryInlineEdit, setOnToggleCategoryInlineEditRaw] = useState<(() => void) | undefined>(undefined);
  const [isCategoryEditing, setIsCategoryEditing] = useState(false);
  const [isCategoryInlineEditMode, setIsCategoryInlineEditMode] = useState(false);

  const [onAddFilter, setOnAddFilterRaw] = useState<((f: { id: string; label: string; type: string }) => void) | undefined>(undefined);
  const [onOpenFilterMenu, setOnOpenFilterMenuRaw] = useState<(() => void) | undefined>(undefined);
  const [onSearch, setOnSearchRaw] = useState<((q: string) => void) | undefined>(undefined);
  const [onSplitTransaction, setOnSplitTransactionRaw] = useState<((mode: 'even' | 'custom') => void) | undefined>(undefined);
  const [onScanReceipt, setOnScanReceiptRaw] = useState<(() => void) | undefined>(undefined);
  const [onDeleteTransaction, setOnDeleteTransactionRaw] = useState<(() => void) | undefined>(undefined);
  const [onTransactionsViewModeChange, setOnTransactionsViewModeChangeRaw] = useState<((mode: 'transaction' | 'item') => void) | undefined>(undefined);
  const [transactionsViewMode, setTransactionsViewMode] = useState<'transaction' | 'item' | undefined>(undefined);
  const [onRecurringClick, setOnRecurringClickRaw] = useState<((anchorRect?: DOMRect | null) => void) | undefined>(undefined);
  const [onAddRecurring, setOnAddRecurringRaw] = useState<(() => void) | undefined>(undefined);
  const [onEditRecurring, setOnEditRecurringRaw] = useState<(() => void) | undefined>(undefined);
  const [onRemoveRecurring, setOnRemoveRecurringRaw] = useState<(() => void) | undefined>(undefined);
  const [recurringHeaderTitle, setRecurringHeaderTitle] = useState<string | undefined>(undefined);
  const [isReviewed, setIsReviewed] = useState<boolean | undefined>(undefined);
  const [onReviewClick, setOnReviewClickRaw] = useState<(() => void) | undefined>(undefined);
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);
  const [isSplitMenuOpen, setIsSplitMenuOpen] = useState(false);
  const [isRecurringMenuOpen, setIsRecurringMenuOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const setOnAddGoal = useCallback((fn: (() => void) | undefined) => {
    setOnAddGoalRaw(() => fn);
  }, []);
  
  const setOnEditGoal = useCallback((fn: (() => void) | undefined) => {
    setOnEditGoalRaw(() => fn);
  }, []);

  const setOnDeleteGoal = useCallback((fn: (() => void) | undefined) => {
    setOnDeleteGoalRaw(() => fn);
  }, []);

  const setOnAddAccount = useCallback((fn: (() => void) | undefined) => {
    setOnAddAccountRaw(() => fn);
  }, []);

  const setOnEditCategory = useCallback((fn: (() => void) | undefined) => {
    setOnEditCategoryRaw(() => fn);
  }, []);

  const setOnDeleteCategory = useCallback((fn: (() => void) | undefined) => {
    setOnDeleteCategoryRaw(() => fn);
  }, []);

  const setOnAddTransaction = useCallback((fn: (() => void) | undefined) => {
    setOnAddTransactionRaw(() => fn);
  }, []);

  const setOnAddCategory = useCallback((fn: (() => void) | undefined) => {
    setOnAddCategoryRaw(() => fn);
  }, []);

  const setOnToggleCategoryInlineEdit = useCallback((fn: (() => void) | undefined) => {
    setOnToggleCategoryInlineEditRaw(() => fn);
  }, []);

  const setOnRebalance = useCallback((fn: (() => void) | undefined) => {
    setOnRebalanceRaw(() => fn);
  }, []);

  const setOnAddFilter = useCallback((fn: ((f: { id: string; label: string; type: string }) => void) | undefined) => {
    setOnAddFilterRaw(() => fn);
  }, []);

  const setOnOpenFilterMenu = useCallback((fn: (() => void) | undefined) => {
    setOnOpenFilterMenuRaw(() => fn);
  }, []);

  const setOnSearch = useCallback((fn: ((q: string) => void) | undefined) => {
    setOnSearchRaw(() => fn);
  }, []);

  const setOnSplitTransaction = useCallback((fn: ((mode: 'even' | 'custom') => void) | undefined) => {
    setOnSplitTransactionRaw(() => fn);
  }, []);

  const setOnScanReceipt = useCallback((fn: (() => void) | undefined) => {
    setOnScanReceiptRaw(() => fn);
  }, []);

  const setOnDeleteTransaction = useCallback((fn: (() => void) | undefined) => {
    setOnDeleteTransactionRaw(() => fn);
  }, []);

  const setOnTransactionsViewModeChange = useCallback((fn: ((mode: 'transaction' | 'item') => void) | undefined) => {
    setOnTransactionsViewModeChangeRaw(() => fn);
  }, []);

  const setOnRecurringClick = useCallback((fn: ((anchorRect?: DOMRect | null) => void) | undefined) => {
    setOnRecurringClickRaw(() => fn);
  }, []);

  const setOnAddRecurring = useCallback((fn: (() => void) | undefined) => {
    setOnAddRecurringRaw(() => fn);
  }, []);

  const setOnEditRecurring = useCallback((fn: (() => void) | undefined) => {
    setOnEditRecurringRaw(() => fn);
  }, []);

  const setOnRemoveRecurring = useCallback((fn: (() => void) | undefined) => {
    setOnRemoveRecurringRaw(() => fn);
  }, []);

  const setRecurringTitle = useCallback((title: string | undefined) => {
    setRecurringHeaderTitle(title);
  }, []);

  const setOnReviewClick = useCallback((fn: (() => void) | undefined) => {
    setOnReviewClickRaw(() => fn);
  }, []);

  const values = useMemo(() => ({
    onAddGoal,
    onEditGoal,
    onDeleteGoal,
    onAddAccount,
    onEditCategory,
    onDeleteCategory,
    onRebalance,
    onAddTransaction,
    onAddCategory,
    onToggleCategoryInlineEdit,
    onAddFilter,
    onOpenFilterMenu,
    onSearch,
    onSplitTransaction,
    onScanReceipt,
    onDeleteTransaction,
    onTransactionsViewModeChange,
    transactionsViewMode,
    handleRecurringClick: onRecurringClick,
    onAddRecurring,
    onEditRecurring,
    onRemoveRecurring,
    recurringHeaderTitle,
    isReviewed,
    handleReviewClick: onReviewClick,
    sortConfig,
    isSplitMenuOpen,
    isRecurringMenuOpen,
    isMoreMenuOpen,
    isCategoryEditing,
    isCategoryInlineEditMode
  }), [
    onAddGoal,    onAddAccount,    onEditCategory,
    onDeleteCategory,
    onRebalance,
    onAddTransaction,
    onAddCategory,
    onToggleCategoryInlineEdit,
    onAddFilter,
    onOpenFilterMenu,
    onSearch,
    onSplitTransaction,
    onScanReceipt,
    onDeleteTransaction,
    onTransactionsViewModeChange,
    transactionsViewMode,
    onRecurringClick,
    onAddRecurring,
    onEditRecurring,
    onRemoveRecurring,
    recurringHeaderTitle,
    isReviewed,
    onReviewClick,
    sortConfig,
    isSplitMenuOpen,
    isRecurringMenuOpen,
    isMoreMenuOpen,
    isCategoryEditing,
    isCategoryInlineEditMode
  ]);

  const setters = useMemo(() => ({
    setOnAddGoal,
    setOnEditGoal,
    setOnDeleteGoal,
    setOnAddAccount,
    setOnEditCategory,
    setOnDeleteCategory,
    setOnRebalance,
    setIsCategoryEditing,
    setOnAddTransaction,
    setOnAddCategory,
    setOnToggleCategoryInlineEdit,
    setOnAddFilter,
    setOnOpenFilterMenu,
    setOnSearch,
    setOnSplitTransaction,
    setOnScanReceipt,
    setOnDeleteTransaction,
    setOnTransactionsViewModeChange,
    setTransactionsViewMode,
    setOnRecurringClick,
    setOnAddRecurring,
    setOnEditRecurring,
    setOnRemoveRecurring,
    setRecurringHeaderTitle: setRecurringTitle,
    setIsReviewed,
    setOnReviewClick,
    setSortConfig,
    setIsSplitMenuOpen,
    setIsRecurringMenuOpen,
    setIsMoreMenuOpen,
    setIsCategoryInlineEditMode
  }), [
    setOnAddGoal,
    setOnEditCategory,
    setOnDeleteCategory,
    setOnRebalance,
    setOnAddTransaction,
    setOnAddCategory,
    setOnToggleCategoryInlineEdit,
    setOnAddFilter,
    setOnOpenFilterMenu,
    setOnSearch,
    setOnSplitTransaction,
    setOnScanReceipt,
    setOnTransactionsViewModeChange,
    setTransactionsViewMode,
    setOnRecurringClick,
    setOnReviewClick
    // Other setters from useState are also stable and don't need to be in deps, 
    // but including the useCallbacks for clarity.
  ]);

  return (
    <HeaderSettersContext.Provider value={setters}>
      <HeaderActionsContext.Provider value={values}>
        {children}
      </HeaderActionsContext.Provider>
    </HeaderSettersContext.Provider>
  );
}

export function useHeaderActions() {
  const context = useContext(HeaderActionsContext);
  if (context === undefined) {
    throw new Error('useHeaderActions must be used within a HeaderActionsProvider');
  }
  return context;
}

export function useHeaderSetters() {
  const context = useContext(HeaderSettersContext);
  if (context === undefined) {
    throw new Error('useHeaderSetters must be used within a HeaderActionsProvider');
  }
  return context;
}
