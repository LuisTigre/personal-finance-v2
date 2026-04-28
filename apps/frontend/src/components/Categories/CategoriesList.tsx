import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '../../lib/currency';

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
}

function fmt(num: number, currencyCode: string) {
  return formatMoney(num, currencyCode, {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  });
}

function ProgressBar({ spent, budget, color, recurring = false }: { spent: number; budget: number; color: string; recurring?: boolean }) {
  if (budget <= 0) return <div className="flex-1 h-[6px] bg-[#151d29] rounded-full" />;
  const rawPct = (spent / budget) * 100;
  const pct = Math.min(100, rawPct);
  const isFullOrOver = spent >= budget;

  if (recurring) {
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
         title={`${Math.round(rawPct)}% used`}>
      <div
        className="absolute inset-y-0 left-0 transition-all duration-700 ease-out rounded-full"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
      {isFullOrOver && spent > budget && (
        <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-3 w-1 rounded-full shadow-[0_0_8px_rgba(255,23,68,0.7)] bg-[#ff1744]" />
      )}
    </div>
  );
}

function SegmentDonut({ categories, totalBudget }: { categories: Category[]; totalBudget: number }) {
  const categoriesWithSpend = categories.filter(c => c.spent > 0);
  let currentOffset = 0;
  const radius = 40;
  const circumference = 2 * Math.PI * radius; 

  return (
    <div className="relative w-40 h-40">
       <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="white" strokeWidth="10" strokeOpacity="0.05" />
          {categoriesWithSpend.map(cat => {
            const pct = (cat.spent / totalBudget);
            const dashArray = `${pct * circumference} ${circumference}`;
            const dashOffset = -currentOffset;
            currentOffset += pct * circumference;
            return (
              <circle 
                key={cat.id}
                cx="50" cy="50" r={radius}
                fill="none"
                stroke={cat.color}
                strokeWidth="12"
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            );
          })}
       </svg>
    </div>
  );
}

interface CategoriesListProps {
  categories: Category[];
  incomeCategories: Category[];
  selectedCategoryId: string | null;
  onSelect: (id: string | null) => void;
  onSectionFocus: (section: 'expense' | 'income') => void;
  onEdit: (cat: Category) => void;
  onToggleInlineEditMode: () => void;
  isEditMode: boolean;
  onCreateSubcategory: (parentId: string, payload: Omit<SubCategory, 'id' | 'spent'>) => void;
  onUpdateSubcategory: (parentId: string, subId: string, payload: Partial<Pick<SubCategory, 'label' | 'budget' | 'emoji' | 'color'>>) => void;
  totalSpent: number;
  totalBudget: number;
  currencyCode: string;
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
  onEdit, 
  onToggleInlineEditMode,
  isEditMode,
  onCreateSubcategory,
  onUpdateSubcategory,
  totalSpent, 
  totalBudget,
  currencyCode,
}: CategoriesListProps) {
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [collapsedSections, setCollapsedSections] = useState<{ expense: boolean; income: boolean }>({ expense: false, income: false });
  const [creatingParentId, setCreatingParentId] = useState<string | null>(null);
  const [editingSub, setEditingSub] = useState<EditingSubState | null>(null);
  const [inlineDraft, setInlineDraft] = useState<InlineDraft>({ label: '', budget: '' });
  const [ghostDrafts, setGhostDrafts] = useState<Record<string, GhostDraft>>({});
  const ghostInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const scopedKey = (section: 'expense' | 'income', id: string): string => `${section}:${id}`;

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

  const renderSection = (section: 'expense' | 'income', title: string, sectionCategories: Category[]) => {
    const isCollapsed = collapsedSections[section];
    const amountLabel = section === 'income' ? 'Earned' : 'Spent';
    const limitLabel = section === 'income' ? 'Target' : 'Budget';

    return (
      <div className="flex-1">
        <div
          className="flex items-center px-6 py-2 border-b border-white/[0.03] sticky top-0 bg-[#010810] z-20 cursor-pointer hover:bg-white/[0.02] transition-colors"
          onClick={() => {
            onSectionFocus(section);
            onSelect(null);
          }}
        >
          <div className="flex items-center gap-1.5 app-text-label w-52">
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
            {title}
          </div>
          <div className="w-20 text-right app-text-label shrink-0">{amountLabel}</div>
          <div className="flex-1 mx-8 text-center app-text-label">Progress</div>
          <div className="w-20 text-right app-text-label shrink-0">{limitLabel}</div>
        </div>

        {!isCollapsed && (
          <div className="pb-10">
            {sectionCategories
              .filter(cat => cat.label.toLowerCase().includes(search.toLowerCase()))
              .map(cat => {
                const subcategories = cat.subcategories ?? [];
                const hasSubcategories = subcategories.length > 0;
                const isExpanded = expandedIds.has(scopedKey(section, cat.id));
                const isParentSelected = selectedCategoryId === cat.id;
                const showSubcategorySection = isExpanded && (hasSubcategories || (isEditMode && isParentSelected));

                return (
                  <div key={cat.id}>
                    <div
                      className={`table-row-condensed border-l-4 ${selectedCategoryId === cat.id ? 'is-selected' : ''}`}
                      onClick={() => {
                        onSectionFocus(section);
                        onSelect(cat.id);
                      }}
                      onDoubleClick={() => {
                        onSectionFocus(section);
                        onSelect(cat.id);
                        onToggleInlineEditMode();
                      }}
                    >
                      <div className="flex items-center gap-3 w-52 shrink-0">
                        <div className="w-4 h-4 flex items-center justify-center shrink-0">
                          {hasSubcategories ? (
                            <button
                              type="button"
                              className="w-4 h-4 flex items-center justify-center text-white/30 hover:text-white/70 transition-colors"
                              onClick={(e) => toggleExpand(section, cat.id, e)}
                              title={isExpanded ? 'Collapse subcategories' : 'Expand subcategories'}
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
                          className="text-[13px] transition-transform hover:scale-125 cursor-pointer"
                          onClick={(e) => { e.stopPropagation(); onEdit(cat); }}
                        >
                          {cat.emoji}
                        </span>
                        <span className="table-text-primary ml-1">{cat.label}</span>
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                        {isEditMode && isParentSelected && (
                          <button
                            type="button"
                            className="ml-auto h-6 px-2 flex items-center justify-center rounded-md text-[10px] font-bold uppercase tracking-[0.6px] text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                            onClick={(e) => startCreateSub(section, cat, e)}
                            title="Add subcategory"
                          >
                            Edit
                          </button>
                        )}
                        {hasSubcategories && (
                          <span className="text-[10px] text-white/25 font-mono tabular-nums">{subcategories.length}</span>
                        )}
                      </div>
                      <div className="w-20 text-right shrink-0 app-text-data !w-20">{fmt(cat.spent, currencyCode)}</div>
                      <div className="flex-1 mx-8 min-w-[120px]"><ProgressBar spent={cat.spent} budget={cat.budget} color={cat.color} recurring={cat.isRecurring} /></div>
                      <div className="w-20 text-right shrink-0 app-text-data !w-20 !text-white/60">{fmt(cat.budget, currencyCode)}</div>
                    </div>

                    {showSubcategorySection && (
                      <div>
                        {isEditMode && isParentSelected && creatingParentId === scopedKey(section, cat.id) && (
                          <div className="table-row-condensed border-l-4 !border-l-transparent !py-[6px] bg-white/[0.01]">
                            <div className="flex items-center w-52 shrink-0 self-stretch">
                              <div className="w-4 shrink-0 self-stretch flex flex-col items-center">
                                <div className="w-px h-full bg-white/[0.07]" />
                              </div>
                              <div className="w-3 h-px bg-white/[0.07] shrink-0" />
                              <input
                                autoFocus
                                value={inlineDraft.label}
                                onChange={(e) => setInlineDraft(prev => ({ ...prev, label: e.target.value }))}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveInlineCreate(cat);
                                  if (e.key === 'Escape') cancelInline();
                                }}
                                placeholder="New subcategory"
                                className="ml-2 w-full bg-transparent border-b border-white/10 focus:border-[#5b96f1] outline-none text-[12px] text-white placeholder:text-white/25"
                              />
                            </div>
                            <div className="w-20 text-right shrink-0 app-text-data !w-20 !text-[11px] !text-white/30">--</div>
                            <div className="flex-1 mx-8 min-w-[120px] text-[10px] text-white/35 uppercase tracking-wider">Press Enter to save</div>
                            <div className="w-20 shrink-0 !w-20">
                              <input
                                value={inlineDraft.budget}
                                onChange={(e) => setInlineDraft(prev => ({ ...prev, budget: e.target.value }))}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveInlineCreate(cat);
                                  if (e.key === 'Escape') cancelInline();
                                }}
                                placeholder="0"
                                className="w-full text-right bg-transparent border-b border-white/10 focus:border-[#5b96f1] outline-none text-[11px] text-white/80"
                              />
                            </div>
                          </div>
                        )}

                        {subcategories.map((sub, idx) => {
                          const isLast = idx === subcategories.length - 1;
                          const isSubSelected = selectedCategoryId === sub.id;
                          const isInlineEditing = isEditMode && isSubSelected && editingSub?.section === section && editingSub?.parentId === cat.id && editingSub.subId === sub.id;

                          if (isInlineEditing) {
                            return (
                              <div
                                key={sub.id}
                                className="table-row-condensed border-l-4 !border-l-transparent !py-[6px] bg-white/[0.01]"
                              >
                                <div className="flex items-center w-52 shrink-0 self-stretch">
                                  <div className="w-4 shrink-0 self-stretch flex flex-col items-center">
                                    <div className={`w-px bg-white/[0.07] ${isLast ? 'h-1/2' : 'h-full'}`} />
                                  </div>
                                  <div className="w-3 h-px bg-white/[0.07] shrink-0" />
                                  <input
                                    autoFocus
                                    value={inlineDraft.label}
                                    onChange={(e) => setInlineDraft(prev => ({ ...prev, label: e.target.value }))}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveInlineEdit(cat, sub);
                                      if (e.key === 'Escape') cancelInline();
                                    }}
                                    placeholder="Subcategory name"
                                    className="ml-2 w-full bg-transparent border-b border-white/10 focus:border-[#5b96f1] outline-none text-[12px] text-white placeholder:text-white/25"
                                  />
                                </div>
                                <div className="w-20 text-right shrink-0 app-text-data !w-20 !text-[11px] !text-white/30">{fmt(sub.spent, currencyCode)}</div>
                                <div className="flex-1 mx-8 min-w-[120px] text-[10px] text-white/35 uppercase tracking-wider">Enter to save, Esc to cancel</div>
                                <div className="w-20 shrink-0 !w-20">
                                  <input
                                    value={inlineDraft.budget}
                                    onChange={(e) => setInlineDraft(prev => ({ ...prev, budget: e.target.value }))}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveInlineEdit(cat, sub);
                                      if (e.key === 'Escape') cancelInline();
                                    }}
                                    placeholder="0"
                                    className="w-full text-right bg-transparent border-b border-white/10 focus:border-[#5b96f1] outline-none text-[11px] text-white/80"
                                  />
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={sub.id}
                              className={`table-row-condensed border-l-4 !border-l-transparent !py-[5px] ${selectedCategoryId === sub.id ? 'is-selected' : ''}`}
                              onClick={() => {
                                onSectionFocus(section);
                                onSelect(sub.id);
                                if (isEditMode) startEditSub(section, cat.id, sub);
                              }}
                              onDoubleClick={() => {
                                onSectionFocus(section);
                                onSelect(sub.id);
                                onToggleInlineEditMode();
                              }}
                            >
                              <div className="flex items-center w-52 shrink-0 self-stretch">
                                <div className="w-4 shrink-0 self-stretch flex flex-col items-center">
                                  <div className={`w-px bg-white/[0.07] ${isLast ? 'h-1/2' : 'h-full'}`} />
                                </div>
                                <div className="w-3 h-px bg-white/[0.07] shrink-0" />
                                <div className="flex items-center gap-2 ml-1 min-w-0">
                                  <span className="text-[12px] opacity-60 shrink-0">{sub.emoji}</span>
                                  <span className="text-[12px] text-white/50 font-medium tracking-tight truncate">{sub.label}</span>
                                </div>
                              </div>
                              <div className="w-20 text-right shrink-0 app-text-data !w-20 !text-[11px] !text-white/45">{fmt(sub.spent, currencyCode)}</div>
                              <div className="flex-1 mx-8 min-w-[120px]"><ProgressBar spent={sub.spent} budget={sub.budget} color={sub.color} recurring={sub.isRecurring} /></div>
                              <div className="w-20 text-right shrink-0 app-text-data !w-20 !text-[11px] !text-white/35">{fmt(sub.budget, currencyCode)}</div>
                            </div>
                          );
                        })}

                        {isEditMode && isParentSelected && (
                          <div className="table-row-condensed border-l-4 !border-l-transparent !py-[6px] opacity-70 hover:opacity-100 transition-opacity">
                            <div className="flex items-center w-52 shrink-0 self-stretch">
                              <div className="w-4 shrink-0 self-stretch flex flex-col items-center">
                                <div className="w-px h-full bg-white/[0.05]" />
                              </div>
                              <div className="w-3 h-px bg-white/[0.05] shrink-0" />
                              <input
                                ref={(el) => { ghostInputRefs.current[scopedKey(section, cat.id)] = el; }}
                                value={getGhostDraft(scopedKey(section, cat.id)).label}
                                onChange={(e) => updateGhostDraft(scopedKey(section, cat.id), { label: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveGhostSub(section, cat);
                                }}
                                placeholder="Add subcategory and press Enter"
                                className="ml-2 w-full bg-transparent border-b border-dashed border-white/10 focus:border-[#5b96f1] outline-none text-[12px] text-white/75 placeholder:text-white/25"
                              />
                            </div>
                            <div className="w-20 text-right shrink-0 app-text-data !w-20 !text-[11px] !text-white/25">--</div>
                            <div className="flex-1 mx-8 min-w-[120px] text-[10px] text-white/30 uppercase tracking-wider">Rapid entry</div>
                            <div className="w-20 shrink-0 !w-20">
                              <input
                                value={getGhostDraft(scopedKey(section, cat.id)).budget}
                                onChange={(e) => updateGhostDraft(scopedKey(section, cat.id), { budget: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveGhostSub(section, cat);
                                }}
                                placeholder="0"
                                className="w-full text-right bg-transparent border-b border-dashed border-white/10 focus:border-[#5b96f1] outline-none text-[11px] text-white/70"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col overflow-hidden bg-[#010810]/50 h-full">
      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Category Summary Aggregated Block */}
        <div
          className="px-6 py-2 cursor-pointer group"
          onClick={() => onSelect(null)}
        >
          <div className="bg-[#050b14]/50 border border-white/5 rounded-xl p-5 flex items-center justify-between group-hover:bg-white/[0.02] transition-colors">
            <div className="flex-1">
              <div className="app-text-title !text-[28px] mb-1">{fmt(totalSpent, currencyCode)}</div>
              <div className="app-text-label !lowercase">spent in Nov</div>
            </div>

            <div className="scale-60 -mx-6 shrink-0">
              <SegmentDonut categories={categories} totalBudget={totalBudget} />
            </div>

            <div className="flex-1 text-right">
              <div className="app-text-title !text-[28px] mb-1">{fmt(totalBudget, currencyCode)}</div>
              <div className="app-text-label !lowercase">total budget</div>
            </div>
          </div>
        </div>

        {renderSection('expense', 'Regular Categories', categories)}
        {renderSection('income', 'Income Categories', incomeCategories)}
      </div>
    </div>
  );
}
