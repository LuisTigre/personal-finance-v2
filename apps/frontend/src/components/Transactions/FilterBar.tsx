import React from 'react';

interface Filter {
  id: string;
  label: string;
  type: string;
}

interface FilterBarProps {
  activeFilters: Filter[];
  onRemove: (id: string) => void;
  onAddClick: () => void;
  sortConfig?: { key: string; direction: string; label: string } | null;
  onRemoveSort?: () => void;
}

export default function FilterBar({ activeFilters, onRemove, onAddClick, sortConfig, onRemoveSort }: FilterBarProps) {
  if (activeFilters.length === 0 && !sortConfig) {
    return null;
  }

  return (
    <div className="flex items-center gap-1.5 px-6 py-1.5 border-b border-white/[0.03] bg-[#010810]/40 backdrop-blur-md">
      {/* Scrollable chips area */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
      {activeFilters.map((filter) => (
        <div 
          key={filter.id}
          className="flex items-center gap-1 h-5 px-1.5 rounded-md bg-[#5b96f1]/10 border border-[#5b96f1]/20 animate-in fade-in zoom-in-95 duration-200 shrink-0"
        >
          <span className="material-symbols-outlined text-[11px] text-[#5b96f1]">
            {filter.type === 'date' ? 'calendar_month' : 'filter_alt'}
          </span>
          <span className="text-[9px] font-bold text-white whitespace-nowrap">
            {filter.label}
          </span>
          <button 
            onClick={() => onRemove(filter.id)}
            className="w-3 h-3 flex items-center justify-center rounded-full hover:bg-[#5b96f1]/20 text-[#5b96f1] transition-colors"
          >
            <span className="material-symbols-outlined text-[9px]">close</span>
          </button>
        </div>
      ))}

      {sortConfig && (
        <div 
          className="flex items-center gap-1 h-5 px-1.5 rounded-md bg-[#5b96f1]/20 border border-[#5b96f1]/40 animate-in fade-in zoom-in-95 duration-200 shrink-0"
        >
          <span className="material-symbols-outlined text-[11px] text-[#5b96f1]">
            {sortConfig.key === 'amount' ? 'payments' : 'swap_vert'}
          </span>
          <span className="text-[9px] font-bold text-white whitespace-nowrap">
            {sortConfig.label}
          </span>
          <button 
            onClick={onRemoveSort}
            className="w-3 h-3 flex items-center justify-center rounded-full hover:bg-[#5b96f1]/30 text-[#5b96f1] transition-colors"
          >
            <span className="material-symbols-outlined text-[9px]">close</span>
          </button>
        </div>
      )}
      </div>

      {/* Static action buttons */}
      <button
        onClick={onAddClick}
        title="Add filter"
        aria-label="Add filter"
        className="w-5 h-5 flex items-center justify-center rounded-md bg-white/[0.03] hover:bg-white/[0.06] text-[#486e9e] hover:text-[#5b96f1] transition-all shrink-0"
      >
        <span className="material-symbols-outlined text-[12px]">add</span>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className="flex items-center justify-center w-4 h-4 rounded-full bg-white/[0.04] text-[8px] font-extrabold text-[#5b96f1] tabular-nums"
          title={`${activeFilters.length + (sortConfig ? 1 : 0)} modifiers applied`}
          aria-label={`${activeFilters.length + (sortConfig ? 1 : 0)} modifiers applied`}
        >
          {activeFilters.length + (sortConfig ? 1 : 0)}
        </span>
        <div className="w-px h-2.5 bg-white/5" />
        <button
          onClick={() => {
            activeFilters.forEach(f => onRemove(f.id));
            onRemoveSort?.();
          }}
          title="Clear all"
          aria-label="Clear all filters"
          className="w-5 h-5 flex items-center justify-center rounded-md text-[#486e9e] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <span className="material-symbols-outlined text-[12px]">delete_sweep</span>
        </button>
       </div>
    </div>
  );
}
