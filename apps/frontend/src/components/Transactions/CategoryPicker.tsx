import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import categoryService from '../../api/categoryService';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { flattenCategoryOptions, getCategoryDisplayLabel, type CategoryOption } from '../../lib/categoryOptions';
import { resolveCategoryVisual } from '../../lib/categoryColor';
import TransactionModal from './TransactionModal';
import CategoryForm from '../Categories/CategoryForm';

export const CATEGORIES: CategoryOption[] = [];

interface CategoryPickerProps {
  onSelect: (label: string, emoji: string, cls: string, categoryId?: string) => void;
  onClose: () => void;
  anchorRect?: DOMRect | null;
  selectedCategoryId?: string;
  selectedCategoryLabel?: string;
}

export function CategoryPicker({
  onSelect,
  onClose,
  anchorRect,
  selectedCategoryId,
  selectedCategoryLabel,
}: CategoryPickerProps) {
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const [searchTerm, setSearchTerm] = useState('');
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Track virtual keyboard height via visualViewport API so the bottom sheet
  // slides up and keeps the search input + list visible above the keyboard.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(offset);
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadCategories() {
      if (!currentEnvironmentId) {
        if (isMounted) setCategories([]);
        return;
      }
      try {
        const items = await categoryService.listCategories(currentEnvironmentId);
        if (isMounted) setCategories(flattenCategoryOptions(items));
      } catch (error) {
        console.error('Failed to load category picker options:', error);
        if (isMounted) setCategories([]);
      }
    }

    void loadCategories();
    return () => { isMounted = false; };
  }, [currentEnvironmentId]);

  const handleSaveNewCategory = async (data: any) => {
    if (!currentEnvironmentId) return;
    try {
      const created = await categoryService.createCategory(currentEnvironmentId, {
        name: data.label,
        type: data.categoryType,
        emoji: data.emoji,
        colorClass: data.color,
        recurring: data.recurring === true,
        budget: typeof data.budget === 'number' ? data.budget : 0,
      });
      const items = await categoryService.listCategories(currentEnvironmentId);
      setCategories(flattenCategoryOptions(items));
      setShowCreateModal(false);
      onSelect(created.name, created.emoji || '', created.colorClass || '', created.id);
    } catch (err) {
      console.error('Failed to create category:', err);
    }
  };

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  useEffect(() => {
    if (isMobile) return; // bottom sheet handles its own dismiss via backdrop
    function handle(e: MouseEvent) { 
      if (ref.current && !ref.current.contains(e.target as Node)) onClose(); 
    }
    // Close on scroll to prevent the picker from detaching from the moving row
    function handleScroll() { onClose(); }

    setTimeout(() => {
      document.addEventListener('mousedown', handle);
      window.addEventListener('scroll', handleScroll, true);
      inputRef.current?.focus();
    }, 10);
    
    return () => {
      document.removeEventListener('mousedown', handle);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose, isMobile]);

  if (!anchorRect && !isMobile) return null;

  const query = searchTerm.trim().toLowerCase();
  const filtered = categories.filter((option) => {
    if (!query) return true;
    const full = getCategoryDisplayLabel(option).toLowerCase();
    return (
      option.label.toLowerCase().includes(query) ||
      (option.parentLabel?.toLowerCase().includes(query) ?? false) ||
      full.includes(query)
    );
  });

  const selectedCategory = categories.find((option) => {
    if (selectedCategoryId && option.id === selectedCategoryId) return true;
    if (!selectedCategoryLabel) return false;
    const full = getCategoryDisplayLabel(option);
    return option.label === selectedCategoryLabel || full === selectedCategoryLabel;
  });

  const ordered = selectedCategory
    ? [selectedCategory, ...filtered.filter((option) => option.id !== selectedCategory.id)]
    : filtered;

  // ── Shared category list content ──
  const categoryListContent = (
    <>
      {/* Search */}
      <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e]">search</span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Search categories..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
        />
      </div>

      {/* List */}
      <div className="flex flex-col gap-0.5 overflow-y-auto no-scrollbar p-1.5" style={{ maxHeight: isMobile ? `${Math.max(80, Math.round(window.innerHeight * 0.52) - keyboardOffset - 120)}px` : '18rem' }}>
        {ordered.map((c, idx) => {
          const isSelected = !!selectedCategory && c.id === selectedCategory.id;
          const visual = resolveCategoryVisual(c.cls);
          return (
            <button
              key={c.id}
              onClick={() => onSelect(getCategoryDisplayLabel(c), c.emoji, c.cls, c.id)}
              className={`flex items-center gap-3 px-2.5 rounded-lg transition-all text-left group/item ${
                isSelected ? 'min-h-9 py-2 bg-[#5b96f1]/14 border border-[#5b96f1]/30' : 'h-9 hover:bg-white/5'
              } ${isSelected && idx === 0 && ordered.length > 1 ? 'mb-1' : ''}`}
            >
              <div
                className={`w-2.5 h-2.5 rounded-sm shrink-0 ${visual.swatchClassName}`}
                style={visual.swatchStyle}
              />
              <span className="text-[16px] shrink-0 transition-all">{c.emoji}</span>
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {isSelected ? (
                  <div className="min-w-0 flex-1">
                    <span className="text-[13px] font-semibold text-white leading-tight whitespace-normal break-words">
                      {getCategoryDisplayLabel(c)}
                    </span>
                  </div>
                ) : (
                  <>
                    {c.parentLabel && (
                      <span className="text-[11px] text-white/35 uppercase tracking-wider truncate">{c.parentLabel}</span>
                    )}
                    {c.parentLabel && <span className="text-[11px] text-white/20">&gt;</span>}
                    <span className="text-[13px] font-medium text-white/70 group-hover/item:text-white truncate">{c.label}</span>
                  </>
                )}
              </div>
              {isSelected && <span className="material-symbols-outlined text-[15px] text-[#7fb2ff]">check_circle</span>}
            </button>
          );
        })}
        {ordered.length === 0 && (
          <div className="px-3 py-4 text-center text-[12px] text-[#486e9e]">
            No live categories found
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-1 border-t border-white/5 bg-white/[0.01]">
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-3 px-3 h-9 w-full rounded-lg hover:bg-white/5 transition-all group/footer text-left"
        >
          <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover/footer:text-[#5b96f1] transition-colors">add</span>
          <span className="text-[12px] font-semibold text-white/40 group-hover/footer:text-white transition-colors">New category</span>
        </button>
        <button className="flex items-center gap-3 px-3 h-9 w-full rounded-lg hover:bg-white/5 transition-all group/footer text-left">
          <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover/footer:text-[#ef4444] transition-colors">do_not_disturb_on</span>
          <span className="text-[12px] font-semibold text-white/40 group-hover/footer:text-white transition-colors">Exclude</span>
        </button>
      </div>
    </>
  );

  // ── Mobile: bottom sheet ──
  if (isMobile) {
    const mobileSheet = createPortal(
      <div className="fixed inset-0 z-[9999]" onClick={onClose}>
        <div
          ref={ref}
          className="absolute left-0 right-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)] flex flex-col transition-[bottom] duration-100"
          style={{ bottom: keyboardOffset, maxHeight: `${Math.round(window.innerHeight * 0.52)}px` }}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Handle + header */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-9 h-1 rounded-full bg-white/20" />
          </div>
          <div className="flex items-center justify-between h-12 px-4 border-b border-white/5">
            <span className="text-[13px] font-bold text-white">Select category</span>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full border border-white/10 bg-white/[0.03] text-white/60 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[16px] leading-none">close</span>
            </button>
          </div>
          {/* Search */}
          <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5 shrink-0">
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">search</span>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search categories..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
            />
          </div>
          {/* List — scrollable */}
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <div className="flex flex-col gap-0.5 p-1.5">
              {ordered.map((c, idx) => {
                const isSelected = !!selectedCategory && c.id === selectedCategory.id;
                const visual = resolveCategoryVisual(c.cls);
                return (
                  <button
                    key={c.id}
                    onClick={() => onSelect(getCategoryDisplayLabel(c), c.emoji, c.cls, c.id)}
                    className={`flex items-center gap-3 px-2.5 rounded-lg transition-all text-left group/item ${
                      isSelected ? 'min-h-9 py-2 bg-[#5b96f1]/14 border border-[#5b96f1]/30' : 'h-9 hover:bg-white/5'
                    } ${isSelected && idx === 0 && ordered.length > 1 ? 'mb-1' : ''}`}
                  >
                    <div className={`w-2.5 h-2.5 rounded-sm shrink-0 ${visual.swatchClassName}`} style={visual.swatchStyle} />
                    <span className="text-[16px] shrink-0 transition-all">{c.emoji}</span>
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      {isSelected ? (
                        <div className="min-w-0 flex-1">
                          <span className="text-[13px] font-semibold text-white leading-tight whitespace-normal break-words">{getCategoryDisplayLabel(c)}</span>
                        </div>
                      ) : (
                        <>
                          {c.parentLabel && <span className="text-[11px] text-white/35 uppercase tracking-wider truncate">{c.parentLabel}</span>}
                          {c.parentLabel && <span className="text-[11px] text-white/20">&gt;</span>}
                          <span className="text-[13px] font-medium text-white/70 group-hover/item:text-white truncate">{c.label}</span>
                        </>
                      )}
                    </div>
                    {isSelected && <span className="material-symbols-outlined text-[15px] text-[#7fb2ff]">check_circle</span>}
                  </button>
                );
              })}
              {ordered.length === 0 && (
                <div className="px-3 py-4 text-center text-[12px] text-[#486e9e]">No live categories found</div>
              )}
            </div>
          </div>
          {/* Footer — always visible */}
          <div className="p-1 border-t border-white/5 bg-white/[0.01] shrink-0 pb-6">
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-3 px-3 h-9 w-full rounded-lg hover:bg-white/5 transition-all group/footer text-left"
            >
              <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover/footer:text-[#5b96f1] transition-colors">add</span>
              <span className="text-[12px] font-semibold text-white/40 group-hover/footer:text-white transition-colors">New category</span>
            </button>
            <button className="flex items-center gap-3 px-3 h-9 w-full rounded-lg hover:bg-white/5 transition-all group/footer text-left">
              <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover/footer:text-[#ef4444] transition-colors">do_not_disturb_on</span>
              <span className="text-[12px] font-semibold text-white/40 group-hover/footer:text-white transition-colors">Exclude</span>
            </button>
          </div>
        </div>
      </div>,
      document.body
    );

    return (
      <>
        {!showCreateModal && mobileSheet}
        {showCreateModal && createPortal(
          <div className="fixed inset-0 z-[10000] bg-dark-neutral-overlay" onClick={() => setShowCreateModal(false)}>
            <div
              className="absolute left-0 right-0 bottom-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)] flex flex-col"
              style={{ maxHeight: `${Math.round(window.innerHeight * 0.72)}px` }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {/* Handle */}
              <div className="flex justify-center pt-3 pb-1 shrink-0">
                <div className="w-9 h-1 rounded-full bg-white/20" />
              </div>
              {/* Header */}
              <div className="flex items-center justify-between h-12 px-4 border-b border-white/5 shrink-0">
                <span className="text-[13px] font-bold text-white">New Category</span>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-10 h-10 rounded-full border border-white/10 bg-white/[0.03] text-white/60 flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[16px] leading-none">close</span>
                </button>
              </div>
              {/* Scrollable form */}
              <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-4">
                <CategoryForm
                  formId="new-category-form-mobile"
                  onSave={handleSaveNewCategory}
                  onCancel={() => setShowCreateModal(false)}
                  currencyCode={currentEnvironment?.baseCurrency ?? 'PLN'}
                  hideButtons
                />
              </div>
              {/* Pinned footer */}
              <div className="shrink-0 px-4 pb-8 pt-3 border-t border-white/5 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="new-category-form-mobile"
                  className="flex-[2] py-3.5 px-8 rounded-2xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all text-[13px]"
                >
                  Create Category
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
  }

  // ── Desktop: floating popover ──
  if (!anchorRect) return null;

  const showAbove = anchorRect.bottom + 400 > window.innerHeight;
  const top = showAbove ? anchorRect.top - 8 : anchorRect.bottom + 8;

  const desktopPicker = createPortal(
    <div
      ref={ref}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top,
        left: anchorRect.right - 256,
        width: 256,
        transform: showAbove ? 'translateY(-100%)' : 'none',
        zIndex: 9999,
      }}
      className="bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {categoryListContent}
    </div>,
    document.body
  );

  return (
    <>
      {!showCreateModal && desktopPicker}
      {showCreateModal && createPortal(
        <TransactionModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          title="New Category"
        >
          <CategoryForm
            onSave={handleSaveNewCategory}
            onCancel={() => setShowCreateModal(false)}
            currencyCode={currentEnvironment?.baseCurrency ?? 'PLN'}
          />
        </TransactionModal>,
        document.body
      )}
    </>
  );
}
