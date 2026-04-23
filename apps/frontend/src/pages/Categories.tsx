import { useState, useEffect, useRef } from 'react';
import PanelDivider from '../components/PanelDivider';
import CategoriesList, { type Category, type SubCategory } from '../components/Categories/CategoriesList';
import CategorySheet from '../components/Categories/CategorySheet';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import SectionHeader from '../components/SectionHeader';
import TransactionModal from '../components/Transactions/TransactionModal';
import CategoryForm from '../components/Categories/CategoryForm';
import categoryService from '../api/categoryService';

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

const MONTHLY_SPEND = [
  // Year 1
  { month: 'J', spent: 40 }, { month: 'F', spent: 45 }, { month: 'M', spent: 50 }, { month: 'A', spent: 40 }, 
  { month: 'M', spent: 55 }, { month: 'J', spent: 30 }, { month: 'J', spent: 45 }, { month: 'A', spent: 50 }, 
  { month: 'S', spent: 40 }, { month: 'O', spent: 45 }, { month: 'N', spent: 160 }, { month: 'D', spent: 280 }, 
  // Year 2
  { month: 'J', spent: 60 }, { month: 'F', spent: 110 }, { month: 'M', spent: 450 }, { month: 'A', spent: 700 }, 
  { month: 'M', spent: 380 }, { month: 'J', spent: 140 }, { month: 'J', spent: 950 }, { month: 'A', spent: 190 }, 
  { month: 'S', spent: 70 }, { month: 'O', spent: 140 }, { month: 'N', spent: 320 }, { month: 'D', spent: 110 }, 
  // Year 3
  { month: 'J', spent: 50 }, { month: 'F', spent: 130 }, { month: 'M', spent: 40 }, { month: 'A', spent: 60 }, 
  { month: 'M', spent: 70 }, { month: 'J', spent: 650 }, { month: 'J', spent: 320 }, { month: 'A', spent: 410 }, 
  { month: 'S', spent: 720 }, { month: 'O', spent: 480 }, { month: 'N', spent: 100 }, { month: 'D', spent: 40 },
];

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
    subcategories: (category.subcategories ?? []).map((subcategory) => ({
      id: subcategory.id,
      label: subcategory.name,
      emoji: subcategory.emoji || '',
      color: subcategory.colorClass || subcategory.color || '#4e617d',
      isRecurring: subcategory.recurring === true,
      categoryType: subcategory.type,
      budget: subcategory.budget || 0,
      spent: subcategory.spent || 0,
    })),
  };
}

export default function Categories() {
  const { currentEnvironmentId } = useEnvironment();
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [incomeCategories, setIncomeCategories] = useState<Category[]>(INITIAL_INCOME_CATEGORIES);
  const [activeOverviewSection, setActiveOverviewSection] = useState<'expense' | 'income'>('expense');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isInlineEditMode, setIsInlineEditMode] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { setOnEditCategory, setOnAddCategory, setOnToggleCategoryInlineEdit, setIsCategoryEditing, setIsCategoryInlineEditMode } = useHeaderSetters();

  // Fetch categories from API on mount
  useEffect(() => {
    if (!currentEnvironmentId) return;
    
    const fetchCategories = async () => {
      try {
        setLoading(true);
        setError(null);
        setNotice(null);
        const data = await categoryService.listCategories(currentEnvironmentId);
        setCategories(data.map(mapApiCategoryToUi).filter((category) => category.categoryType !== 'INCOME'));
      } catch (err) {
        console.error('Failed to fetch categories:', err);
        setError('Failed to load categories');
        // Fall back to initial categories on error
        setCategories(INITIAL_CATEGORIES);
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
      setOnAddCategory(undefined);
      setOnToggleCategoryInlineEdit(undefined);
    };
  }, [setOnEditCategory, setOnAddCategory, setOnToggleCategoryInlineEdit]);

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
  const totalBudget = categories.reduce((sum, c) => sum + c.budget, 0);
  const totalSpent = categories.reduce((sum, c) => sum + c.spent, 0);
  const incomeTotalTarget = incomeCategories.reduce((sum, c) => sum + c.budget, 0);
  const incomeTotalEarned = incomeCategories.reduce((sum, c) => sum + c.spent, 0);
  const overviewCategories = activeOverviewSection === 'income' ? incomeCategories : categories;
  const overviewTotalAmount = activeOverviewSection === 'income' ? incomeTotalEarned : totalSpent;
  const overviewTotalTarget = activeOverviewSection === 'income' ? incomeTotalTarget : totalBudget;

  const recomputeParent = (category: Category): Category => {
    if (!category.subcategories || category.subcategories.length === 0) return category;
    const budget = category.subcategories.reduce((sum, s) => sum + s.budget, 0);
    const spent = category.subcategories.reduce((sum, s) => sum + s.spent, 0);
    return { ...category, budget, spent };
  };

  const handleSaveCategory = (updated: Category) => {
    const isIncomeTop = incomeCategories.some(c => c.id === updated.id);
    const isIncomeSub = incomeCategories.some(c => c.subcategories?.some(s => s.id === updated.id));

    if (isIncomeTop || isIncomeSub) {
      setIncomeCategories(prev => prev.map(c => {
        if (c.id === updated.id) return recomputeParent(updated);
        if (c.subcategories?.some(s => s.id === updated.id)) {
          return recomputeParent({ ...c, subcategories: c.subcategories.map(s => s.id === updated.id ? { ...updated } : s) });
        }
        return c;
      }));
      setIsEditing(false);
      return;
    }

    setCategories(prev => prev.map(c => {
      if (c.id === updated.id) return recomputeParent(updated);
      if (c.subcategories?.some(s => s.id === updated.id)) {
        return recomputeParent({ ...c, subcategories: c.subcategories.map(s => s.id === updated.id ? { ...updated } : s) });
      }
      return c;
    }));
    setIsEditing(false);
  };

  const handleDeleteCategory = async (category: Category) => {
    const isIncomeTop = incomeCategories.some(c => c.id === category.id);
    const incomeParent = incomeCategories.find(c => c.subcategories?.some(s => s.id === category.id));

    if (isIncomeTop || incomeParent) {
      setIncomeCategories(prev => prev
        .filter(c => c.id !== category.id)
        .map(c => {
          if (!c.subcategories) return c;
          return recomputeParent({
            ...c,
            subcategories: c.subcategories.filter(s => s.id !== category.id),
          });
        }));
      setSelectedCategoryId(null);
      setIsEditing(false);
      setNotice('Mock income category removed locally (not persisted).');
      return;
    }

    if (!currentEnvironmentId) return;

    const confirmed = window.confirm(`Delete "${category.label}"? Used categories will be archived instead of permanently removed.`);
    if (!confirmed) return;

    try {
      setError(null);
      const result = await categoryService.deleteCategory(currentEnvironmentId, category.id);
      const data = await categoryService.listCategories(currentEnvironmentId);
      setCategories(data.map(mapApiCategoryToUi));
      setSelectedCategoryId(null);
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
    const isIncomeParent = incomeCategories.some(c => c.id === parentId);

    if (isIncomeParent) {
      const nextSub: SubCategory = {
        id: `inc-sub-${Date.now()}`,
        label: payload.label,
        emoji: payload.emoji,
        color: payload.color,
        budget: payload.budget,
        spent: 0,
      };

      setIncomeCategories(prev => prev.map(cat => {
        if (cat.id !== parentId) return cat;
        return recomputeParent({
          ...cat,
          subcategories: [...(cat.subcategories ?? []), nextSub],
        });
      }));
      return;
    }

    if (!currentEnvironmentId) return;
    try {
      const newSub = await categoryService.createSubcategory(currentEnvironmentId, parentId, {
        name: payload.label,
        type: 'EXPENSE',
        emoji: payload.emoji,
        colorClass: payload.color,
        recurring: false,
      });
      const nextSub: SubCategory = {
        id: newSub.id,
        label: newSub.name,
        emoji: newSub.emoji || '',
        color: newSub.colorClass || '#000000',
        isRecurring: newSub.recurring === true,
        budget: 0,
        spent: 0,
      };

      setCategories(prev => prev.map(cat => {
        if (cat.id !== parentId) return cat;
        return recomputeParent({
          ...cat,
          subcategories: [...(cat.subcategories ?? []), nextSub],
        });
      }));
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
    const isIncomeParent = incomeCategories.some(c => c.id === parentId);

    if (isIncomeParent) {
      setIncomeCategories(prev => prev.map(cat => {
        if (cat.id !== parentId || !cat.subcategories) return cat;
        return recomputeParent({
          ...cat,
          subcategories: cat.subcategories.map(sub =>
            sub.id === subId ? { ...sub, ...payload } : sub
          ),
        });
      }));
      return;
    }

    if (!currentEnvironmentId) return;
    try {
      await categoryService.updateSubcategory(currentEnvironmentId, subId, {
        name: payload.label,
        emoji: payload.emoji,
        colorClass: payload.color,
      });
      setCategories(prev => prev.map(cat => {
        if (cat.id !== parentId || !cat.subcategories) return cat;
        return recomputeParent({
          ...cat,
          subcategories: cat.subcategories.map(sub =>
            sub.id === subId ? { ...sub, ...payload } : sub
          ),
        });
      }));
    } catch (err) {
      console.error('Failed to update subcategory:', err);
      setError('Failed to update subcategory');
    }
  };

  const handleSaveNewCategory = async (data: any) => {
    if (!currentEnvironmentId) return;
    try {
      const newCat = await categoryService.createCategory(currentEnvironmentId, {
        name: data.label,
        type: 'EXPENSE',
        emoji: data.emoji,
        colorClass: data.color,
        recurring: data.recurring === true,
      });
      setCategories(prev => [...prev, mapApiCategoryToUi(newCat)]);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Failed to create category:', err);
      setError('Failed to create category');
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden font-manrope bg-[#010810] relative text-white">
      {loading && (
        <div className="absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/10 bg-[#0d1b32]/95 px-4 py-2 text-[12px] font-bold text-white/80">
          Loading categories...
        </div>
      )}
      {error && (
        <div className="absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#ef4444]/25 bg-[#3b1014]/95 px-4 py-2 text-[12px] font-bold text-[#fecaca]">
          {error}
        </div>
      )}
      {!error && notice && (
        <div className="absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#5b96f1]/25 bg-[#0d1b32]/95 px-4 py-2 text-[12px] font-bold text-[#bfdbfe]">
          {notice}
        </div>
      )}
      
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        <CategoriesList 
          categories={categories}
          incomeCategories={incomeCategories}
          selectedCategoryId={selectedCategoryId}
          onSelect={setSelectedCategoryId}
          onSectionFocus={setActiveOverviewSection}
          onEdit={() => {}} // Legacy prop
          isEditMode={isInlineEditMode}
          onCreateSubcategory={handleCreateSubcategory}
          onUpdateSubcategory={handleUpdateSubcategory}
          totalSpent={totalSpent}
          totalBudget={totalBudget}
        />
      </div>

      <PanelDivider />

      {/* ── RIGHT PANEL: Detail (flex-1) ── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30 pt-10">
        
        <CategorySheet 
          category={selectedCategory}
          monthlySpend={MONTHLY_SPEND}
          transactions={MOCK_TRANSACTIONS}
          totalSpent={overviewTotalAmount}
          categories={overviewCategories}
          overviewType={activeOverviewSection}
          overviewTarget={overviewTotalTarget}
          onSave={handleSaveCategory}
          onDelete={handleDeleteCategory}
          isEditing={isEditing}
          saveTrigger={saveTrigger}
        />
      </div>

      <TransactionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        title="New Category"
      >
        <CategoryForm 
          onSave={handleSaveNewCategory} 
          onCancel={() => setIsModalOpen(false)}
        />
      </TransactionModal>
    </div>
  );
}
