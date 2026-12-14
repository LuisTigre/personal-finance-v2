import { useState, useEffect, useRef, useMemo } from 'react';
import PanelDivider from '../components/PanelDivider';
import CategoriesList, { type Category, type SubCategory } from '../components/Categories/CategoriesList';
import CategorySheet from '../components/Categories/CategorySheet';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import SectionHeader from '../components/SectionHeader';
import TransactionModal from '../components/Transactions/TransactionModal';
import CategoryForm from '../components/Categories/CategoryForm';
import { normalizeColor, uniqueCategoryColors } from '../lib/categoryColors';
import categoryService from '../api/categoryService';
import CategoryDetailSheet from '../components/Categories/CategoryDetailSheet';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { confirmDialog } from '../components/Shared/confirmDialog';

// ─── Constants & Types ────────────────────────────────────────────────────────

const INITIAL_CATEGORIES: Category[] = [
  { id: '1', emoji: '🏆', label: 'Donations', spent: 403.71, budget: 403.71, color: '#f97316', isRecurring: true },
  {
    id: '2', emoji: '🍔', label: 'Food', spent: 155.55, budget: 600.00, color: '#eab308',
    subcategories: [
      { id: '2-1', emoji: '🍽️', label: 'Restaurants', spent: 80.00,  budget: 200.00, color: '#eab308' },
      { id: '2-2', emoji: '🛒', label: 'Groceries',   spent: 60.00,  budget: 300.00, color: '#eab308' },
      { id: '2-3', emoji: '🥡', label: 'Take Away',   spent: 15.55,  budget: 100.00, color: '#eab308' },
    ],
  },
  { id: '3', emoji: '🏋️', label: 'Gym', spent: 115.24, budget: 115.24, color: '#22c55e' },
  { id: '4', emoji: '🎆', label: 'Dates', spent: 85.00, budget: 200.00, color: '#f043ca' },
  { id: '5', emoji: '🚗', label: 'Gas & Tolls', spent: 55.73, budget: 300.00, color: '#2dd4bf' },
  { id: '6', emoji: '💳', label: 'Subscriptions', spent: 27.00, budget: 27.00, color: '#22c55e', isRecurring: true },
  { id: '7', emoji: '🎋', label: 'Fun', spent: 0.00, budget: 200.00, color: '#6366f1' },
  { id: '8', emoji: '🎁', label: 'Gifts', spent: 0.00, budget: 100.00, color: '#ec4899' },
  { id: '9', emoji: '🎮', label: 'Hangout', spent: 0.00, budget: 100.00, color: '#3b82f6' },
  { id: '10', emoji: '🕹️', label: 'Miscellaneous', spent: 0.00, budget: 100.00, color: '#4e617d' },
  { id: '11', emoji: '✂️', label: 'Personal Care', spent: 0.00, budget: 44.57, color: '#4e617d' },
  { id: '12', emoji: '💼', label: 'Work Expenses', spent: 0.00, budget: 14.20, color: '#4e617d' },
  { id: '13', emoji: '☂️', label: 'Insurance', spent: 0.00, budget: 0.00, color: '#4e617d' },
  { id: '14', emoji: '🏖️', label: 'Travel & Vacation', spent: 0.00, budget: 0.00, color: '#4e617d' },
];

const INITIAL_INCOME_CATEGORIES: Category[] = [
  {
    id: 'inc-1',
    emoji: '💼',
    label: 'Salary',
    spent: 2450.00,
    budget: 3200.00,
    color: '#22c55e',
    categoryType: 'INCOME',
    subcategories: [
      { id: 'inc-1-1', emoji: '🏢', label: 'Main Job', spent: 2250.00, budget: 2800.00, color: '#22c55e' },
      { id: 'inc-1-2', emoji: '🎯', label: 'Bonus', spent: 200.00, budget: 400.00, color: '#16a34a' },
    ],
  },
  { id: 'inc-2', emoji: '🧑‍💻', label: 'Freelance', spent: 610.00, budget: 900.00, color: '#2dd4bf', categoryType: 'INCOME' },
  { id: 'inc-3', emoji: '📈', label: 'Investments', spent: 180.00, budget: 450.00, color: '#3b82f6', categoryType: 'INCOME' },
  { id: 'inc-4', emoji: '🏠', label: 'Rental Income', spent: 700.00, budget: 700.00, color: '#6366f1', categoryType: 'INCOME' },
];

/** Build the 36-month grid template anchored to the current calendar date */
function buildMonthGrid(): Array<{ year: number; month: number; monthLetter: string; label: string }> {
  const now = new Date();
  return Array.from({ length: 36 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (35 - i), 1);
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1, // 1-12
      monthLetter: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d)[0],
      label: new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(d),
    };
  });
}

/** 36-month history of the given categories added together, anchored to this month. */
function monthlySpendOf(cats: Category[]) {
  const historyMap = new Map<string, number>();
  for (const cat of cats) {
    for (const h of cat.monthlyHistory ?? []) {
      const key = `${h.year}-${h.month}`;
      historyMap.set(key, (historyMap.get(key) ?? 0) + h.spent);
    }
  }
  return buildMonthGrid().map((m) => ({
    month: m.monthLetter,
    year: m.year,
    spent: historyMap.get(`${m.year}-${m.month}`) ?? 0,
    label: m.label,
  }));
}

const MOCK_TRANSACTIONS = [
  { id: 't1', date: 'Oct 22', merchant: 'Banana Republic', amount: 69.99, category: 'Dates', account: 'Chase Sapphire', income: false },
  { id: 't2', date: 'Oct 13', merchant: 'Uber', amount: 22.80, category: 'Food', account: 'Freedom Unlimited®', income: false },
  { id: 't3', date: 'Oct 10', merchant: 'Flywheel', amount: 115.99, category: 'Gym', account: 'Chase Sapphire', income: false },
  { id: 't4', date: 'Oct 8', merchant: 'H&M', amount: 37.77, category: 'Fun', account: 'SoFi Checking', income: false },
  { id: 't5', date: 'Oct 7', merchant: 'Uniqlo', amount: 94.30, category: 'Dates', account: 'Freedom Unlimited®', income: false },
  { id: 't6', date: 'Sep 30', merchant: 'CVS', amount: 14.20, category: 'Donations', account: 'SoFi Checking', income: false },
  { id: 't7', date: 'Sep 25', merchant: 'Equity Zenith', amount: 2400.00, category: 'Income', account: 'SoFi Savings', income: true },
  { id: 't8', date: 'Nov 5', merchant: 'Chipotle', amount: 14.50, category: 'Food', account: 'Freedom Unlimited®', income: false },
  { id: 't9', date: 'Nov 4', merchant: 'Gas Station', amount: 55.73, category: 'Gas & Tolls', account: 'Chase Sapphire', income: false },
];

function mapApiCategoryToUi(category: Awaited<ReturnType<typeof categoryService.getCategory>>): Category {
  return {
    id: category.id,
    label: category.name,
    emoji: category.emoji || '',
    spent: category.spent || 0,
    budget: category.budget || 0,
    color: category.colorClass || category.color || '#4e617d',
    isRecurring: category.recurring === true,
    categoryType: category.type,
    outcome: category.outcome,
    merchants: category.merchants,
    monthlyHistory: category.monthlyHistory,
    createdAt: category.createdAt,
    subcategories: (category.subcategories ?? []).map((subcategory) => ({
      id: subcategory.id,
      label: subcategory.name,
      emoji: subcategory.emoji || '',
      color: subcategory.colorClass || subcategory.color || '#4e617d',
      isRecurring: subcategory.recurring === true,
      categoryType: subcategory.type,
      budget: subcategory.budget || 0,
      spent: subcategory.spent || 0,
      outcome: subcategory.outcome,
      merchants: subcategory.merchants,
      monthlyHistory: subcategory.monthlyHistory,
      createdAt: subcategory.createdAt,
    })),
  };
}

export default function Categories() {
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const [categories, setCategories] = useState<Category[]>([]);
  const [incomeCategories, setIncomeCategories] = useState<Category[]>([]);
  const [activeOverviewSection, setActiveOverviewSection] = useState<'expense' | 'income'>('expense');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isInlineEditMode, setIsInlineEditMode] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [freshCategoryIds, setFreshCategoryIds] = useState<string[]>([]);

  const { setOnEditCategory, setOnDeleteCategory, setOnAddCategory, setOnToggleCategoryInlineEdit, setIsCategoryEditing, setIsCategoryInlineEditMode } = useHeaderSetters();

  const colorsRepairedFor = useRef<string | null>(null);

  const refreshCategories = async (environmentId: string) => {
    const data = await categoryService.listCategorySummaries(environmentId);
    let mapped = data.map(mapApiCategoryToUi);

    // Once per workspace and session: no two top-level categories may share a
    // colour. The oldest keeps its colour, the others get a free one, saved
    // with an update that sends only the colour (name, budget etc. untouched).
    if (colorsRepairedFor.current !== environmentId) {
      colorsRepairedFor.current = environmentId;
      const fixed = uniqueCategoryColors(mapped);
      const changes = mapped.filter((c) => fixed.get(c.id) !== normalizeColor(c.color));
      if (changes.length > 0) {
        const saved = await Promise.allSettled(changes.map((c) =>
          categoryService.updateCategory(environmentId, c.id, { colorClass: fixed.get(c.id) }).then(() => c.id)));
        const ok = new Set(saved.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])));
        mapped = mapped.map((c) => (ok.has(c.id) ? { ...c, color: fixed.get(c.id) ?? c.color } : c));
      }
    }

    setCategories(mapped.filter((category) => category.categoryType !== 'INCOME'));
    setIncomeCategories(mapped.filter((category) => category.categoryType === 'INCOME'));
  };

  // Fetch categories from API on mount
  useEffect(() => {
    if (!currentEnvironmentId) return;
    
    const fetchCategories = async () => {
      try {
        setLoading(true);
        setError(null);
        setNotice(null);
        await refreshCategories(currentEnvironmentId);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
        setError('Failed to load categories');
        setCategories([]);
        setIncomeCategories([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, [currentEnvironmentId]);

  // Sync editing state to context so Header knows the label
  useEffect(() => {
    setIsCategoryEditing(isEditing);
  }, [isEditing, setIsCategoryEditing]);

  useEffect(() => {
    setIsCategoryInlineEditMode(isInlineEditMode);
  }, [isInlineEditMode, setIsCategoryInlineEditMode]);

  // Use a ref for isEditing to keep the registration effect stable
  const isEditingRef = useRef(isEditing);
  useEffect(() => {
    isEditingRef.current = isEditing;
  }, [isEditing]);

  // Register global header actions
  useEffect(() => {
    setOnEditCategory(() => {
      if (isEditingRef.current) {
        setSaveTrigger(prev => prev + 1);
      } else {
        setIsEditing(true);
      }
    });

    setOnAddCategory(() => setIsModalOpen(true));
    setOnToggleCategoryInlineEdit(() => setIsInlineEditMode(prev => !prev));

    return () => {
      setOnEditCategory(undefined);
      setOnDeleteCategory(undefined);
      setOnAddCategory(undefined);
      setOnToggleCategoryInlineEdit(undefined);
    };
  }, [setOnEditCategory, setOnDeleteCategory, setOnAddCategory, setOnToggleCategoryInlineEdit]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      setIsCategoryEditing(false);
      setIsCategoryInlineEditMode(false);
    };
  }, [setIsCategoryEditing, setIsCategoryInlineEditMode]);

  const selectedCategory: Category | null = (() => {
    if (!selectedCategoryId) return null;
    const top = categories.find(c => c.id === selectedCategoryId);
    if (top) return top;
    for (const cat of categories) {
      const sub = cat.subcategories?.find(s => s.id === selectedCategoryId);
      if (sub) return { ...sub, categoryType: 'EXPENSE' } as Category;
    }
    const incomeTop = incomeCategories.find(c => c.id === selectedCategoryId);
    if (incomeTop) return incomeTop;
    for (const cat of incomeCategories) {
      const sub = cat.subcategories?.find(s => s.id === selectedCategoryId);
      if (sub) return { ...sub, categoryType: 'INCOME' } as Category;
    }
    return null;
  })();

  useEffect(() => {
    if (!selectedCategory) {
      setOnDeleteCategory(undefined);
      return;
    }

    setOnDeleteCategory(() => {
      void handleDeleteCategory(selectedCategory);
    });

    return () => {
      setOnDeleteCategory(undefined);
    };
  }, [selectedCategory, setOnDeleteCategory]);
  // Colour → category name, for every top-level category: the colour pickers block these.
  const takenColors = new Map<string, string>();
  [...categories, ...incomeCategories].forEach((c) => { if (c.color) takenColors.set(normalizeColor(c.color), c.label); });
  const totalBudget = categories.reduce((sum, c) => sum + c.budget, 0);
  const totalSpent = categories.reduce((sum, c) => sum + c.spent, 0);
  const incomeTotalTarget = incomeCategories.reduce((sum, c) => sum + c.budget, 0);
  const incomeTotalEarned = incomeCategories.reduce((sum, c) => sum + c.spent, 0);
  const overviewCategories = activeOverviewSection === 'income' ? incomeCategories : categories;
  const overviewTotalAmount = activeOverviewSection === 'income' ? incomeTotalEarned : totalSpent;
  const overviewTotalTarget = activeOverviewSection === 'income' ? incomeTotalTarget : totalBudget;

  /** 36-month bar chart data — always anchored to the current calendar date */
  const monthlySpend = useMemo(() => {
    const grid = buildMonthGrid();
    const historyMap = new Map<string, number>();

    if (selectedCategory) {
      // Single category: use its own monthly history
      for (const h of selectedCategory.monthlyHistory ?? []) {
        historyMap.set(`${h.year}-${h.month}`, h.spent);
      }
    } else {
      // Overview: aggregate all visible categories
      for (const cat of overviewCategories) {
        for (const h of cat.monthlyHistory ?? []) {
          const key = `${h.year}-${h.month}`;
          historyMap.set(key, (historyMap.get(key) ?? 0) + h.spent);
        }
      }
    }

    return grid.map((m) => ({
      month: m.monthLetter,
      year: m.year,
      spent: historyMap.get(`${m.year}-${m.month}`) ?? 0,
      label: m.label,
    }));
  }, [selectedCategory, overviewCategories]);

  const recomputeParent = (category: Category): Category => {
    if (!category.subcategories || category.subcategories.length === 0) return category;
    const budget = category.subcategories.reduce((sum, s) => sum + s.budget, 0);
    const spent = category.subcategories.reduce((sum, s) => sum + s.spent, 0);
    return { ...category, budget, spent };
  };

  const roundToCents = (value: number): number => Math.round(Math.max(0, value) * 100) / 100;

  const scaleSubcategoryBudgets = (subcategories: SubCategory[], parentBudget: number): SubCategory[] => {
    if (subcategories.length === 0) return subcategories;

    const safeParentBudget = roundToCents(parentBudget);
    const currentTotal = subcategories.reduce((sum, sub) => sum + Math.max(0, sub.budget), 0);

    if (currentTotal <= 0) {
      return subcategories.map((sub) => ({ ...sub, budget: 0 }));
    }

    let consumed = 0;
    return subcategories.map((sub, idx) => {
      if (idx === subcategories.length - 1) {
        return { ...sub, budget: roundToCents(safeParentBudget - consumed) };
      }

      const scaled = roundToCents((Math.max(0, sub.budget) / currentTotal) * safeParentBudget);
      consumed += scaled;
      return { ...sub, budget: scaled };
    });
  };

  const applyCategoryUpdateLocally = (list: Category[], updated: Category): Category[] => {
    return list.map((item) => {
      if (item.id === updated.id) {
        const nextBudget = roundToCents(updated.budget);
        const nextSubcategories = item.subcategories && item.subcategories.length > 0
          ? scaleSubcategoryBudgets(item.subcategories, nextBudget)
          : item.subcategories;
        return {
          ...item,
          label: updated.label,
          emoji: updated.emoji,
          color: updated.color,
          budget: nextBudget,
          categoryType: updated.categoryType ?? item.categoryType,
          subcategories: nextSubcategories,
        };
      }

      if (!item.subcategories || item.subcategories.length === 0) {
        return item;
      }

      const hasSubMatch = item.subcategories.some((sub) => sub.id === updated.id);
      if (!hasSubMatch) {
        return item;
      }

      const nextBudget = roundToCents(updated.budget);
      const nextSubs = item.subcategories.map((sub) =>
        sub.id === updated.id
          ? {
              ...sub,
              label: updated.label,
              emoji: updated.emoji,
              color: updated.color,
              budget: nextBudget,
            }
          : sub
      );

      const spent = nextSubs.reduce((sum, sub) => sum + sub.spent, 0);
      const childBudget = nextSubs.reduce((sum, sub) => sum + Math.max(0, sub.budget), 0);
      return {
        ...item,
        subcategories: nextSubs,
        spent,
        budget: roundToCents(Math.max(item.budget, childBudget)),
      };
    });
  };

  const handleSaveCategory = (updated: Category) => {
    if (!currentEnvironmentId) return;

    const existing = categories.find((c) => c.id === updated.id)
      || incomeCategories.find((c) => c.id === updated.id)
      || categories.flatMap((c) => c.subcategories ?? []).find((s) => s.id === updated.id)
      || incomeCategories.flatMap((c) => c.subcategories ?? []).find((s) => s.id === updated.id);

    if (!existing) {
      setIsEditing(false);
      return;
    }

    categoryService.updateCategory(currentEnvironmentId, updated.id, {
      name: updated.label,
      emoji: updated.emoji,
      colorClass: updated.color,
      type: updated.categoryType,
      budget: updated.budget,
    }).then(() => {
      setCategories((prev) => applyCategoryUpdateLocally(prev, updated));
      setIncomeCategories((prev) => applyCategoryUpdateLocally(prev, updated));
      setIsEditing(false);
    }).catch((err) => {
      console.error('Failed to update category:', err);
      setError('Failed to update category');
      void refreshCategories(currentEnvironmentId);
    });
  };

  const handleDeleteCategory = async (category: Category) => {
    if (!currentEnvironmentId) return;

    const confirmed = await confirmDialog({ title: `Delete "${category.label}"?`, message: 'If it already has transactions, it is archived instead, so your history keeps it.' });
    if (!confirmed) return;

    try {
      setError(null);
      const result = await categoryService.deleteCategory(currentEnvironmentId, category.id);
      await refreshCategories(currentEnvironmentId);
      // Deleting a subcategory from its parent's sheet keeps the parent open.
      setSelectedCategoryId((current) => (current === category.id ? null : current));
      setIsEditing(false);
      setNotice(result.outcome === 'DEACTIVATED'
        ? 'Category was archived because it has existing transaction or budget history.'
        : 'Category was permanently deleted.');
    } catch (err) {
      console.error('Failed to delete category:', err);
      setError('Failed to delete category');
    }
  };

  const handleCreateSubcategory = async (parentId: string, payload: Omit<SubCategory, 'id' | 'spent'>) => {
    if (!currentEnvironmentId) return;

    const parent = categories.find((c) => c.id === parentId) || incomeCategories.find((c) => c.id === parentId);
    const parentType = parent?.categoryType === 'INCOME' ? 'INCOME' : 'EXPENSE';

    try {
      const created = await categoryService.createSubcategory(currentEnvironmentId, parentId, {
        name: payload.label,
        type: parentType,
        emoji: payload.emoji,
        colorClass: payload.color,
        recurring: false,
      });
      setFreshCategoryIds((prev) => [created.id, ...prev.filter((id) => id !== created.id)]);
      await refreshCategories(currentEnvironmentId);
    } catch (err) {
      console.error('Failed to create subcategory:', err);
      setError('Failed to create subcategory');
    }
  };

  const handleUpdateSubcategory = async (
    parentId: string,
    subId: string,
    payload: Partial<Pick<SubCategory, 'label' | 'budget' | 'emoji' | 'color'>>
  ) => {
    if (!currentEnvironmentId) return;

    const parent = categories.find((c) => c.id === parentId) || incomeCategories.find((c) => c.id === parentId);
    const parentType = parent?.categoryType === 'INCOME' ? 'INCOME' : 'EXPENSE';
    if (!parent) return;

    const existingSubcategory = (parent.subcategories ?? []).find((sub) => sub.id === subId);
    if (!existingSubcategory) return;

    const nextBudget = typeof payload.budget === 'number'
      ? roundToCents(payload.budget)
      : existingSubcategory.budget;

    const updatedSubcategory: Category = {
      ...existingSubcategory,
      label: payload.label ?? existingSubcategory.label,
      emoji: payload.emoji ?? existingSubcategory.emoji,
      color: payload.color ?? existingSubcategory.color,
      budget: nextBudget,
      categoryType: parentType,
    } as Category;

    try {
      await categoryService.updateSubcategory(currentEnvironmentId, subId, {
        name: payload.label,
        emoji: payload.emoji,
        colorClass: payload.color,
        type: parentType,
        budget: nextBudget,
      });

      setCategories((prev) => applyCategoryUpdateLocally(prev, updatedSubcategory));
      setIncomeCategories((prev) => applyCategoryUpdateLocally(prev, updatedSubcategory));
    } catch (err) {
      console.error('Failed to update subcategory:', err);
      setError('Failed to update subcategory');
      await refreshCategories(currentEnvironmentId);
    }
  };

  const handleSaveNewCategory = async (data: any) => {
    if (!currentEnvironmentId) return;
    try {
      const newCat = await categoryService.createCategory(currentEnvironmentId, {
        name: data.label,
        type: data.categoryType || (activeOverviewSection === 'income' ? 'INCOME' : 'EXPENSE'),
        emoji: data.emoji,
        colorClass: data.color,
        recurring: data.recurring === true,
        budget: typeof data.budget === 'number' ? data.budget : 0,
      });

      const mapped = mapApiCategoryToUi(newCat);
      setFreshCategoryIds((prev) => [mapped.id, ...prev.filter((id) => id !== mapped.id)]);
      if (mapped.categoryType === 'INCOME') {
        setIncomeCategories(prev => [...prev, mapped]);
      } else {
        setCategories(prev => [...prev, mapped]);
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Failed to create category:', err);
      setError('Failed to create category');
    }
  };

  const handleRowDoubleClickToggleInlineEdit = () => {
    setIsInlineEditMode((prev) => !prev);
  };

  // Phones: the list stays on screen and a category opens in a bottom sheet.
  const isMobile = useMediaQuery('(max-width: 767px)');

  useEffect(() => {
    const handleResize = () => setNotice(null); // Just a dummy to trigger re-renders if needed, but better to use useMediaQuery or just classes
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="flex-1 flex overflow-hidden font-manrope bg-[#010810] relative text-white">
      {loading && (
        <div className="absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-dark-neutral-border bg-dark-neutral-surface px-4 py-2 text-[12px] font-bold text-white/80">
          Loading categories...
        </div>
      )}
      {error && (
        <div className="absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#ef4444]/25 bg-[#3b1014]/95 px-4 py-2 text-[12px] font-bold text-[#fecaca]">
          {error}
        </div>
      )}
      {!error && notice && (
        <div className="absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-dark-neutral-border bg-dark-neutral-surface px-4 py-2 text-[12px] font-bold text-[#bfdbfe]">
          {notice}
        </div>
      )}
      
      {/* ── FEED PANEL ── */}
      <div className={`
        flex-1 flex flex-col overflow-hidden transition-all duration-500
        ${selectedCategoryId && !isMobile ? 'hidden md:flex' : 'flex'}
        md:w-1/2
      `}>
        <CategoriesList 
          categories={categories}
          incomeCategories={incomeCategories}
          selectedCategoryId={selectedCategoryId}
          onSelect={setSelectedCategoryId}
          onSectionFocus={setActiveOverviewSection}
          activeSection={activeOverviewSection}
          onEdit={() => {}} // Legacy prop
          onToggleInlineEditMode={handleRowDoubleClickToggleInlineEdit}
          isEditMode={isInlineEditMode}
          onCreateSubcategory={handleCreateSubcategory}
          onUpdateSubcategory={handleUpdateSubcategory}
          totalSpent={totalSpent}
          totalBudget={totalBudget}
          currencyCode={currentEnvironment?.baseCurrency ?? 'PLN'}
          freshIds={freshCategoryIds}
        />
      </div>

      {isMobile && selectedCategory && (
        <CategoryDetailSheet
          key={selectedCategory.id}
          takenColors={takenColors}
          category={selectedCategory}
          currencyCode={currentEnvironment?.baseCurrency ?? 'PLN'}
          monthlyFor={(cat) => monthlySpendOf([cat])}
          onSave={handleSaveCategory}
          onDelete={(cat) => { void handleDeleteCategory(cat); }}
          onClose={() => {
            setIsEditing(false);
            setSelectedCategoryId(null);
          }}
        />
      )}

      {!isMobile && <>
      <PanelDivider className="hidden md:block" />

      {/* ── DETAIL PANEL ── */}
      <div className={`
        flex-1 flex flex-col overflow-hidden bg-[#020914]/30 pt-3 md:pt-0 pb-24 md:pb-0
        ${!selectedCategoryId ? 'hidden md:flex' : 'flex'}
        md:w-1/2
      `}>
        <CategorySheet 
          takenColors={takenColors}
          category={selectedCategory}
          monthlySpend={monthlySpend}
          totalSpent={overviewTotalAmount}
          categories={overviewCategories}
          overviewType={activeOverviewSection}
          overviewTarget={overviewTotalTarget}
          onSave={handleSaveCategory}
          isEditing={isEditing}
          saveTrigger={saveTrigger}
          currencyCode={currentEnvironment?.baseCurrency ?? 'PLN'}
          onClose={() => {
            setIsEditing(false);
            setSelectedCategoryId(null);
          }}
          onToggleEdit={() => {
            if (isEditing) {
              setSaveTrigger((prev) => prev + 1);
            } else {
              setIsEditing(true);
            }
          }}
          onDelete={selectedCategory ? () => { void handleDeleteCategory(selectedCategory); } : undefined}
        />
        {selectedCategoryId && (
          <div className="md:hidden fixed left-0 right-0 bottom-0 z-[110] border-t border-white/5 bg-[#050b14]/95 backdrop-blur-sm pb-[max(env(safe-area-inset-bottom),16px)] pt-3 px-4 grid grid-cols-3 items-center">
            <div />
            <div className="flex justify-center">
              <span className="text-[13px] font-bold tracking-wide text-white whitespace-nowrap">Category detail</span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setSelectedCategoryId(null);
                }}
                aria-label="Back to categories"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#101a2b] border border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.18)] text-[14px] font-semibold text-[#8a94a6] hover:text-white hover:bg-[#18243a] active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[18px] leading-none">arrow_back</span>
                <span>Back</span>
              </button>
            </div>
          </div>
        )}
      </div>
      </>}

      <TransactionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        title="New Category"
        mobileMode="sheet"
      >
        <CategoryForm 
          onSave={handleSaveNewCategory} 
          defaultType={activeOverviewSection === 'income' ? 'INCOME' : 'EXPENSE'}
          onCancel={() => setIsModalOpen(false)}
          currencyCode={currentEnvironment?.baseCurrency ?? 'PLN'}
        />
      </TransactionModal>
    </div>
  );
}
