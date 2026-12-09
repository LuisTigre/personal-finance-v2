import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTags } from '../../contexts/TagsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import { useHeaderSetters } from '../../contexts/HeaderActionsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import categoryService from '../../api/categoryService';
import { fetchAccounts } from '../../api/accountService';
import { flattenCategoryOptions, type CategoryOption } from '../../lib/categoryOptions';
import { getDatePresets } from '../../lib/datePresets';

interface FilterMenuProps {
  onClose: () => void;
  onSelect?: (filter: { id: string; label: string; type: string }) => void;
  anchorRef?: React.RefObject<HTMLDivElement | null>;
  /** Accounts to offer, matched by id. Defaults to the environment's accounts, then to the account labels of loaded transactions. */
  accountOptions?: Array<{ id: string; label: string }>;
}

export default function FilterMenu({ onClose, onSelect, accountOptions }: FilterMenuProps) {
  const { tags } = useTags();
  const { groups } = useTransactions();
  const { currentEnvironmentId } = useEnvironment();
  const { setSortConfig } = useHeaderSetters();
  const [activeSubMenu, setActiveSubMenu] = useState<string | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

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

  // Real accounts (filters match them by id); account labels of loaded transactions until they load
  const [fetchedAccounts, setFetchedAccounts] = useState<Array<{ id: string; label: string }> | undefined>();
  useEffect(() => {
    if (accountOptions || !currentEnvironmentId) return;
    let alive = true;
    fetchAccounts(currentEnvironmentId)
      .then((list) => { if (alive) setFetchedAccounts(list.map((a) => ({ id: a.id, label: a.name })).sort((x, y) => x.label.localeCompare(y.label))); })
      .catch(() => {});
    return () => { alive = false; };
  }, [accountOptions, currentEnvironmentId]);
  const accounts = accountOptions ?? fetchedAccounts
    ?? Array.from(new Set(groups.flatMap(g => g.items.map(i => i.account)))).filter(Boolean).sort().map((acc) => ({ id: acc, label: acc }));

  const DATE_PRESETS = getDatePresets();

  const SUBMENU_TITLES: Record<string, string> = {
    account: 'Account',
    category: 'Category',
    date: 'Date',
    recurring: 'Recurring',
    review: 'Review status',
    tag: 'Tag',
    type: 'Type',
    'sort-date': 'Sort by date',
    'sort-amount': 'Sort by amount',
  };

  const MAIN_MENU_ITEMS = [
    { icon: 'credit_card', label: 'Account', key: 'account', section: 'filter' },
    { icon: 'category', label: 'Category', key: 'category', section: 'filter' },
    { icon: 'calendar_month', label: 'Date', key: 'date', section: 'filter' },
    { icon: 'cached', label: 'Recurring', key: 'recurring', section: 'filter' },
    { icon: 'check_circle', label: 'Review status', key: 'review', section: 'filter' },
    { icon: 'sell', label: 'Tag', key: 'tag', section: 'filter' },
    { icon: 'view_in_ar', label: 'Type', key: 'type', section: 'filter' },
    { icon: 'calendar_today', label: 'Date', key: 'sort-date', section: 'sort' },
    { icon: 'payments', label: 'Amount', key: 'sort-amount', section: 'sort' },
  ];

  const renderSubMenuItems = () => {
    switch (activeSubMenu) {
      case 'account':
        return accounts.map((acc) => (
          <div
            key={acc.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { onSelect?.({ id: acc.id, label: acc.label, type: 'account' }); onClose(); }}
          >
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">credit_card</span>
            <span className="text-[14px] font-semibold text-white/80">{acc.label}</span>
          </div>
        ));
      case 'category':
        return categoryOptions.map((c) => (
          <div
            key={c.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { onSelect?.({ id: c.label.toUpperCase(), label: c.label, type: 'category' }); onClose(); }}
          >
            <span className="text-[18px]">{c.emoji}</span>
            <span className="text-[14px] font-semibold text-white/80">{c.label}</span>
          </div>
        ));
      case 'type':
        return [
          { id: 'income', label: 'Income', icon: 'trending_up' },
          { id: 'expense', label: 'Expense', icon: 'trending_down' },
        ].map((t) => (
          <div
            key={t.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { onSelect?.({ id: t.id, label: t.label, type: 'type' }); onClose(); }}
          >
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">{t.icon}</span>
            <span className="text-[14px] font-semibold text-white/80 uppercase tracking-wider">{t.label}</span>
          </div>
        ));
      case 'sort-date':
        return [
          { id: 'newest', label: 'Newest first', dir: 'desc' },
          { id: 'oldest', label: 'Oldest first', dir: 'asc' },
        ].map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { setSortConfig({ key: 'date', direction: s.dir as any, label: s.label }); onClose(); }}
          >
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">calendar_today</span>
            <span className="text-[14px] font-semibold text-white/80">{s.label}</span>
          </div>
        ));
      case 'sort-amount':
        return [
          { id: 'high', label: 'Highest amount', dir: 'desc' },
          { id: 'low', label: 'Lowest amount', dir: 'asc' },
        ].map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { setSortConfig({ key: 'amount', direction: s.dir as any, label: s.label }); onClose(); }}
          >
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">payments</span>
            <span className="text-[14px] font-semibold text-white/80">{s.label}</span>
          </div>
        ));
      case 'tag':
        return tags.map((t) => (
          <div
            key={t.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { onSelect?.({ id: t.id, label: t.label, type: 'tag' }); onClose(); }}
          >
            <div className={`w-2.5 h-2.5 rounded-full ${t.dotColor}`} />
            <span className="text-[14px] font-semibold text-white/80">{t.label}</span>
          </div>
        ));
      case 'review':
        return [
          { id: 'to-review', label: 'To Review', icon: 'pending' },
          { id: 'reviewed', label: 'Reviewed', icon: 'check_circle' },
        ].map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { onSelect?.({ id: s.id, label: s.label, type: 'review' }); onClose(); }}
          >
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">{s.icon}</span>
            <span className="text-[14px] font-semibold text-white/80">{s.label}</span>
          </div>
        ));
      case 'recurring':
        return [
          { id: 'is-recurring', label: 'Recurring', icon: 'cached' },
          { id: 'not-recurring', label: 'One-time', icon: 'payments' },
        ].map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { onSelect?.({ id: s.id, label: s.label, type: 'recurring' }); onClose(); }}
          >
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">{s.icon}</span>
            <span className="text-[14px] font-semibold text-white/80 uppercase tracking-wider">{s.label}</span>
          </div>
        ));
      case 'date':
        return DATE_PRESETS.map((p) => (
          <div
            key={p.label}
            className="flex items-center justify-between px-4 py-3.5 hover:bg-white/[0.04] cursor-pointer group active:bg-white/10"
            onClick={() => { onSelect?.({ id: p.key, label: p.label, type: 'date' }); onClose(); }}
          >
            <span className="text-[14px] font-semibold text-white/80">{p.label}</span>
            <span className="text-[12px] font-medium text-[#486e9e] tabular-nums">{p.range}</span>
          </div>
        ));
      default:
        return null;
    }
  };

  // ── Mobile: bottom sheet ──
  if (isMobile) {
    return createPortal(
      <div className="fixed inset-0 z-[9999]" onClick={onClose}>
        <div
          className="absolute left-0 right-0 bottom-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)] flex flex-col"
          style={{ maxHeight: '82vh' }}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Drag handle */}
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-9 h-1 rounded-full bg-white/20" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between h-12 px-4 border-b border-white/5 shrink-0">
            {activeSubMenu ? (
              <button
                type="button"
                onClick={() => setActiveSubMenu(null)}
                className="flex items-center gap-1 text-[#5b96f1] text-[13px] font-bold py-1 pr-2"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                Back
              </button>
            ) : (
              <div className="w-16" />
            )}
            <span className="text-[15px] font-bold text-white">
              {activeSubMenu ? SUBMENU_TITLES[activeSubMenu] : 'Filter & Sort'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full border border-white/10 bg-white/[0.03] text-white/60 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[16px] leading-none">close</span>
            </button>
          </div>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto no-scrollbar">
            {activeSubMenu ? (
              <div className="py-2">
                {renderSubMenuItems()}
              </div>
            ) : (
              <div className="py-2">
                <div className="px-4 py-2 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Filter by</div>
                {MAIN_MENU_ITEMS.filter(i => i.section === 'filter').map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-4 py-3.5 cursor-pointer active:bg-white/10 hover:bg-white/[0.04]"
                    onClick={() => setActiveSubMenu(item.key)}
                  >
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-[20px] text-[#486e9e]">{item.icon}</span>
                      <span className="text-[14px] font-semibold text-white/80">{item.label}</span>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-[#486e9e]">chevron_right</span>
                  </div>
                ))}
                <div className="px-4 py-2 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] mt-2 border-t border-white/[0.06]">Sort by</div>
                {MAIN_MENU_ITEMS.filter(i => i.section === 'sort').map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-4 py-3.5 cursor-pointer active:bg-white/10 hover:bg-white/[0.04]"
                    onClick={() => setActiveSubMenu(item.key)}
                  >
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-[20px] text-[#486e9e]">{item.icon}</span>
                      <span className="text-[14px] font-semibold text-white/80">{item.label}</span>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-[#486e9e]">chevron_right</span>
                  </div>
                ))}
                <div className="border-t border-white/[0.06] mt-2 pb-safe">
                  <div
                    className="px-4 py-3.5 text-[13px] font-bold text-[#486e9e] cursor-pointer active:bg-white/10 hover:text-[#5b96f1]"
                    onClick={() => { setSortConfig(null); onClose(); }}
                  >
                    Reset sorting
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Safe area spacer */}
          <div className="shrink-0 pb-safe" style={{ paddingBottom: 'env(safe-area-inset-bottom, 16px)' }} />
        </div>
      </div>,
      document.body
    );
  }

  // ── Desktop: anchored flyout ──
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
      className="absolute top-full left-0 mt-2 z-[1000] flex flex-row animate-in fade-in zoom-in-95 duration-200"
      onMouseLeave={() => setActiveSubMenu(null)}
    >

      {/* Primary Menu */}
      <div className="w-56 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden">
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

      {/* Account Sub-menu */}
      {activeSubMenu === 'account' && (
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: acc.id, label: acc.label, type: 'account' });
                  onClose();
                }}
              >
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white truncate">{acc.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Sub-menu */}
      {activeSubMenu === 'category' && (
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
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
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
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
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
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
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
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
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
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
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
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
        <div className="w-56 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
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
        <div className="w-64 ml-1 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {DATE_PRESETS.map((p) => (
              <div
                key={p.label}
                className="flex items-center justify-between px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: p.key, label: p.label, type: 'date' });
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
