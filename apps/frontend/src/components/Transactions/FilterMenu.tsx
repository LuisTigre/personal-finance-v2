import { useEffect, useState } from 'react';
import { useTags } from '../../contexts/TagsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import { useHeaderActions, useHeaderSetters } from '../../contexts/HeaderActionsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import categoryService from '../../api/categoryService';
import { flattenCategoryOptions, type CategoryOption } from '../../lib/categoryOptions';

interface FilterMenuProps {
  onClose: () => void;
  onSelect?: (filter: { id: string; label: string; type: string }) => void;
  anchorRef?: React.RefObject<HTMLDivElement | null>;
}

export default function FilterMenu({ onClose, onSelect }: FilterMenuProps) {
  const { tags } = useTags();
  const { groups } = useTransactions();
  const { currentEnvironmentId } = useEnvironment();
  const { setSortConfig } = useHeaderSetters();
  const [activeSubMenu, setActiveSubMenu] = useState<string | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);

  useEffect(() => {
    let isMounted = true;

    if (!currentEnvironmentId) {
      setCategoryOptions([]);
      return () => {
        isMounted = false;
      };
    }

    void categoryService
      .listCategories(currentEnvironmentId)
      .then((items) => {
        if (isMounted) {
          setCategoryOptions(flattenCategoryOptions(items));
        }
      })
      .catch((error) => {
        console.error('Failed to load filter categories:', error);
        if (isMounted) {
          setCategoryOptions([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [currentEnvironmentId]);

  // Dynamically extract unique accounts
  const accounts = Array.from(new Set(groups.flatMap(g => g.items.map(i => i.account)))).filter(Boolean).sort();

  const DATE_PRESETS = [
    { label: 'This week', range: 'Today – Today' },
    { label: 'Last week', range: 'Dec 7 – Dec 13' },
    { label: 'This month', range: 'Dec 1 – Today' },
    { label: 'Last month', range: 'Nov 1 – Nov 30' },
    { label: 'Last 30 days', range: 'Nov 14 – Today' },
    { label: 'This year', range: 'Jan 1, 2025 – Today' },
    { label: 'Last year', range: '2024' },
    { label: 'Last 365 days', range: 'Dec 14, 2024 – Today' },
  ];

  const MenuItem = ({
    icon,
    label,
    hasSubmenu = false,
    isActive = false,
    onHover
  }: {
    icon: string;
    label: string;
    hasSubmenu?: boolean;
    isActive?: boolean;
    onHover?: () => void;
  }) => (
    <div
      className={`flex items-center justify-between px-3 py-2 cursor-pointer transition-colors group ${isActive ? 'bg-white/10' : 'hover:bg-white/[0.04]'}`}
      onClick={(e) => { e.stopPropagation(); onHover?.(); }}
    >
      <div className="flex items-center gap-3">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover:text-[#5b96f1] transition-colors">{icon}</span>
        <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{label}</span>
      </div>
      {hasSubmenu && (
        <span
          className="material-symbols-outlined text-[16px] text-[#486e9e] hover:text-[#5b96f1] p-1 -m-1"
          onMouseEnter={onHover}
        >chevron_right</span>
      )}
    </div>
  );

  return (
    <div
      className="absolute top-full left-0 mt-2 z-[1000] flex flex-col md:flex-row animate-in fade-in zoom-in-95 duration-200 max-h-[80vh] overflow-y-auto md:overflow-visible no-scrollbar"
      onMouseLeave={() => setActiveSubMenu(null)}
    >
      {/* Primary Menu */}
      <div className={`w-full md:w-56 bg-[#152238] border border-white/15 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden ${activeSubMenu ? 'hidden md:block' : ''}`}>
        <div className="px-3 py-2 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] border-b border-white/[0.03]">Filter by</div>
        <MenuItem 
          icon="credit_card" 
          label="Account" 
          hasSubmenu 
          isActive={activeSubMenu === 'account'}
          onHover={() => setActiveSubMenu('account')}
        />
        <MenuItem 
          icon="category" 
          label="Category" 
          hasSubmenu 
          isActive={activeSubMenu === 'category'}
          onHover={() => setActiveSubMenu('category')}
        />
        <MenuItem
          icon="calendar_month"
          label="Date"
          hasSubmenu
          isActive={activeSubMenu === 'date'}
          onHover={() => setActiveSubMenu('date')}
        />
        <MenuItem 
          icon="cached" 
          label="Recurring" 
          hasSubmenu 
          isActive={activeSubMenu === 'recurring'}
          onHover={() => setActiveSubMenu('recurring')}
        />
        <MenuItem 
          icon="check_circle" 
          label="Review status" 
          hasSubmenu 
          isActive={activeSubMenu === 'review'}
          onHover={() => setActiveSubMenu('review')}
        />
        <MenuItem 
          icon="sell" 
          label="Tag" 
          hasSubmenu 
          isActive={activeSubMenu === 'tag'}
          onHover={() => setActiveSubMenu('tag')}
        />
        <MenuItem 
          icon="view_in_ar" 
          label="Type" 
          hasSubmenu 
          isActive={activeSubMenu === 'type'}
          onHover={() => setActiveSubMenu('type')}
        />

        <div className="px-3 py-2 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] border-t border-b border-white/[0.03] mt-2">Sort by</div>
        <MenuItem 
          icon="calendar_today" 
          label="Date" 
          hasSubmenu 
          isActive={activeSubMenu === 'sort-date'}
          onHover={() => setActiveSubMenu('sort-date')}
        />
        <MenuItem 
          icon="payments" 
          label="Amount" 
          hasSubmenu 
          isActive={activeSubMenu === 'sort-amount'}
          onHover={() => setActiveSubMenu('sort-amount')}
        />

        <div
          className="px-3 py-3 border-t border-white/[0.03] text-[11px] font-bold text-[#486e9e] hover:text-[#5b96f1] cursor-pointer transition-colors mt-2"
          onClick={(e) => { 
            e.stopPropagation(); 
            setSortConfig(null);
            activeSubMenu === null && onClose(); // Only close if not in a submenu reset
          }}
        >
          Reset sorting
        </div>
      </div>

      {/* Mobile back button (shown when submenu is open on small screens) */}
      {activeSubMenu && (
        <button
          onClick={(e) => { e.stopPropagation(); setActiveSubMenu(null); }}
          className="md:hidden flex items-center justify-center gap-1 px-3 py-2.5 bg-[#152238] border border-white/15 rounded-t-xl text-[12px] font-bold text-[#5b96f1] hover:bg-white/[0.06] w-full -mb-px"
        >
          <span className="material-symbols-outlined text-[16px]">chevron_left</span>
          Back to filters
        </button>
      )}

      {/* Account Sub-menu */}
      {activeSubMenu === 'account' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {accounts.map((acc) => (
              <div
                key={acc}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: acc, label: acc, type: 'account' });
                  onClose();
                }}
              >
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white truncate">{acc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Sub-menu */}
      {activeSubMenu === 'category' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2 max-h-80 overflow-y-auto no-scrollbar">
            {categoryOptions.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: c.label.toUpperCase(), label: c.label, type: 'category' });
                  onClose();
                }}
              >
                <span className="text-[16px]">{c.emoji}</span>
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{c.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Type Sub-menu */}
      {activeSubMenu === 'type' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {[
              { id: 'income', label: 'Income', icon: 'trending_up' },
              { id: 'expense', label: 'Expense', icon: 'trending_down' },
            ].map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: t.id, label: t.label, type: 'type' });
                  onClose();
                }}
              >
                <span className="material-symbols-outlined text-[18px] text-[#486e9e]">{t.icon}</span>
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white uppercase tracking-wider">{t.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sort Date Sub-menu */}
      {activeSubMenu === 'sort-date' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {[
              { id: 'newest', label: 'Newest first', dir: 'desc' },
              { id: 'oldest', label: 'Oldest first', dir: 'asc' },
            ].map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  setSortConfig({ key: 'date', direction: s.dir as any, label: s.label });
                  onClose();
                }}
              >
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sort Amount Sub-menu */}
      {activeSubMenu === 'sort-amount' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {[
              { id: 'high', label: 'Highest amount', dir: 'desc' },
              { id: 'low', label: 'Lowest amount', dir: 'asc' },
            ].map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  setSortConfig({ key: 'amount', direction: s.dir as any, label: s.label });
                  onClose();
                }}
              >
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tag Sub-menu */}
      {activeSubMenu === 'tag' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {tags.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: t.id, label: t.label, type: 'tag' });
                  onClose();
                }}
              >
                <div className={`w-2 h-2 rounded-full ${t.dotColor}`} />
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{t.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Review Sub-menu */}
      {activeSubMenu === 'review' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {[
              { id: 'to-review', label: 'To Review', icon: 'pending' },
              { id: 'reviewed', label: 'Reviewed', icon: 'check_circle' },
            ].map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: s.id, label: s.label, type: 'review' });
                  onClose();
                }}
              >
                <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover:text-[#5b96f1]">{s.icon}</span>
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recurring Sub-menu */}
      {activeSubMenu === 'recurring' && (
        <div className="w-full md:w-56 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {[
              { id: 'is-recurring', label: 'Recurring', icon: 'cached' },
              { id: 'not-recurring', label: 'One-time', icon: 'payments' },
            ].map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: s.id, label: s.label, type: 'recurring' });
                  onClose();
                }}
              >
                <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover:text-[#5b96f1]">{s.icon}</span>
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white uppercase tracking-wider">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Date Sub-menu */}
      {activeSubMenu === 'date' && (
        <div className="w-full md:w-64 md:ml-1 bg-[#152238] border border-white/15 md:rounded-xl rounded-b-xl rounded-t-none md:rounded-t-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {DATE_PRESETS.map((p) => (
              <div
                key={p.label}
                className="flex items-center justify-between px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: Math.random().toString(), label: p.label, type: 'date' });
                  onClose();
                }}
              >
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{p.label}</span>
                <span className="text-[11px] font-medium text-[#486e9e] tabular-nums">{p.range}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
