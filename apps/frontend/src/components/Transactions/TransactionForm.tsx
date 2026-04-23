import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, getCategoryDisplayLabel, type CategoryOption } from './CategoryPicker';

interface TransactionFormProps {
  onSave: (data: any) => void;
  onCancel: () => void;
}

export default function TransactionForm({ onSave, onCancel }: TransactionFormProps) {
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [isIncome, setIsIncome] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState<CategoryOption>(CATEGORIES[0]);
  const [categorySearch, setCategorySearch] = useState(getCategoryDisplayLabel(CATEGORIES[0]));
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [account, setAccount] = useState('Freedom Unlimited®');
  const categoryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!categoryRef.current) return;
      if (!categoryRef.current.contains(event.target as Node)) {
        setIsCategoryOpen(false);
        setCategorySearch(getCategoryDisplayLabel(category));
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [category]);

  const filteredCategories = useMemo(() => {
    const query = categorySearch.trim().toLowerCase();
    return CATEGORIES.filter((option) => {
      if (!query) return true;
      const full = getCategoryDisplayLabel(option).toLowerCase();
      return (
        option.label.toLowerCase().includes(query) ||
        (option.parentLabel?.toLowerCase().includes(query) ?? false) ||
        full.includes(query)
      );
    }).slice(0, 12);
  }, [categorySearch]);

  const selectCategory = (next: CategoryOption) => {
    setCategory(next);
    setCategorySearch(getCategoryDisplayLabel(next));
    setIsCategoryOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      merchant,
      amount: `$${amount}`,
      date,
      category: getCategoryDisplayLabel(category),
      categoryEmoji: category.emoji,
      categoryClass: category.cls,
      income: isIncome,
      account
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        {/* Merchant Input */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Merchant</label>
          <input 
            type="text"
            required
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g. Apple Store"
            className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all"
          />
        </div>

        {/* Amount & Type */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Amount</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 font-bold">$</span>
              <input 
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Type</label>
            <div className="flex bg-white/[0.03] border border-white/10 rounded-xl p-1 h-[50px]">
              <button 
                type="button"
                onClick={() => setIsIncome(false)}
                className={`flex-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all ${!isIncome ? 'bg-white/10 text-white' : 'text-[#486e9e] hover:text-white'}`}
              >
                Expense
              </button>
              <button 
                type="button"
                onClick={() => setIsIncome(true)}
                className={`flex-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all ${isIncome ? 'bg-[#22c55e] text-black' : 'text-[#486e9e] hover:text-white'}`}
              >
                Income
              </button>
            </div>
          </div>
        </div>

        {/* Date & Account */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Date</label>
            <input 
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#5b96f1] transition-all [color-scheme:dark]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Account</label>
            <select 
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#5b96f1] transition-all appearance-none outline-none"
            >
              <option value="Freedom Unlimited®">Chase Freedom</option>
              <option value="SoFi Checking">SoFi Checking</option>
              <option value="AMEX Gold Card">AMEX Gold</option>
            </select>
          </div>
        </div>

        {/* Category Picker (Search-First) */}
        <div className="space-y-1.5 pt-2">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Category</label>
          <div ref={categoryRef} className="relative">
            <div className="flex items-center gap-2 px-3 h-11 bg-white/[0.03] border border-white/10 rounded-xl">
              <span className="material-symbols-outlined text-[17px] text-[#486e9e]">search</span>
              <input
                type="text"
                value={categorySearch}
                onFocus={() => setIsCategoryOpen(true)}
                onChange={(e) => {
                  setCategorySearch(e.target.value);
                  if (!isCategoryOpen) setIsCategoryOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredCategories.length > 0) {
                    e.preventDefault();
                    selectCategory(filteredCategories[0]);
                  }
                  if (e.key === 'Escape') {
                    setIsCategoryOpen(false);
                    setCategorySearch(getCategoryDisplayLabel(category));
                  }
                }}
                placeholder="Type e.g. Gro to find Food > Groceries"
                className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-white/25"
              />
              <span className="text-[14px]">{category.emoji}</span>
            </div>

            {isCategoryOpen && (
              <div className="absolute mt-2 w-full z-20 bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden">
                <div className="max-h-56 overflow-y-auto no-scrollbar p-1.5">
                  {filteredCategories.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => selectCategory(option)}
                      className={`w-full flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-left transition-all ${category.id === option.id ? 'bg-white/10' : 'hover:bg-white/5'}`}
                    >
                      <span className="text-[15px] shrink-0">{option.emoji}</span>
                      <span className="text-[12px] text-white/80 truncate">{getCategoryDisplayLabel(option)}</span>
                    </button>
                  ))}
                  {filteredCategories.length === 0 && (
                    <div className="px-2.5 py-3 text-[12px] text-white/35">No matching categories</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="pt-4 flex gap-3">
        <button 
          type="button"
          onClick={onCancel}
          className="flex-1 py-4 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all"
        >
          Cancel
        </button>
        <button 
          type="submit"
          className="flex-2 py-4 px-8 rounded-2xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all"
        >
          Add Transaction
        </button>
      </div>
    </form>
  );
}
