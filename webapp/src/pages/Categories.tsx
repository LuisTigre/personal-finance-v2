import { useState, useEffect, useRef } from 'react';
import PanelDivider from '../components/PanelDivider';
import CategoriesList, { type Category } from '../components/Categories/CategoriesList';
import CategorySheet from '../components/Categories/CategorySheet';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import SectionHeader from '../components/SectionHeader';
import TransactionModal from '../components/Transactions/TransactionModal';
import CategoryForm from '../components/Categories/CategoryForm';

// ─── Constants & Types ────────────────────────────────────────────────────────

const INITIAL_CATEGORIES: Category[] = [
  { id: '1', emoji: '🏆', label: 'Donations', spent: 403.71, budget: 403.71, color: '#f97316' },
  { id: '2', emoji: '🍔', label: 'Food', spent: 155.55, budget: 600.00, color: '#eab308' },
  { id: '3', emoji: '🏋️', label: 'Gym', spent: 115.24, budget: 115.24, color: '#22c55e' },
  { id: '4', emoji: '🎆', label: 'Dates', spent: 85.00, budget: 200.00, color: '#f043ca' },
  { id: '5', emoji: '🚗', label: 'Gas & Tolls', spent: 55.73, budget: 300.00, color: '#2dd4bf' },
  { id: '6', emoji: '💳', label: 'Subscriptions', spent: 27.00, budget: 27.00, color: '#22c55e' },
  { id: '7', emoji: '🎋', label: 'Fun', spent: 0.00, budget: 200.00, color: '#6366f1' },
  { id: '8', emoji: '🎁', label: 'Gifts', spent: 0.00, budget: 100.00, color: '#ec4899' },
  { id: '9', emoji: '🎮', label: 'Hangout', spent: 0.00, budget: 100.00, color: '#3b82f6' },
  { id: '10', emoji: '🕹️', label: 'Miscellaneous', spent: 0.00, budget: 100.00, color: '#4e617d' },
  { id: '11', emoji: '✂️', label: 'Personal Care', spent: 0.00, budget: 44.57, color: '#4e617d' },
  { id: '12', emoji: '💼', label: 'Work Expenses', spent: 0.00, budget: 14.20, color: '#4e617d' },
  { id: '13', emoji: '☂️', label: 'Insurance', spent: 0.00, budget: 0.00, color: '#4e617d' },
  { id: '14', emoji: '🏖️', label: 'Travel & Vacation', spent: 0.00, budget: 0.00, color: '#4e617d' },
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

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { setOnEditCategory, setOnAddCategory, setIsCategoryEditing } = useHeaderSetters();

  // Sync editing state to context so Header knows the label
  useEffect(() => {
    setIsCategoryEditing(isEditing);
  }, [isEditing, setIsCategoryEditing]);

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

    return () => {
      setOnEditCategory(undefined);
      setOnAddCategory(undefined);
    };
  }, [setOnEditCategory, setOnAddCategory]);

  // Clean up on unmount
  useEffect(() => {
    return () => setIsCategoryEditing(false);
  }, [setIsCategoryEditing]);

  const selectedCategory = categories.find(c => c.id === selectedCategoryId) || null;
  const totalBudget = categories.reduce((sum, c) => sum + c.budget, 0); 
  const totalSpent = categories.reduce((sum, c) => sum + c.spent, 0); 

  const handleSaveCategory = (updated: Category) => {
    setCategories(prev => prev.map(c => c.id === updated.id ? updated : c));
    setIsEditing(false);
  };

  const handleSaveNewCategory = (data: Omit<Category, 'id'>) => {
    const newCat: Category = {
      ...data,
      id: Math.random().toString(36).substr(2, 9),
    };
    setCategories(prev => [...prev, newCat]);
    setIsModalOpen(false);
  };

  return (
    <div className="flex-1 flex overflow-hidden font-manrope bg-[#010810] relative text-white">
      
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        <CategoriesList 
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onSelect={setSelectedCategoryId}
          onEdit={() => {}} // Legacy prop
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
          totalSpent={totalSpent}
          categories={categories}
          onSave={handleSaveCategory}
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
