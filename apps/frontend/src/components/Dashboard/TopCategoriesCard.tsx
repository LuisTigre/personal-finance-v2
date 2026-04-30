import React from 'react';
import { Link } from 'react-router-dom';
import type { CategoryBudget } from '../../types/dashboard';
import { useCurrency } from '../../hooks/useCurrency';

interface TopCategoriesCardProps {
  categories: CategoryBudget[];
}

export default function TopCategoriesCard({ categories }: TopCategoriesCardProps) {
  const { fmt } = useCurrency();

  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl p-8 text-white h-full flex flex-col">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h3 className="app-text-title">Top categories</h3>
        <Link 
          to="/categories" 
          className="app-text-label !text-[#8a94a6] hover:text-white transition-colors flex items-center gap-1"
        >
          View all
          <span className="material-symbols-outlined text-[14px]">north_east</span>
        </Link>
      </div>

      {/* Categories List */}
      <div className="flex-1 flex flex-col gap-5">
        {categories.map((cat, idx) => (
          <CategoryRow key={idx} cat={cat} fmt={fmt} />
        ))}
      </div>
    </div>
  );
}

function CategoryRow({ cat, fmt }: { cat: CategoryBudget; fmt: (n: number) => string }) {
  const hasBudget = cat.budget > 0;
  const isOver = hasBudget && cat.spent > cat.budget;
  const isExact = hasBudget && cat.spent === cat.budget;
  const pct = hasBudget ? (cat.spent / cat.budget) * 100 : 0;
  
  // Progress bar logic from benchmark
  let barContent;
  if (!hasBudget) {
    barContent = (
      <div className="w-full h-2 rounded-full bg-[#151d29]" />
    );
  } else if (isOver) {
    // State 1: Over Budget (Hollow Outline Style + partial fill)
    barContent = (
      <div className="relative w-full h-2 rounded-full border-[1.5px] border-[#ff2d55] bg-transparent overflow-hidden">
        <div 
          className="h-full bg-[#ff2d55]" 
          style={{ width: `${Math.min(100, (cat.spent / (cat.budget * 1.5)) * 100)}%` }} 
        />
      </div>
    );
  } else if (isExact) {
    // State 3: Exact/Complete (Hollow Green)
    barContent = (
      <div className="w-full h-2 rounded-full border-[1.5px] border-[#22c55e] bg-transparent" />
    );
  } else {
    // State 2: Solid Normal
    const barColor = pct > 80 ? '#ffcc00' : '#22c55e';
    barContent = (
      <div className="relative w-full h-2 bg-[#151d29] rounded-full overflow-hidden">
        <div 
          className="h-full rounded-full transition-all duration-700" 
          style={{ width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: barColor }} 
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[24px_120px_60px_1fr_60px] items-center gap-3">
      {/* Dot */}
      <div 
        className="w-1.5 h-1.5 rounded-full" 
        style={{ backgroundColor: cat.color }} 
      />
      
      {/* Name */}
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[15px]">{cat.emoji}</span>
        <span className="app-text-data text-white truncate">{cat.label}</span>
      </div>

      {/* Current Spend */}
      <div className="text-right app-text-data text-white tabular-nums">
        {fmt(cat.spent)}
      </div>

      {/* Progress Bar */}
      <div className="px-2">
        {barContent}
      </div>

      {/* Budget Total */}
      <div className="text-right app-text-data text-white tabular-nums">
        {fmt(cat.budget)}
      </div>
    </div>
  );
}
