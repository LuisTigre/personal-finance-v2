import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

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
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (activeFilters.length === 0 && !sortConfig) {
    return null;
  }

  const clearAll = () => {
    activeFilters.forEach(f => onRemove(f.id));
    onRemoveSort?.();
  };

  const chipCount = activeFilters.length + (sortConfig ? 1 : 0);

  // ── Mobile: fixed bottom bar replacing the nav ──
  if (isMobile) {
    return createPortal(
      <div className="fixed bottom-0 left-0 right-0 z-[95] border-t border-[#5b96f1]/20 bg-[#050b14]/98 backdrop-blur-md animate-in slide-in-from-bottom-2 duration-200"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}>
        <div className="flex items-center gap-2 px-3 pt-2 pb-1">
          {/* Filter icon + count badge */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="material-symbols-outlined text-[16px] text-[#5b96f1]">filter_alt</span>
            <span className="flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[#5b96f1]/20 text-[9px] font-extrabold text-[#5b96f1] tabular-nums">
              {chipCount}
            </span>
          </div>

          {/* Scrollable chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
            {activeFilters.map((filter) => (
              <div
                key={filter.id}
                className="flex items-center gap-1 h-6 px-2 rounded-lg bg-[#5b96f1]/10 border border-[#5b96f1]/25 shrink-0"
              >
                <span className="material-symbols-outlined text-[11px] text-[#5b96f1]">
                  {filter.type === 'date' ? 'calendar_month' : 'filter_alt'}
                </span>
                <span className="text-[11px] font-semibold text-white whitespace-nowrap">{filter.label}</span>
                <button
                  onClick={() => onRemove(filter.id)}
                  className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-[#5b96f1]/20 text-[#5b96f1] transition-colors active:bg-[#5b96f1]/30"
                >
                  <span className="material-symbols-outlined text-[10px]">close</span>
                </button>
              </div>
            ))}

            {sortConfig && (
              <div className="flex items-center gap-1 h-6 px-2 rounded-lg bg-[#5b96f1]/20 border border-[#5b96f1]/40 shrink-0">
                <span className="material-symbols-outlined text-[11px] text-[#5b96f1]">
                  {sortConfig.key === 'amount' ? 'payments' : 'swap_vert'}
                </span>
                <span className="text-[11px] font-semibold text-white whitespace-nowrap">{sortConfig.label}</span>
                <button
                  onClick={onRemoveSort}
                  className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-[#5b96f1]/30 text-[#5b96f1] transition-colors active:bg-[#5b96f1]/40"
                >
                  <span className="material-symbols-outlined text-[10px]">close</span>
                </button>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onAddClick}
              title="Add filter"
              aria-label="Add filter"
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/[0.04] border border-white/[0.06] text-[#5b96f1] active:bg-white/10 transition-colors"
            >
              <span className="material-symbols-outlined text-[14px]">add</span>
            </button>
            <button
              onClick={clearAll}
              title="Clear all filters"
              aria-label="Clear all filters"
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/[0.04] border border-white/[0.06] text-[#486e9e] hover:text-white active:bg-white/10 transition-colors"
            >
              <span className="material-symbols-outlined text-[14px]">delete_sweep</span>
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // ── Desktop: inline bar ──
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
          title={`${chipCount} modifiers applied`}
          aria-label={`${chipCount} modifiers applied`}
        >
          {chipCount}
        </span>
        <div className="w-px h-2.5 bg-white/5" />
        <button
          onClick={clearAll}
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
