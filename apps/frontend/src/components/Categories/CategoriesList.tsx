import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '../../lib/currency';
import { colorTile } from '../../lib/categoryColors';
import { progressColor } from '../../lib/budgetStatus';
import { formatRegistered, partitionFresh } from '../../lib/listDates';
import CategoryDonut from './CategoryDonut';

export type SubCategory = {
  id: string;
  emoji: string;
  label: string;
  spent: number;
  budget: number;
  color: string;
  isRecurring?: boolean;
  outcome?: string;
  merchants?: Array<{ name: string; amount: number; transactionCount: number }>;
  createdAt?: string;
};

export interface Category {
  id: string;
  emoji: string;
  label: string;
  spent: number;
  budget: number;
  color: string;
  isRecurring?: boolean;
  categoryType?: 'EXPENSE' | 'INCOME';
  outcome?: string;
  merchants?: Array<{ name: string; amount: number; transactionCount: number }>;
  subcategories?: SubCategory[];
  monthlyHistory?: Array<{ year: number; month: number; spent: number }>;
  createdAt?: string;
}

function fmt(num: number, currencyCode: string) {
  return formatMoney(num, currencyCode, {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  });
}

function transactionCount(item: { merchants?: Array<{ transactionCount: number }> }) {
  return (item.merchants ?? []).reduce((sum, merchant) => sum + (merchant.transactionCount || 0), 0);
}

type SortKey = 'activity' | 'name' | 'spent' | 'budget';
type SortState = { key: SortKey; dir: 'asc' | 'desc' };
const DEFAULT_SORT: SortState = { key: 'activity', dir: 'desc' };
const SORT_STORAGE_KEY = 'categories.sort';

function loadSort(): SortState {
  try {
    const saved = JSON.parse(localStorage.getItem(SORT_STORAGE_KEY) ?? 'null');
    if (saved && ['name', 'spent', 'budget'].includes(saved.key) && ['asc', 'desc'].includes(saved.dir)) return saved;
  } catch { /* ignore a bad saved value */ }
  return DEFAULT_SORT;
}

/**
 * Next order when a column title is tapped: the first tap sorts by that column
 * (names A→Z, amounts largest first), the second reverses it, the third goes
 * back to the usual order (most used first).
 */
function nextSort(current: SortState, key: Exclude<SortKey, 'activity'>): SortState {
  const firstDir = key === 'name' ? 'asc' : 'desc';
  if (current.key !== key) return { key, dir: firstDir };
  if (current.dir === firstDir) return { key, dir: firstDir === 'asc' ? 'desc' : 'asc' };
  return DEFAULT_SORT;
}

function sortCategories<T extends { spent: number; budget: number; label: string; merchants?: Array<{ transactionCount: number }> }>(items: T[], sort: SortState): T[] {
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    if (sort.key === 'name') return sign * a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
    if (sort.key === 'spent' && a.spent !== b.spent) return sign * (a.spent - b.spent);
    if (sort.key === 'budget' && a.budget !== b.budget) return sign * (a.budget - b.budget);
    if (sort.key === 'activity') return compareByActivity(a, b);
    return a.label.localeCompare(b.label);
  });
}

/** Used categories first, largest amount first. Unused ones stay below, by name. */
function compareByActivity<T extends { spent: number; label: string; merchants?: Array<{ transactionCount: number }> }>(a: T, b: T) {
  const aUsed = a.spent > 0 || transactionCount(a) > 0;
  const bUsed = b.spent > 0 || transactionCount(b) > 0;
  if (aUsed !== bUsed) return aUsed ? -1 : 1;
  if (a.spent !== b.spent) return b.spent - a.spent;
  const countDiff = transactionCount(b) - transactionCount(a);
  if (countDiff !== 0) return countDiff;
  return a.label.localeCompare(b.label);
}

function ProgressBar({ spent, budget, recurring = false, income = false }: { spent: number; budget: number; recurring?: boolean; income?: boolean }) {
  if (budget <= 0) return <div className="flex-1 h-[6px] bg-[#151d29] rounded-full" />;
  // Spending: green / amber / red by how the budget is going. Income: blue until
  // the target is reached, then green. Never the category's own colour.
  const color = progressColor(spent, budget, { recurring, income });
  const rawPct = (spent / budget) * 100;
  const pct = Math.min(100, rawPct);
  const isFullOrOver = spent >= budget;

  if (recurring && !income) {
    return (
      <div
        className="flex-1 h-[8px] rounded-full relative transition-all duration-300 bg-transparent border-[1.5px]"
        style={{ borderColor: color }}
        title={`${Math.round(pct)}% used (recurring)`}
      >
        <div
          className="absolute inset-y-0 left-0 transition-all duration-700 ease-out rounded-full"
          style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.25 }}
        />
      </div>
    );
  }
  
  return (
    <div className="flex-1 h-[8px] rounded-full relative transition-all duration-300 bg-[#151d29] overflow-visible"
         title={income ? `${Math.round(rawPct)}% of target` : `${Math.round(rawPct)}% used`}>
      <div
        className="absolute inset-y-0 left-0 transition-all duration-700 ease-out rounded-full"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
      {!income && isFullOrOver && spent > budget && (
        <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-3 w-1 rounded-full shadow-[0_0_8px_rgba(255,23,68,0.7)] bg-[#ff1744]" />
      )}
    </div>
  );
}

interface CategoriesListProps {
  categories: Category[];
  incomeCategories: Category[];
  selectedCategoryId: string | null;
  onSelect: (id: string | null) => void;
  onSectionFocus: (section: 'expense' | 'income') => void;
  /** Which section the summary ring shows: spending or income. */
  activeSection?: 'expense' | 'income';
  onEdit: (cat: Category) => void;
  onToggleInlineEditMode: () => void;
  isEditMode: boolean;
  onCreateSubcategory: (parentId: string, payload: Omit<SubCategory, 'id' | 'spent'>) => void;
  onUpdateSubcategory: (parentId: string, subId: string, payload: Partial<Pick<SubCategory, 'label' | 'budget' | 'emoji' | 'color'>>) => void;
  totalSpent: number;
  totalBudget: number;
  currencyCode: string;
  /** Categories created during this visit. Cleared by leaving the page or refreshing. */
  freshIds?: string[];
}

type EditingSubState = {
  section: 'expense' | 'income';
  parentId: string;
  subId: string;
};

type InlineDraft = {
  label: string;
  budget: string;
};

type GhostDraft = {
  label: string;
  budget: string;
};

export default function CategoriesList({ 
  categories, 
  incomeCategories,
  selectedCategoryId, 
  onSelect, 
  onSectionFocus,
  activeSection = 'expense',
  onEdit, 
  onToggleInlineEditMode,
  isEditMode,
  onCreateSubcategory,
  onUpdateSubcategory,
  totalSpent, 
  totalBudget,
  currencyCode,
  freshIds = [],
}: CategoriesListProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortState>(loadSort);
  // The category the spending ring is opened into (null: all categories).
  const [donutFocusId, setDonutFocusId] = useState<string | null>(null);
  // The ring shows spending or income, following the section last tapped.
  const isIncomeChart = activeSection === 'income';
  const chartCategories = isIncomeChart ? incomeCategories : categories;
  const chartAmount = isIncomeChart ? incomeCategories.reduce((sum, c) => sum + c.spent, 0) : totalSpent;
  const chartTarget = isIncomeChart ? incomeCategories.reduce((sum, c) => sum + c.budget, 0) : totalBudget;
  const donutFocus = donutFocusId ? chartCategories.find((c) => c.id === donutFocusId) ?? null : null;
  /** Swaps the summary card between spending and income. */
  const showChart = (section: 'expense' | 'income') => {
    if (section === activeSection) return;
    setDonutFocusId(null);
    onSectionFocus(section);
  };
  // A sideways swipe on the summary card swaps the charts: the content follows
  // the finger, slides out, and the other chart slides in from the other side.
  // (A slide around the ring itself belongs to the ring.)
  const SLIDE_MS = 220;
  const cardRef = useRef<HTMLDivElement>(null);
  const [slideX, setSlideX] = useState(0);
  const [slideAnimated, setSlideAnimated] = useState(false);
  const swipe = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);
  /** Slides the current chart out (dir -1: to the left) and the other one in. */
  const slideTo = (section: 'expense' | 'income', dir: 1 | -1) => {
    if (section === activeSection) return;
    const width = cardRef.current?.offsetWidth ?? 320;
    setSlideAnimated(true);
    setSlideX(dir * width);
    window.setTimeout(() => {
      showChart(section);
      setSlideAnimated(false);
      setSlideX(-dir * width);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        setSlideAnimated(true);
        setSlideX(0);
        window.setTimeout(() => setSlideAnimated(false), SLIDE_MS);
      }));
    }, SLIDE_MS);
  };
  const otherSection = activeSection === 'expense' ? 'income' : 'expense';
  const onCardTouchStart = (e: React.TouchEvent) => {
    const onRing = (e.target as Element).closest('svg');
    swipe.current = onRing ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, horizontal: null };
  };
  const onCardTouchMove = (e: React.TouchEvent) => {
    const start = swipe.current;
    if (!start) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if (start.horizontal === null && Math.hypot(dx, dy) > 8) start.horizontal = Math.abs(dx) > Math.abs(dy);
    if (start.horizontal) {
      setSlideAnimated(false);
      setSlideX(dx);
    }
  };
  const onCardTouchEnd = (e: React.TouchEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start?.horizontal) return;
    const dx = e.changedTouches[0].clientX - start.x;
    if (Math.abs(dx) > 60) {
      slideTo(otherSection, dx < 0 ? -1 : 1);
    } else {
      setSlideAnimated(true);
      setSlideX(0);
      window.setTimeout(() => setSlideAnimated(false), SLIDE_MS);
    }
  };
  const changeSort = (key: Exclude<SortKey, 'activity'>, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = nextSort(sort, key);
    setSort(next);
    try { localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(next)); } catch { /* storage may be unavailable */ }
  };
  const sortArrow = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : '');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [collapsedSections, setCollapsedSections] = useState<{ expense: boolean; income: boolean }>({ expense: false, income: false });
  const [creatingParentId, setCreatingParentId] = useState<string | null>(null);
  const [editingSub, setEditingSub] = useState<EditingSubState | null>(null);
  const [inlineDraft, setInlineDraft] = useState<InlineDraft>({ label: '', budget: '' });
  const [ghostDrafts, setGhostDrafts] = useState<Record<string, GhostDraft>>({});
  const ghostInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const scopedKey = (section: 'expense' | 'income', id: string): string => `${section}:${id}`;

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isEditMode) {
      setCreatingParentId(null);
      setEditingSub(null);
      setInlineDraft({ label: '', budget: '' });
    }
  }, [isEditMode]);

  useEffect(() => {
    if (editingSub && selectedCategoryId !== editingSub.subId) {
      setEditingSub(null);
      setInlineDraft({ label: '', budget: '' });
    }
    if (creatingParentId && selectedCategoryId !== creatingParentId) {
      setCreatingParentId(null);
      setInlineDraft({ label: '', budget: '' });
    }
  }, [selectedCategoryId, editingSub, creatingParentId]);

  const toggleExpand = (section: 'expense' | 'income', id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = scopedKey(section, id);
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSection = (section: 'expense' | 'income', e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const startCreateSub = (section: 'expense' | 'income', cat: Category, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = scopedKey(section, cat.id);
    setExpandedIds(prev => new Set(prev).add(key));
    setCreatingParentId(key);
    setEditingSub(null);
    setInlineDraft({ label: '', budget: '' });
  };

  const startEditSub = (section: 'expense' | 'income', parentId: string, sub: SubCategory) => {
    setCreatingParentId(null);
    setEditingSub({ section, parentId, subId: sub.id });
    setInlineDraft({ label: sub.label, budget: String(sub.budget) });
  };

  const cancelInline = () => {
    setCreatingParentId(null);
    setEditingSub(null);
    setInlineDraft({ label: '', budget: '' });
  };

  const saveInlineCreate = (cat: Category) => {
    const name = inlineDraft.label.trim();
    if (!name) return;
    const parsedBudget = Number.parseFloat(inlineDraft.budget);
    onCreateSubcategory(cat.id, {
      label: name,
      budget: Number.isNaN(parsedBudget) ? 0 : parsedBudget,
      emoji: cat.emoji,
      color: cat.color,
    });
    cancelInline();
  };

  const saveInlineEdit = (cat: Category, sub: SubCategory) => {
    const name = inlineDraft.label.trim();
    if (!name) return;
    const parsedBudget = Number.parseFloat(inlineDraft.budget);
    onUpdateSubcategory(cat.id, sub.id, {
      label: name,
      budget: Number.isNaN(parsedBudget) ? sub.budget : parsedBudget,
    });
    cancelInline();
  };

  const getGhostDraft = (key: string): GhostDraft => {
    return ghostDrafts[key] ?? { label: '', budget: '' };
  };

  const updateGhostDraft = (key: string, next: Partial<GhostDraft>) => {
    setGhostDrafts(prev => ({
      ...prev,
      [key]: { ...getGhostDraft(key), ...next },
    }));
  };

  const saveGhostSub = (section: 'expense' | 'income', cat: Category) => {
    const key = scopedKey(section, cat.id);
    const draft = getGhostDraft(key);
    const name = draft.label.trim();
    if (!name) return;
    const parsedBudget = Number.parseFloat(draft.budget);
    onCreateSubcategory(cat.id, {
      label: name,
      budget: Number.isNaN(parsedBudget) ? 0 : parsedBudget,
      emoji: cat.emoji,
      color: cat.color,
    });
    setGhostDrafts(prev => ({ ...prev, [key]: { label: '', budget: '' } }));
    setTimeout(() => {
      ghostInputRefs.current[key]?.focus();
    }, 0);
  };

  function renderSection(section: 'expense' | 'income', title: string, sectionCategories: Category[]) {
    const isCollapsed = collapsedSections[section];
    const amountLabel = section === 'income' ? 'Earned' : 'Spent';
    const limitLabel = section === 'income' ? 'Target' : 'Budget';

    return (
      <div className="flex-1">
        <div
          className="flex items-center gap-3 px-4 md:px-6 py-2.5 md:py-2 border-b border-white/[0.03] sticky top-0 bg-[#010810]/90 backdrop-blur-md z-20 cursor-pointer hover:bg-white/[0.02] transition-colors"
          onClick={() => {
            if (activeSection !== section) setDonutFocusId(null);
            onSectionFocus(section);
            onSelect(null);
          }}
        >
          <div className={`flex items-center gap-1.5 min-w-0 text-[11px] uppercase font-semibold tracking-[0.08em] text-[#4e617d] ${isMobile ? 'flex-1' : 'w-40 md:w-52'}`}>
            <button
              type="button"
              className="w-5 h-5 flex items-center justify-center text-white/60 hover:text-white transition-colors"
              onClick={(e) => toggleSection(section, e)}
              title={isCollapsed ? `Expand ${title}` : `Collapse ${title}`}
            >
              <span
                className="material-symbols-outlined text-[18px] transition-transform duration-200"
                style={{ transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}
              >
                expand_more
              </span>
            </button>
            <button
              type="button"
              className={`min-w-0 truncate uppercase hover:text-white transition-colors ${activeSection === section ? 'text-white/80' : ''}`}
              onClick={(e) => {
                // The first tap shows this section in the ring; once shown, a tap sorts by name.
                if (activeSection !== section) {
                  e.stopPropagation();
                  setDonutFocusId(null);
                  onSectionFocus(section);
                  onSelect(null);
                  return;
                }
                changeSort('name', e);
              }}
              title={activeSection === section ? 'Sort by name' : `Show ${title.toLowerCase()} in the chart`}
            >
              {title}{sortArrow('name')}
            </button>
          </div>
          
          <button type="button" className="w-20 text-right text-[11px] uppercase font-semibold tracking-[0.08em] text-[#4e617d] shrink-0 hover:text-white transition-colors" onClick={(e) => changeSort('spent', e)} title={`Sort by ${amountLabel.toLowerCase()}`}>{amountLabel}{sortArrow('spent')}</button>
          {isMobile && (
            <button type="button" className="w-20 text-right text-[11px] uppercase font-semibold tracking-[0.08em] text-[#4e617d] shrink-0 hover:text-white transition-colors" onClick={(e) => changeSort('budget', e)} title={`Sort by ${limitLabel.toLowerCase()}`}>{limitLabel}{sortArrow('budget')}</button>
          )}

          {!isMobile && (
            <>
              <div className="flex-1 mx-8 text-center text-[11px] uppercase font-semibold tracking-[0.08em] text-[#4e617d]">Progress</div>
              <button type="button" className="w-20 text-right text-[11px] uppercase font-semibold tracking-[0.08em] text-[#4e617d] shrink-0 hover:text-white transition-colors" onClick={(e) => changeSort('budget', e)} title={`Sort by ${limitLabel.toLowerCase()}`}>{limitLabel}{sortArrow('budget')}</button>
            </>
          )}
        </div>

        {!isCollapsed && (
          <div className="pb-8">
            {(() => {
              const matched = sectionCategories.filter(cat => cat.label.toLowerCase().includes(search.toLowerCase()));
              // A chosen order applies to every row; the usual order keeps new ones on top.
              if (sort.key !== 'activity') return sortCategories(matched, sort);
              const { fresh, rest } = partitionFresh(matched, freshIds);
              rest.sort(compareByActivity);
              return [...fresh, ...rest];
            })()
              .map(cat => {
                const matchedSubs = [...(cat.subcategories ?? [])];
                const { fresh: freshSubs, rest: restSubs } = partitionFresh(matchedSubs, freshIds);
                restSubs.sort(compareByActivity);
                const subcategories = sort.key !== 'activity' ? sortCategories(matchedSubs, sort) : [...freshSubs, ...restSubs];
                const hasSubcategories = subcategories.length > 0;
                const isExpanded = expandedIds.has(scopedKey(section, cat.id));
                const isParentSelected = selectedCategoryId === cat.id;
                const showSubcategorySection = isExpanded && (hasSubcategories || (isEditMode && isParentSelected));

                return (
                  <div key={cat.id}>
                    <div
                      className={`px-4 md:px-6 py-3 md:py-2 cursor-pointer transition-all duration-300 relative ${isMobile ? '' : 'flex items-center'} ${isParentSelected ? 'bg-white/[0.05] border-l-2 border-blue-500/50' : 'hover:bg-white/[0.02] border-l-2 border-transparent'}`}
                      onClick={() => {
                        onSectionFocus(section);
                        onSelect(cat.id);
                      }}
                    >
                      <div className={`flex items-center gap-3 min-w-0 ${isMobile ? '' : 'w-40 md:w-52 shrink-0'}`}>
                        <div className="w-4 h-4 flex items-center justify-center shrink-0">
                          {hasSubcategories ? (
                            <button
                              type="button"
                              className="w-4 h-4 flex items-center justify-center text-white/30 hover:text-white/70 transition-colors"
                              onClick={(e) => toggleExpand(section, cat.id, e)}
                            >
                              <span
                                className="material-symbols-outlined text-[16px] transition-transform duration-200"
                                style={{ transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}
                              >
                                expand_more
                              </span>
                            </button>
                          ) : null}
                        </div>
                        <span
                          className="w-8 h-8 md:w-7 md:h-7 rounded-lg flex items-center justify-center text-[16px] md:text-[13px] leading-none shrink-0"
                          style={colorTile(cat.color)}
                          title={`Colour ${cat.color}`}
                        >
                          {cat.emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold tracking-tight text-white">{cat.label}</span>
                          {cat.createdAt && (
                            <span className="block truncate text-[10px] font-medium text-[#4e617d]">
                              Registered {formatRegistered(cat.createdAt)}
                            </span>
                          )}
                        </span>
                        {isMobile && (
                          <div className="w-20 shrink-0 text-right text-[13px] font-semibold tabular-nums text-white">
                            {fmt(cat.spent, currencyCode)}
                          </div>
                        )}
                        {isMobile && (
                          <div className="w-20 shrink-0 text-right text-[13px] font-semibold tabular-nums text-white/60">
                            {fmt(cat.budget, currencyCode)}
                          </div>
                        )}
                      </div>
                      {isMobile && (
                        <div className="mt-2 ml-7">
                          <ProgressBar spent={cat.spent} budget={cat.budget} recurring={cat.isRecurring} income={section === 'income'} />
                        </div>
                      )}

                      {!isMobile && (
                      <div className="w-20 text-right shrink-0 font-black text-[12px] tabular-nums text-white">
                        {fmt(cat.spent, currencyCode)}
                      </div>
                      )}

                      {!isMobile && (
                        <>
                          <div className="flex-1 mx-8 min-w-[120px]"><ProgressBar spent={cat.spent} budget={cat.budget} recurring={cat.isRecurring} income={section === 'income'} /></div>
                          <div className="w-20 text-right shrink-0 font-bold text-[12px] tabular-nums text-[#4e617d]">{fmt(cat.budget, currencyCode)}</div>
                        </>
                      )}
                    </div>

                    {showSubcategorySection && (
                      <div className="bg-white/[0.01]">
                        {subcategories.map((sub, idx) => {
                          const isLast = idx === subcategories.length - 1;
                          return (
                            <div
                              key={sub.id}
                              className={`flex items-center gap-3 px-4 md:px-6 py-2.5 md:py-1.5 cursor-pointer transition-all duration-300 ${selectedCategoryId === sub.id ? 'bg-white/[0.08]' : 'hover:bg-white/[0.02]'}`}
                              onClick={() => {
                                onSectionFocus(section);
                                onSelect(sub.id);
                              }}
                            >
                              <div className={`flex items-center min-w-0 self-stretch ${isMobile ? 'flex-1' : 'w-40 md:w-52 shrink-0'}`}>
                                <div className="w-4 shrink-0 self-stretch flex flex-col items-center">
                                  <div className={`w-px bg-white/[0.07] ${isLast ? 'h-1/2' : 'h-full'}`} />
                                </div>
                                <div className="w-3 h-px bg-white/[0.07] shrink-0" />
                                <div className="flex items-center gap-2 ml-1 min-w-0">
                                  <span
                                    className="w-6 h-6 rounded-md flex items-center justify-center text-[12px] leading-none shrink-0"
                                    style={colorTile(cat.color, true)}
                                  >
                                    {sub.emoji}
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-[12px] text-white/60 font-medium tracking-tight truncate">{sub.label}</span>
                                    {sub.createdAt && (
                                      <span className="block truncate text-[10px] text-[#4e617d]">Registered {formatRegistered(sub.createdAt)}</span>
                                    )}
                                  </span>
                                </div>
                              </div>
                              <div className="w-20 text-right shrink-0 font-semibold text-[12px] tabular-nums text-white/70">{fmt(sub.spent, currencyCode)}</div>
                              {isMobile && (
                                <div className="w-20 shrink-0 text-right text-[12px] font-semibold tabular-nums text-white/45">{fmt(sub.budget, currencyCode)}</div>
                              )}
                              {!isMobile && (
                                <>
                                  <div className="flex-1 mx-8 min-w-[120px]"><ProgressBar spent={sub.spent} budget={sub.budget} recurring={sub.isRecurring} income={section === 'income'} /></div>
                                  <div className="w-20 text-right shrink-0 font-bold text-[11px] tabular-nums text-white/35">{fmt(sub.budget, currencyCode)}</div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col overflow-hidden bg-[#010810]/50 h-full">
      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Category Summary Aggregated Block */}
        <div
          className="px-4 md:px-6 py-4 md:py-2 cursor-pointer group"
          onClick={() => onSelect(null)}
        >
          <div
            ref={cardRef}
            className="relative overflow-hidden bg-[#050b14]/50 border border-white/5 rounded-2xl p-4 md:p-5 group-hover:bg-white/[0.02] transition-colors duration-500 shadow-2xl"
            style={{ touchAction: 'pan-y' }}
            onTouchStart={onCardTouchStart}
            onTouchMove={onCardTouchMove}
            onTouchEnd={onCardTouchEnd}
          >
            <div
              className="flex items-center justify-between"
              style={{
                transform: `translateX(${slideX}px)`,
                transition: slideAnimated ? `transform ${SLIDE_MS}ms ease-out` : 'none',
              }}
            >
            <div className="flex-1 min-w-0">
              <div className="text-[20px] md:text-[28px] font-bold text-white leading-none mb-1 truncate">{fmt(donutFocus ? donutFocus.spent : chartAmount, currencyCode)}</div>
              <div className="text-[10px] font-semibold text-[#4e617d] uppercase tracking-[0.12em] truncate">
                {donutFocus
                  ? `${isIncomeChart ? 'from' : 'on'} ${donutFocus.label}`
                  : `${isIncomeChart ? 'earned' : 'spent'} in ${new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date())}`}
              </div>
            </div>

            <div className={`${isMobile ? 'scale-75 -mx-8' : 'scale-90'} transition-transform duration-500 shrink-0`}>
              <CategoryDonut
                key={activeSection}
                categories={chartCategories}
                totalBudget={chartTarget}
                focusId={donutFocus ? donutFocus.id : null}
                onFocusChange={setDonutFocusId}
                onOpen={(id) => onSelect(id)}
                formatAmount={(n) => fmt(n, currencyCode)}
              />
            </div>

            <div className="flex-1 text-right min-w-0">
              <div className="text-[20px] md:text-[28px] font-bold text-white/40 leading-none mb-1 truncate">{fmt(donutFocus ? donutFocus.budget : chartTarget, currencyCode)}</div>
              <div className="text-[10px] font-semibold text-[#4e617d] uppercase tracking-[0.12em] opacity-60">{isIncomeChart ? 'target' : 'budgeted'}</div>
            </div>
            </div>
            {/* Which chart is on show; a dot can also be tapped. */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
              {(['expense', 'income'] as const).map((section) => (
                <button
                  key={section}
                  type="button"
                  aria-label={section === 'expense' ? 'Show spending' : 'Show income'}
                  onClick={(e) => { e.stopPropagation(); slideTo(section, section === 'income' ? -1 : 1); }}
                  className="p-1"
                >
                  <span className={`block h-1.5 rounded-full transition-all duration-300 ${activeSection === section ? 'w-4 bg-white/70' : 'w-1.5 bg-white/20'}`} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {renderSection('expense', 'Regular Categories', categories)}
        {renderSection('income', 'Income Categories', incomeCategories)}
        {/* Phones: room under the last row so the bottom navigation never covers it. */}
        <div aria-hidden className="md:hidden shrink-0" style={{ height: 'calc(96px + env(safe-area-inset-bottom))' }} />
      </div>
    </div>
  );
}
