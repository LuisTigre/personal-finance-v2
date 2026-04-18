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
    <div className="flex items-center gap-2 px-6 py-3 border-b border-white/[0.03] bg-[#010810]/40 backdrop-blur-md overflow-x-auto no-scrollbar">
      {activeFilters.map((filter) => (
        <div 
          key={filter.id}
          className="flex items-center gap-2 h-7 px-2.5 rounded-lg bg-[#5b96f1]/10 border border-[#5b96f1]/20 animate-in fade-in zoom-in-95 duration-200"
        >
          <span className="material-symbols-outlined text-[14px] text-[#5b96f1]">
            {filter.type === 'date' ? 'calendar_month' : 'filter_alt'}
          </span>
          <span className="text-[11px] font-bold text-white whitespace-nowrap">
            {filter.label}
          </span>
          <button 
            onClick={() => onRemove(filter.id)}
            className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-[#5b96f1]/20 text-[#5b96f1] transition-colors"
          >
            <span className="material-symbols-outlined text-[12px]">close</span>
          </button>
        </div>
      ))}

      {sortConfig && (
        <div 
          className="flex items-center gap-2 h-7 px-2.5 rounded-lg bg-[#5b96f1]/20 border border-[#5b96f1]/40 animate-in fade-in zoom-in-95 duration-200"
        >
          <span className="material-symbols-outlined text-[14px] text-[#5b96f1]">
            {sortConfig.key === 'amount' ? 'payments' : 'swap_vert'}
          </span>
          <span className="text-[11px] font-bold text-white whitespace-nowrap">
            {sortConfig.label}
          </span>
          <button 
            onClick={onRemoveSort}
            className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-[#5b96f1]/30 text-[#5b96f1] transition-colors"
          >
            <span className="material-symbols-outlined text-[12px]">close</span>
          </button>
        </div>
      )}
      
      <button 
        onClick={onAddClick}
        className="flex items-center gap-1.5 h-7 px-3 rounded-md bg-white/[0.03] hover:bg-white/[0.06] text-[11px] font-bold text-[#486e9e] hover:text-[#5b96f1] transition-all"
      >
        <span className="material-symbols-outlined text-[16px]">add</span>
        Add filter
      </button>

      <div className="ml-auto flex items-center gap-2.5">
         <span className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">
           {activeFilters.length + (sortConfig ? 1 : 0)} {(activeFilters.length + (sortConfig ? 1 : 0)) === 1 ? 'modifier' : 'modifiers'} applied
         </span>
         <div className="w-px h-3 bg-white/5" />
         <button 
           onClick={() => {
             activeFilters.forEach(f => onRemove(f.id));
             onRemoveSort?.();
           }}
           className="text-[10px] font-extrabold text-[#486e9e] hover:text-white uppercase tracking-[1px] transition-colors"
         >
           Clear all
         </button>
       </div>
    </div>
  );
}
