import { useState, useRef, useEffect, useMemo } from 'react';
import type { Transaction } from '../../data/transactions';
import { updateTransactionDescription } from '../../api/transactionService-extras';
import TransactionRow, { type TransactionRowItem } from './TransactionRow';
import { useTags } from '../../contexts/TagsContext';
import { TagPicker } from './TagPicker';
import { GoalPicker } from './GoalPicker';
import { CategoryPicker } from './CategoryPicker';
import { AccountPicker } from './AccountPicker';
import { useGoals } from '../../contexts/GoalsContext';
import { useRules, type Frequency, type AutoReviewType } from '../../contexts/RulesContext';
import { useRecurringEvents } from '../../contexts/RecurringEventsContext';
import { useHeaderSetters } from '../../contexts/HeaderActionsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { resolveCategoryVisual } from '../../lib/categoryColor';
import { formatMoney, getCurrencySymbol } from '../../lib/currency';
import { getInstitutionByProvider, BankMark } from '../../lib/bankInstitutions';
import { mapApiTransactionToTransaction } from '../../lib/transactions';
import { presentLineItem } from '../../lib/itemView';
import { updateTransactionDetails } from '../../api/transactionService';

interface Props {
  transaction: Transaction | null;
  itemContext?: { parentMerchant: string; parentAmount: string; parentDateLabel: string; itemCount: number } | null;
  itemChildrenByParent?: Record<string, TransactionRowItem[]>;
  onTagsChange?: (tagIds: string[]) => void | Promise<void>;
  onGoalChange?: (goalId: string | undefined) => void;
  onToggleReview?: () => void;
  onMerchantClick?: (merchant: string) => void;
  onClose?: () => void;
  onIdentityChange?: (id: string, patch: { description?: string; amountValue?: number }) => void;
  onCategoryChange?: (
    id: string,
    category: string,
    categoryEmoji: string,
    categoryClass: string,
    categoryId?: string,
  ) => void | Promise<void>;
}

// ─── Similar-transaction types (computed live from user's transactions) ──────
interface SimilarItem {
  id: string;
  day: string;
  name: string;
  account?: string;
  category?: string;
  categoryEmoji?: string;
  categoryClass?: string;
  amount: string;
  amountValue: number;
}

interface SimilarGroup {
  month: string;
  total: string;
  items: SimilarItem[];
}

type RgbColor = { r: number; g: number; b: number };

const MERCHANT_STOPWORDS = new Set([
  'store', 'shop', 'market', 'supermarket', 'online', 'payment', 'purchase',
  'card', 'debit', 'credit', 'visa', 'mastercard', 'bank', 'ltd', 'llc',
  'sp', 'sa', 'inc', 'co', 'plc', 'the', 'and', 'for', 'with',
]);

// Normalize merchant for grouping: lowercase, strip diacritics/punctuation,
// remove noisy terminal numbers/order fragments, collapse whitespace.
function normalizeMerchant(m: string | undefined | null): string {
  if (!m) return '';
  return m
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+#?\d[\w-]*$/, '')
    .replace(/\b(txn|order|ref|id)\s*\d+\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function merchantTokens(m: string | undefined | null): string[] {
  const normalized = normalizeMerchant(m);
  if (!normalized) return [];
  return normalized
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !MERCHANT_STOPWORDS.has(t));
}

// Expanded merchant similarity model:
// 1) exact normalized match
// 2) containment for known brand prefixes
// 3) weighted token overlap (Jaccard-like)
function isMerchantRelated(target: string, candidate: string): boolean {
  if (!target || !candidate) return false;
  if (target === candidate) return true;
  if (target.length >= 5 && (candidate.includes(target) || target.includes(candidate))) {
    return true;
  }

  const tTokens = merchantTokens(target);
  const cTokens = merchantTokens(candidate);
  if (tTokens.length === 0 || cTokens.length === 0) return false;

  const tSet = new Set(tTokens);
  const cSet = new Set(cTokens);
  let overlap = 0;
  tSet.forEach((token) => {
    if (cSet.has(token)) overlap += 1;
  });

  const union = new Set([...tSet, ...cSet]).size;
  const similarity = union > 0 ? overlap / union : 0;

  return similarity >= 0.4 || (overlap >= 2 && Math.min(tSet.size, cSet.size) <= 3);
}

function transactionMerchantKeys(t: Transaction): string[] {
  const keys = [
    normalizeMerchant(t.merchant),
    normalizeMerchant(t.description),
  ].filter(Boolean);
  return Array.from(new Set(keys));
}

function rgbToCss({ r, g, b }: RgbColor): string {
  return `rgb(${r}, ${g}, ${b})`;
}

function rgbToRgba({ r, g, b }: RgbColor, alpha: number): string {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lerpColor(from: RgbColor, to: RgbColor, t: number): RgbColor {
  return {
    r: Math.round(from.r + (to.r - from.r) * t),
    g: Math.round(from.g + (to.g - from.g) * t),
    b: Math.round(from.b + (to.b - from.b) * t),
  };
}

function isNearWhite(r: number, g: number, b: number): boolean {
  return r > 242 && g > 242 && b > 242;
}

function isNearBlack(r: number, g: number, b: number): boolean {
  return r < 20 && g < 20 && b < 20;
}

function saturationOf(r: number, g: number, b: number): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  if (max === 0) return 0;
  return (max - min) / max;
}

async function extractDominantAccentColor(src: string): Promise<RgbColor | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';

    image.onload = () => {
      try {
        const sampleSize = 44;
        const canvas = document.createElement('canvas');
        canvas.width = sampleSize;
        canvas.height = sampleSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.clearRect(0, 0, sampleSize, sampleSize);
        ctx.drawImage(image, 0, 0, sampleSize, sampleSize);
        const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

        const buckets = new Map<string, { color: RgbColor; weight: number }>();

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          if (a < 28) continue;
          if (isNearWhite(r, g, b) || isNearBlack(r, g, b)) continue;

          const sat = saturationOf(r, g, b);
          if (sat < 0.12) continue;

          const qR = Math.round(r / 24) * 24;
          const qG = Math.round(g / 24) * 24;
          const qB = Math.round(b / 24) * 24;
          const key = `${qR},${qG},${qB}`;

          const alphaWeight = a / 255;
          const weight = alphaWeight * (0.25 + sat * 0.75);
          const prev = buckets.get(key);

          if (prev) {
            prev.weight += weight;
          } else {
            buckets.set(key, {
              color: {
                r: Math.max(0, Math.min(255, qR)),
                g: Math.max(0, Math.min(255, qG)),
                b: Math.max(0, Math.min(255, qB)),
              },
              weight,
            });
          }
        }

        if (buckets.size === 0) {
          resolve(null);
          return;
        }

        const entries = Array.from(buckets.values());
        const best = entries.reduce<{ color: RgbColor; weight: number } | null>((acc, entry) => {
          if (!acc || entry.weight > acc.weight) return entry;
          return acc;
        }, null);

        resolve(best ? best.color : null);
      } catch {
        resolve(null);
      }
    };

    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export default function TransactionDetail({ 
  transaction, 
  itemContext = null,
  itemChildrenByParent = {},
  onTagsChange, 
  onGoalChange, 
  onToggleReview,
  onMerchantClick,
  onClose,
  onIdentityChange,
  onCategoryChange,
}: Props) {
  const [categorySaveState, setCategorySaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [tagSaveState, setTagSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const { getTagById } = useTags();
  const { groups: allGroups, updateTransaction } = useTransactions();
  const { currentEnvironment } = useEnvironment();
  const baseCurrency = currentEnvironment?.baseCurrency || 'PLN';
  const categoryVisual = resolveCategoryVisual(transaction?.categoryClass);
  const institution = useMemo(
    () => getInstitutionByProvider(transaction?.accountProvider),
    [transaction?.accountProvider],
  );
  const [logoAccent, setLogoAccent] = useState<RgbColor | null>(null);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftAmount, setDraftAmount] = useState<string | null>(null);
  const [mobileEditing, setMobileEditing] = useState(false);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);

  useEffect(() => {
    setDraftName(null);
    setDraftAmount(null);
    setMobileEditing(false);
    setIdentityError(null);
  }, [transaction?.id]);

  const saveIdentity = async (patch: { description?: string; amount?: number }) => {
    if (!transaction || !currentEnvironment?.id) return;
    const realId = transaction.id.includes('::')
      ? transaction.id.split('::')[1]
      : transaction.id.split('::')[0];
    setIdentitySaving(true);
    setIdentityError(null);
    try {
      await updateTransactionDetails(currentEnvironment.id, realId, patch);
      onIdentityChange?.(transaction.id, {
        description: patch.description,
        amountValue: patch.amount,
      });
      setDraftName(null);
      setDraftAmount(null);
      setMobileEditing(false);
    } catch (error) {
      console.error('Failed to update transaction details:', error);
      setIdentityError('Could not save this change.');
    } finally {
      setIdentitySaving(false);
    }
  };

  useEffect(() => {
    setCategorySaveState('idle');
    setTagSaveState('idle');
  }, [transaction?.id]);

  useEffect(() => {
    let cancelled = false;

    const src = institution?.logoFile;
    if (!src) {
      setLogoAccent(null);
      return () => {
        cancelled = true;
      };
    }

    void extractDominantAccentColor(src).then((accent) => {
      if (!cancelled) {
        setLogoAccent(accent);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [institution?.logoFile]);

  const accountAccent = useMemo(() => {
    return logoAccent
      || (institution?.brandRgb ?? null)
      || { r: 91, g: 150, b: 241 };
  }, [logoAccent, institution]);

  const [animatedAccent, setAnimatedAccent] = useState<RgbColor>({ r: 91, g: 150, b: 241 });
  const animatedAccentRef = useRef<RgbColor>(animatedAccent);

  useEffect(() => {
    animatedAccentRef.current = animatedAccent;
  }, [animatedAccent]);

  useEffect(() => {
    const from = animatedAccentRef.current;
    const to = accountAccent;
    const same = from.r === to.r && from.g === to.g && from.b === to.b;
    if (same) return;

    let rafId = 0;
    const durationMs = 280;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth ease-out to avoid abrupt final step.
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedAccent(lerpColor(from, to, eased));

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [accountAccent]);

  const accountChipStyle = useMemo(
    () => ({
      borderColor: rgbToRgba(animatedAccent, 0.42),
      backgroundImage: `linear-gradient(135deg, ${rgbToRgba(animatedAccent, 0.26)} 0%, rgba(10, 20, 36, 0.9) 100%)`,
      boxShadow: `0 8px 22px ${rgbToRgba(animatedAccent, 0.22)}`,
    }),
    [animatedAccent],
  );

  const accountIconStyle = useMemo(
    () => ({ color: rgbToCss(animatedAccent) }),
    [animatedAccent],
  );

  const [historyTransactions, setHistoryTransactions] = useState<Transaction[]>([]);
  const [itemNameMatches, setItemNameMatches] = useState<Transaction[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  useEffect(() => {
    if (!transaction || !currentEnvironment?.id) return;

    let isMounted = true;
    setIsHistoryLoading(true);

    // Transaction view keeps store-name history.
    // Item view also loads purchases of the same item name, at any store.
    import('../../api/transactionService').then(({ getTransactionHistory, getSimilarByPurchasedItems }) => {
      const targetMerchant = transaction.merchant;
      const historyRequest = getTransactionHistory(currentEnvironment.id, undefined, targetMerchant || undefined);
      const itemId = transaction.id.includes('::') ? transaction.id.split('::')[1] : null;
      const itemRequest = itemContext && itemId
        ? getSimilarByPurchasedItems(currentEnvironment.id, itemId)
        : Promise.resolve(null);

      Promise.all([historyRequest, itemRequest])
        .then(([history, byItem]) => {
          if (!isMounted) return;
          setHistoryTransactions(history.items.map(t => mapApiTransactionToTransaction(t, baseCurrency)));
          setItemNameMatches(byItem ? byItem.items.map(t => mapApiTransactionToTransaction(t, baseCurrency)) : []);
        })
        .finally(() => {
          if (isMounted) setIsHistoryLoading(false);
        });
    });

    return () => { isMounted = false; };
  }, [transaction?.id, currentEnvironment?.id, transaction?.categoryId, transaction?.merchant, itemContext]);

  const buildSimilarGroups = (matches: Transaction[], nameOf: (t: Transaction) => string) => {
    if (matches.length === 0) return [];

    const byMonth = new Map<string, Transaction[]>();
    for (const t of matches) {
      const d = new Date(t.transactionDate || t.date);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`;
      const bucket = byMonth.get(key) ?? [];
      bucket.push(t);
      byMonth.set(key, bucket);
    }

    const monthLabel = (key: string) => {
      const [y, m] = key.split('-').map(Number);
      return new Date(y, m, 1)
        .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    };
    const dayLabel = (t: Transaction) => {
      const d = new Date(t.transactionDate || t.date);
      return d
        .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
        .toUpperCase();
    };
    const sumTotal = (items: Transaction[]) => {
      const sum = items.reduce((acc, t) => acc + (t.amountValue ?? 0), 0);
      const currency = items[0]?.currency || baseCurrency;
      return formatMoney(sum, currency);
    };

    return Array.from(byMonth.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, items]) => ({
        month: monthLabel(key),
        total: sumTotal(items),
        items: items
          .sort((a, b) =>
            new Date(b.transactionDate || b.date).getTime() -
            new Date(a.transactionDate || a.date).getTime()
          )
          .map<SimilarItem>(t => ({
            day: dayLabel(t),
            id: t.id,
            name: nameOf(t),
            amount: t.amount,
            amountValue: t.amountValue || 0,
            account: t.account,
            category: t.category,
            categoryEmoji: t.categoryEmoji,
            categoryClass: t.categoryClass,
          })),
      }));
  };

  // Transaction view: same store name as before, and the open transaction is left out.
  // Item view: same purchased item name at any store, and the open line stays in the list.
  const similar: SimilarGroup[] = useMemo(() => {
    if (!transaction) return [];
    const realId = transaction.id.split('::')[0];

    if (itemContext) {
      return buildSimilarGroups(itemNameMatches, (t) => {
        const store = presentLineItem(t.description, t.merchant).store.trim();
        return store || t.merchant || t.description || '';
      });
    }

    const target = normalizeMerchant(transaction.merchant);
    if (!target) return [];

    const matches = historyTransactions.filter((t) => {
      if (t.id === realId) return false;
      const keys = transactionMerchantKeys(t);
      return keys.some((candidate) => isMerchantRelated(target, candidate));
    });

    return buildSimilarGroups(matches, (t) => t.description || t.merchant);
  }, [transaction, itemContext, historyTransactions, itemNameMatches]);



  // ─── Per-item monthly spend (only when viewing a line item) ──────────────
  // Now uses the REAL data retrieved from the backend!
  const itemHistory = useMemo(() => {
    if (!itemContext || !transaction) return null;
    const itemName = (transaction.description || '').trim().toLowerCase();
    if (!itemName) return null;

    const now = new Date();
    const monthCount = 24;
    const buckets: { key: string; label: string; total: number; count: number }[] = [];
    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        key: `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`,
        label: d.toLocaleDateString('en-US', { month: 'short' }).charAt(0),
        total: 0,
        count: 0,
      });
    }
    const indexByKey = new Map(buckets.map((b, i) => [b.key, i]));

    let currency: string | undefined;
    let totalAll = 0;
    let countAll = 0;

    // Use historyTransactions directly instead of itemChildrenByParent
    for (const it of historyTransactions) {
      if ((it.description || '').trim().toLowerCase() !== itemName) continue;
      const d = new Date(it.transactionDate || it.date);
      if (Number.isNaN(d.getTime())) continue;
      
      const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`;
      const bucketIdx = indexByKey.get(key);
      if (bucketIdx === undefined) continue;

      const amt = Math.abs(Number(it.amountValue) || 0);
      buckets[bucketIdx].total += amt;
      buckets[bucketIdx].count += 1;
      totalAll += amt;
      countAll += 1;
      if (!currency) currency = it.currency;
    }

    if (countAll === 0) return null;
    const max = buckets.reduce((m, b) => Math.max(m, b.total), 0) || 1;
      return { buckets, max, currency: currency || baseCurrency, totalAll, countAll };
  }, [itemContext, transaction, historyTransactions]);

  const [hoveredItemBar, setHoveredItemBar] = useState<number | null>(null);

  const [note, setNote] = useState('');
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [isChangingAccount, setIsChangingAccount] = useState(false);
  const categoryButtonRef = useRef<HTMLButtonElement>(null);
  const tagButtonRef = useRef<HTMLButtonElement>(null);
  const goalButtonRef = useRef<HTMLButtonElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [accountAnchorRect, setAccountAnchorRect] = useState<DOMRect | null>(null);
  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const { getGoalById } = useGoals();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeout = useRef<NodeJS.Timeout | null>(null);
  const { addRule, removeRule, rules } = useRules();
  const { addEvent, events, removeEvent } = useRecurringEvents();
  const [showRulePopup, setShowRulePopup] = useState(false);
  const [recurringAnchorRect, setRecurringAnchorRect] = useState<DOMRect | null>(null);
  const recurringPopupRef = useRef<HTMLDivElement>(null);
  const { setOnAddFilter, setOnRecurringClick, setIsReviewed, setOnReviewClick } = useHeaderSetters();

  // Use a ref for onToggleReview to ensure the registration effect is stable and doesn't loop
  const onToggleReviewRef = useRef(onToggleReview);
  useEffect(() => {
    onToggleReviewRef.current = onToggleReview;
  }, [onToggleReview]);

  // Register Global Actions
  useEffect(() => {
    if (transaction) {
      setOnRecurringClick((anchorRect?: DOMRect | null) => {
        setRecurringAnchorRect(anchorRect ?? null);
        setShowRulePopup(true);
      });
    } else {
      setOnRecurringClick(undefined);
      setShowRulePopup(false);
    }

    setOnReviewClick(() => onToggleReviewRef.current?.());
    return () => {
      setOnRecurringClick(undefined);
      setOnReviewClick(undefined);
    };
  }, [transaction?.id, setOnRecurringClick, setOnReviewClick]);

  useEffect(() => {
    const handleOpenRecurring = (event: Event) => {
      if (!transaction) return;
      const customEvent = event as CustomEvent<{ anchorRect?: DOMRect | null }>;
      setRecurringAnchorRect(customEvent.detail?.anchorRect ?? null);
      setShowRulePopup(true);
    };

    window.addEventListener('pf:open-recurring', handleOpenRecurring as EventListener);
    return () => {
      window.removeEventListener('pf:open-recurring', handleOpenRecurring as EventListener);
    };
  }, []);

  useEffect(() => {
    const handleTriggerClick = (event: MouseEvent) => {
      if (!transaction) return;
      const target = event.target as HTMLElement;
      const trigger = target.closest('[data-recurring-trigger="true"]') as HTMLElement | null;
      if (!trigger) return;
      setRecurringAnchorRect(trigger.getBoundingClientRect());
      setShowRulePopup(true);
    };

    document.addEventListener('click', handleTriggerClick);
    return () => {
      document.removeEventListener('click', handleTriggerClick);
    };
  }, []);

  useEffect(() => {
    if (!showRulePopup) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('[data-recurring-trigger="true"]')) return;
      if (recurringPopupRef.current && !recurringPopupRef.current.contains(target)) {
        setShowRulePopup(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowRulePopup(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showRulePopup]);

  // Sync Review Status to Header
  useEffect(() => {
    if (transaction) {
      setIsReviewed(!!transaction.isReviewed);
    } else {
      setIsReviewed(true); // Hide by default if no transaction
    }
    return () => setIsReviewed(true);
  }, [transaction?.isReviewed, transaction?.id, setIsReviewed]);

  // Rule Creation State
  const [ruleFreq, setRuleFreq] = useState<Frequency>('monthly');
  const [ruleReview, setRuleReview] = useState<AutoReviewType>('never');
  const [amountMode, setAmountMode] = useState<'any' | 'exact' | 'range'>('range');

  // Smart merchant cleaner for rules
  const cleanMerchant = (m: string) => {
    return m.replace(/\s\d+.*$/, '').replace(/#\d+.*$/, '').trim();
  };

  const computeNextRecurringDate = (fromDateStr: string, frequency: Frequency): string => {
    const parsed = new Date(fromDateStr);
    const date = isNaN(parsed.getTime()) ? new Date() : parsed;
    switch (frequency) {
      case 'weekly':    date.setDate(date.getDate() + 7); break;
      case 'bi-weekly': date.setDate(date.getDate() + 14); break;
      case 'monthly':   date.setMonth(date.getMonth() + 1); break;
      case 'annually':  date.setFullYear(date.getFullYear() + 1); break;
      default:          date.setMonth(date.getMonth() + 1);
    }
    return date.toISOString().split('T')[0];
  };

  const recurringMerchantKey = cleanMerchant(transaction?.merchant || '');
  const matchingRules = rules.filter((r) => r.pattern === recurringMerchantKey);
  const matchingRecurringEvents = events.filter((e) => e.source === 'rule' && cleanMerchant(e.name) === recurringMerchantKey);
  const isAlreadyRecurring = matchingRules.length > 0 || matchingRecurringEvents.length > 0;
  const hasRecurringSignal = Boolean(transaction?.isRecurring || transaction?.recurringOccurrenceId || isAlreadyRecurring);

  const unsetRecurring = () => {
    matchingRules.forEach((rule) => removeRule(rule.id));
    matchingRecurringEvents.forEach((event) => removeEvent(event.id));
    if (transaction) {
      updateTransaction(transaction.id.split('::')[0], { isRecurring: false });
    }
  };

  // Numeric amount + currency symbol for rule popup (safe — no NaN)
  const ruleBaseAmt = transaction
    ? (transaction.amountValue ?? (parseFloat(transaction.amount.replace(/[^0-9.-]/g, '')) || 0))
    : 0;
  const ruleCurrSymbol = transaction?.currency
    ? getCurrencySymbol(transaction.currency)
    : getCurrencySymbol(baseCurrency);

  // Sync scroll indicator
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleScroll = () => {
      // Track progress
      const scrollRange = el.scrollHeight - el.clientHeight;
      if (scrollRange > 0) {
        setScrollProgress(el.scrollTop / scrollRange);
      }

      // Action tracking (Fade in)
      setIsScrolling(true);
      
      // Clear previous timeout and set new one to fade out
      if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
      scrollTimeout.current = setTimeout(() => {
        setIsScrolling(false);
      }, 1000);
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', handleScroll);
      if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    };
  }, [transaction]);

  if (!transaction) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[#486e9e] font-manrope bg-[#010810]/50">
        <div className="text-center opacity-40 animate-in fade-in zoom-in-95 duration-700">
          <span className="material-symbols-outlined text-[64px] block mb-4 text-[#5b96f1]">analytics</span>
          <p className="text-[14px] font-extrabold tracking-tight uppercase tracking-[2px] text-white/40">Select a transaction to deep-dive</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-[radial-gradient(130%_90%_at_0%_0%,#0a1730_0%,#020914_40%,#020914_100%)] md:bg-[#020914] font-manrope overflow-hidden relative select-none">

      {/* ── Transitioning Scroll Indicator (Visible ONLY on Action) ── */}
      <div className="absolute top-[48px] bottom-4 left-0 w-px z-[100] pointer-events-none">
        <div 
          className={`absolute left-0 w-[4px] h-12 bg-[#334155] rounded-full -translate-x-1/2 transition-all duration-500 shadow-[0_0_8px_rgba(0,0,0,0.5)] ${isScrolling ? 'opacity-70 scale-x-100' : 'opacity-0 scale-x-50'}`}
          style={{ 
            top: `${scrollProgress * 100}%`,
            marginTop: scrollProgress > 0.5 ? '-48px' : '0px'
          }}
        />
      </div>



      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto no-scrollbar pt-0 md:pt-3 pb-28 md:pb-8 space-y-5 md:space-y-4 flex flex-col md:flex-col"
      >

        {/* Transaction Identity Section */}
        <section
          className="relative mx-0 md:mx-6 rounded-2xl md:rounded-none border border-white/[0.06] md:border-0 bg-[#091427] md:bg-transparent backdrop-blur-sm px-4 md:px-0 py-3 md:py-0 shadow-[0_10px_24px_rgba(0,0,0,0.25)] md:shadow-none md:space-y-0.5 sticky md:relative top-0 md:top-auto z-20 md:z-auto order-1 md:order-none"
        >
          <div className="md:hidden relative flex items-center justify-between gap-2 mb-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to transactions"
              className="inline-flex items-center justify-center p-1 text-white"
            >
              <span className="material-symbols-outlined text-[14px] leading-none">close</span>
            </button>
            <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 text-[#4e617d] max-w-[70%] pointer-events-none">
              <span className="material-symbols-outlined text-[14px]">calendar_today</span>
              <span className="text-[12px] font-bold tracking-tight truncate">{transaction.date}</span>
            </div>
            {mobileEditing ? (
              <button
                type="button"
                disabled={identitySaving}
                aria-label="Save"
                onClick={() => {
                  const name = (draftName ?? '').trim();
                  if (!name) {
                    setIdentityError('Enter a name.');
                    return;
                  }
                  const patch: { description: string; amount?: number } = { description: name };
                  if (!transaction.isItemized && draftAmount != null) {
                    const cleaned = draftAmount.replace(/\s/g, '').replace(/[^\d,.-]/g, '').replace(',', '.');
                    const value = Number(cleaned);
                    if (!Number.isFinite(value) || value <= 0) {
                      setIdentityError('Enter a price greater than zero.');
                      return;
                    }
                    patch.amount = Math.round(value * 100) / 100;
                  }
                  void saveIdentity(patch);
                }}
                className="inline-flex items-center justify-center p-1 text-white disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[14px] leading-none">save_alt</span>
              </button>
            ) : (
              <span className="w-6" aria-hidden="true" />
            )}
          </div>

          {/* Top Row: Date | Pending */}
          <div className="flex justify-between items-center mb-1">
            <div className="hidden md:flex items-center gap-1.5 text-[#4e617d]">
              <span className="material-symbols-outlined text-[14px]">calendar_today</span>
              <span className="text-[12px] font-bold tracking-tight">{transaction.date}</span>
            </div>
            {transaction.status === 'PENDING' && (
              <span className="px-2.5 md:px-0 h-6 md:h-auto inline-flex items-center rounded-full md:rounded-none border border-white/10 md:border-0 bg-white/[0.03] md:bg-transparent text-[10px] md:text-[11px] font-extrabold text-[#7e97ba] md:text-[#4e617d] uppercase tracking-[0.9px] md:tracking-[1px]">Pending</span>
            )}
          </div>

          {/* Bottom Row: Merchant | Amount */}
          <div className="flex justify-between items-start md:items-end gap-3">
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <h1 className="hidden md:block text-[17px] font-extrabold text-white tracking-tight leading-[1.1] max-w-[280px]">
                {transaction.description || transaction.merchant || 'Unnamed Transaction'}
              </h1>
              {mobileEditing ? (
                <input
                  autoFocus
                  value={draftName ?? ''}
                  onChange={(event) => setDraftName(event.target.value)}
                  aria-label="Item name"
                  className="md:hidden w-full h-10 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-[15px] font-bold text-white outline-none focus:border-[#5b96f1]"
                />
              ) : (
                <h1 className="md:hidden text-[16px] font-extrabold text-white tracking-tight leading-tight break-words">
                  {transaction.description || transaction.merchant || 'Unnamed Transaction'}
                </h1>
              )}
              {transaction.description && transaction.merchant && (
                <p className="text-[11px] md:text-[10px] font-bold text-[#6f8db8] uppercase tracking-wide mt-0.5">
                  {transaction.merchant}
                </p>
              )}
            </div>
            <div className="text-right flex flex-col items-end shrink-0">
              <h2 className={`hidden md:block text-[22px] font-extrabold tracking-tighter tabular-nums leading-none ${transaction.income ? '!text-[#22c55e]' : 'text-white'}`}>
                {transaction.income ? '+' : ''}{transaction.amount}
              </h2>
              {mobileEditing && !transaction.isItemized ? (
                <input
                  inputMode="decimal"
                  value={draftAmount ?? ''}
                  onChange={(event) => setDraftAmount(event.target.value)}
                  aria-label="Price"
                  className="md:hidden w-24 h-10 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-right text-[15px] font-bold text-white outline-none focus:border-[#5b96f1]"
                />
              ) : (
                <h2 className={`md:hidden text-[18px] font-extrabold tracking-tighter tabular-nums leading-none ${transaction.income ? '!text-[#22c55e]' : 'text-white'}`}>
                  {transaction.income ? '+' : ''}{transaction.amount}
                </h2>
              )}
            </div>
          </div>
          {identityError && (
            <p className="md:hidden mt-2 text-[12px] font-semibold text-[#ef4444]">{identityError}</p>
          )}
        </section>


        {/* Meta Section: Category, Account then Goal below. Always visible; desktop layout is unchanged. */}
        <section
          className="relative order-2 mx-0 space-y-4 rounded-2xl border border-white/[0.06] bg-[#071226] px-4 py-4 shadow-[0_10px_22px_rgba(0,0,0,0.22)] md:order-none md:mx-6 md:space-y-4 md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-1 md:shadow-none"
        >

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] md:text-[9px] font-extrabold text-[#6f8db8] md:text-[#4e617d] uppercase tracking-[0.9px] md:tracking-[0.5px]">Category</label>
              <div className="inline-flex self-start items-center gap-2 flex-wrap">
                <button
                  ref={categoryButtonRef}
                  type="button"
                  aria-label="Edit category"
                  onClick={() => {
                    setAnchorRect(categoryButtonRef.current?.getBoundingClientRect() || null);
                    setIsAddingCategory(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-[10px] font-extrabold uppercase tracking-[0.6px] border border-white/10 shadow-sm ${categoryVisual.chipClassName || 'bg-white/5 text-white'} ${mobileEditing ? '' : 'max-md:pointer-events-none'}`}
                  style={categoryVisual.chipStyle}
                >
                  <div
                    className={`w-2 h-2 rounded-sm shrink-0 ${categoryVisual.swatchClassName}`}
                    style={categoryVisual.swatchStyle}
                  />
                    <span className="text-[13px]">{transaction.categoryEmoji}</span>
                  {transaction.category || 'UNCATEGORIZED'}
                  {mobileEditing && (
                    <span className="material-symbols-outlined text-[14px] text-current/70 md:hidden">{categorySaveState === 'saving' ? 'progress_activity' : 'expand_more'}</span>
                  )}
                </button>
                {categorySaveState !== 'idle' && (
                  <span className={`md:hidden text-[10px] font-bold uppercase tracking-[0.6px] ${categorySaveState === 'error' ? 'text-[#ef4444]' : 'text-[#8fb6ee]'}`}>
                    {categorySaveState === 'saving' ? 'Saving' : categorySaveState === 'saved' ? 'Saved' : 'Not saved'}
                  </span>
                )}
                {hasRecurringSignal && (
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-[#22c55e]/20 bg-[#22c55e]/10 text-[9px] font-extrabold uppercase tracking-[0.7px] text-[#22c55e]">
                    <span className="material-symbols-outlined text-[11px]">cached</span>
                    Recurring
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] md:text-[9px] font-extrabold text-[#6f8db8] md:text-[#4e617d] uppercase tracking-[0.9px] md:tracking-[0.5px]">Account</label>
              <button
                ref={accountButtonRef}
                aria-label="Edit account"
                onClick={() => {
                  setAccountAnchorRect(accountButtonRef.current?.getBoundingClientRect() ?? null);
                  setIsChangingAccount(true);
                }}
                className={`flex items-center gap-2.5 px-3 h-9 rounded-xl border text-white hover:brightness-110 hover:-translate-y-0.5 transition-all whitespace-nowrap self-start group ${mobileEditing ? '' : 'max-md:pointer-events-none max-md:hover:brightness-100 max-md:hover:translate-y-0'}`}
                style={accountChipStyle}
              >
                {institution ? (
                  <BankMark institutionId={institution.id} compact />
                ) : (
                  <div
                    className="w-4 h-4 rounded-md bg-white/95 flex items-center justify-center group-hover:scale-110 transition-transform"
                    style={accountIconStyle}
                  >
                    <span className="text-[8px] font-extrabold leading-none tracking-tight">
                      {transaction.account?.slice(0, 2).toUpperCase() ?? '??'}
                    </span>
                  </div>
                )}
                <span className="text-[10px] font-extrabold truncate max-w-[170px] tracking-tight">{transaction.account}</span>
                {mobileEditing && (
                  <span className="material-symbols-outlined text-[14px] text-white/50 md:hidden">expand_more</span>
                )}
              </button>
            </div>
          </div>

          {/* Goal Interaction */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] md:text-[9px] font-extrabold text-[#6f8db8] md:text-[#4e617d] uppercase tracking-[0.9px] md:tracking-[0.5px]">Goal</label>
            <div className="flex flex-wrap gap-2">
              {transaction.goalId ? (() => {
                const goal = getGoalById(transaction.goalId);
                if (!goal) return null;
                return (
                  <button
                    ref={goalButtonRef}
                    onClick={() => {
                      setAnchorRect(goalButtonRef.current?.getBoundingClientRect() || null);
                      setIsAddingGoal(true);
                    }}
                    className={`flex items-center gap-2 px-3 h-9 rounded-xl bg-[#ef4444]/10 border border-[#ef4444]/20 text-[#ef4444] hover:bg-[#ef4444]/20 transition-all group self-start ${mobileEditing ? '' : 'max-md:pointer-events-none'}`}
                  >
                    <span className="text-[14px]">{goal.emoji ?? '🎯'}</span>
                    <span className="text-[11px] font-extrabold uppercase tracking-tight">{goal.name}</span>
                    {mobileEditing && (
                      <span className="material-symbols-outlined text-[14px] text-current/70 md:hidden">expand_more</span>
                    )}
                  </button>
                );
              })() : (
                <>
                  <button
                    ref={goalButtonRef}
                    onClick={() => {
                      setAnchorRect(goalButtonRef.current?.getBoundingClientRect() || null);
                      setIsAddingGoal(true);
                    }}
                    className="hidden md:flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] font-bold text-[#486e9e] hover:text-white transition-all group self-start"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                    <span>Add Goal</span>
                  </button>
                  {mobileEditing ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        setAnchorRect(event.currentTarget.getBoundingClientRect());
                        setIsAddingGoal(true);
                      }}
                      className="md:hidden flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] font-bold text-[#486e9e] self-start"
                    >
                      <span className="material-symbols-outlined text-[16px]">add</span>
                      <span>Add Goal</span>
                    </button>
                  ) : (
                    <span className="md:hidden text-[12px] font-bold text-[#486e9e]">None</span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Tags inline */}
          <div className="h-px bg-white/[0.06] md:hidden -mx-4" />
          <div className="flex flex-col gap-2 md:hidden">
            <label className="text-[10px] font-extrabold text-[#6f8db8] uppercase tracking-[0.9px] inline-flex items-center gap-2">
              Tags
              {tagSaveState !== 'idle' && (
                <span className={`text-[10px] font-bold uppercase tracking-[0.6px] ${tagSaveState === 'error' ? 'text-[#ef4444]' : 'text-[#8fb6ee]'}`}>
                  {tagSaveState === 'saving' ? 'Saving' : tagSaveState === 'saved' ? 'Saved' : 'Not saved'}
                </span>
              )}
            </label>
            <div className="flex flex-wrap gap-2">
              {(transaction?.tagIds || []).map((tagId: string) => {
                const tag = getTagById(tagId);
                if (!tag) return null;
                return (
                  <span
                    key={tagId}
                    className={`flex items-center gap-1.5 pl-2.5 pr-2 py-1 rounded-lg border text-[10px] font-extrabold uppercase transition-all ${tag.hex ? 'text-white' : tag.color}`}
                    style={tag.hex ? { backgroundColor: `${tag.hex}22`, color: tag.hex, borderColor: `${tag.hex}44` } : {}}
                  >
                    {tag.label}
                    {mobileEditing && (
                      <button
                        onClick={() => onTagsChange?.(transaction!.tagIds!.filter((id: string) => id !== tagId))}
                        className="w-5 h-5 rounded-full hover:bg-black/10 flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[12px]">close</span>
                      </button>
                    )}
                  </span>
                );
              })}
              {mobileEditing ? (
                <button
                  type="button"
                  onClick={(event) => {
                    setAnchorRect(event.currentTarget.getBoundingClientRect());
                    setIsAddingTag(true);
                  }}
                  className="flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] font-bold text-[#486e9e] hover:text-white transition-all group self-start"
                >
                  <span className="material-symbols-outlined text-[16px]">sell</span>
                  <span>Add tag</span>
                </button>
              ) : (transaction?.tagIds || []).length === 0 ? (
                <span className="text-[12px] font-bold text-[#486e9e]">None</span>
              ) : null}
            </div>
          </div>
        </section>

        {transaction.isRecurring && (
          <div className={`mx-0 md:mx-6 mb-4 flex items-center gap-2 rounded-xl border border-[#22c55e]/20 bg-[#22c55e]/10 px-3 py-2 order-4 md:order-none`}>
            <span className="material-symbols-outlined text-[14px] text-[#22c55e]">cached</span>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.8px] text-[#22c55e]">Recurring enabled</span>
          </div>
        )}

        <div className={`h-px bg-white/[0.05] md:bg-white/[0.03] mx-0 md:mx-6 order-4 md:order-none`} />

        {/* ── Tags (desktop only — mobile version is inside Meta section above) ── */}
        <div
          className={`hidden md:flex flex-col gap-2 md:mx-6 md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-0 md:shadow-none md:relative md:z-auto md:order-none`}
        >
          <label className="text-[10px] md:text-[9px] font-extrabold text-[#6f8db8] md:text-[#4e617d] uppercase tracking-[0.9px] md:tracking-[0.5px]">Tags</label>
          <div className="flex flex-wrap gap-2">
            {(transaction?.tagIds || []).map((tagId: string) => {
              const tag = getTagById(tagId);
              if (!tag) return null;
              return (
                <span 
                  key={tagId} 
                  className={`flex items-center gap-1.5 pl-2.5 pr-2 py-1 rounded-lg border text-[10px] font-extrabold uppercase transition-all ${tag.hex ? 'text-white' : tag.color}`}
                  style={tag.hex ? { backgroundColor: `${tag.hex}22`, color: tag.hex, borderColor: `${tag.hex}44` } : {}}
                >
                  {tag.label}
                  <button 
                    onClick={() => onTagsChange?.(transaction!.tagIds!.filter((id: string) => id !== tagId))}
                    className="w-5 h-5 rounded-full hover:bg-black/10 flex items-center justify-center transition-colors"
                  >
                    <span className="material-symbols-outlined text-[12px]">close</span>
                  </button>
                </span>
              );
            })}
            <button
              ref={tagButtonRef}
              onClick={() => {
                setAnchorRect(tagButtonRef.current?.getBoundingClientRect() || null);
                setIsAddingTag(true);
              }}
              className="flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] font-bold text-[#486e9e] hover:text-white transition-all group self-start"
            >
              <span className="material-symbols-outlined text-[16px]">sell</span>
              <span>Add tag</span>
            </button>
          </div>
        </div>

        {isAddingTag && (
          <TagPicker
            anchorRect={anchorRect}
            selectedTagIds={transaction?.tagIds || []}
            onToggle={(tagId: string) => {
              const current = transaction?.tagIds || [];
              const next = current.includes(tagId)
                ? current.filter((id: string) => id !== tagId)
                : [...current, tagId];
              setTagSaveState('saving');
              void Promise.resolve(onTagsChange?.(next))
                .then(() => setTagSaveState('saved'))
                .catch(() => setTagSaveState('error'));
            }}
            onClose={() => setIsAddingTag(false)}
          />
        )}

        {isAddingCategory && (
          <CategoryPicker
            anchorRect={anchorRect}
            selectedCategoryId={transaction?.categoryId}
            selectedCategoryLabel={transaction?.category}
            onSelect={(label, emoji, cls, categoryId) => {
              setCategorySaveState('saving');
              const save = onCategoryChange
                ? onCategoryChange(transaction.id, label, emoji, cls, categoryId)
                : updateTransaction(
                    transaction.id.includes('::') ? transaction.id.split('::')[1] : transaction.id,
                    {
                      category: label,
                      categoryEmoji: emoji,
                      categoryClass: cls,
                      categoryId: categoryId || undefined,
                    },
                  );
              void Promise.resolve(save)
                .then(() => setCategorySaveState(categoryId ? 'saved' : 'error'))
                .catch(() => setCategorySaveState('error'));
              setIsAddingCategory(false);
            }}
            onClose={() => setIsAddingCategory(false)}
          />
        )}

        {isAddingGoal && (
          <GoalPicker
            anchorRect={anchorRect}
            selectedGoalId={transaction?.goalId}
            onSelect={(goalId) => onGoalChange?.(goalId)}
            onClose={() => setIsAddingGoal(false)}
          />
        )}

        {isChangingAccount && (
          <AccountPicker
            anchorRect={accountAnchorRect}
            selectedAccountId={transaction?.accountId}
            note={itemContext ? `Applies to all ${itemContext.itemCount} items — paid as one transaction` : undefined}
            onSelect={({ id, name, provider }) => {
              updateTransaction(transaction.id.split('::')[0], {
                accountId: id,
                account: name,
                accountProvider: provider,
              });
              setIsChangingAccount(false);
            }}
            onClose={() => setIsChangingAccount(false)}
          />
        )}

        <div className={`h-px bg-white/[0.05] md:bg-white/[0.03] !my-1 md:!my-2 mx-0 md:mx-6 order-5 md:order-none`} />

        <div className="md:hidden order-5 mx-0 flex items-center gap-3 py-1">
          <div className="h-px flex-1 bg-white/[0.08]" />
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="View mode"
              aria-pressed={!mobileEditing}
              onClick={() => setMobileEditing(false)}
              className={`inline-flex items-center justify-center ${mobileEditing ? 'text-white/35' : 'text-white'}`}
            >
              <span className="material-symbols-outlined text-[18px] leading-none">visibility</span>
            </button>
            <button
              type="button"
              aria-label="Edit mode"
              aria-pressed={mobileEditing}
              onClick={() => {
                if (mobileEditing) return;
                setIdentityError(null);
                setDraftName(transaction.description || transaction.merchant || '');
                setDraftAmount(transaction.isItemized ? null : String(transaction.amountValue ?? ''));
                setMobileEditing(true);
              }}
              className={`inline-flex items-center justify-center ${mobileEditing ? 'text-white' : 'text-white/35'}`}
            >
              <span className="material-symbols-outlined text-[18px] leading-none">edit</span>
            </button>
          </div>
          <div className="h-px flex-1 bg-white/[0.08]" />
        </div>

        {/* ── Similar Transactions ── */}
        <section className={`pb-4 mx-0 md:mx-6 rounded-2xl md:rounded-none border border-white/[0.06] md:border-0 bg-[#071226]/65 md:bg-transparent pt-4 md:pt-0 shadow-[0_8px_20px_rgba(0,0,0,0.18)] md:shadow-none order-6 md:order-none`}>
          <div className="flex items-center justify-between mb-3 md:mb-4 px-4 md:px-6">
            <h3 className="text-[15px] font-extrabold text-white">Similar Transactions</h3>
            <button className="text-[11px] font-bold text-[#5b96f1] hover:text-white transition-colors">See all</button>
          </div>

          <div className="space-y-8">
            {similar.map(group => (
              <div key={group.month}>
                <div className="flex items-center justify-between mb-4 md:mb-6 border-b border-white/[0.05] pb-2.5 md:pb-3 px-4 md:px-6">
                  <span className="text-[13px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">{group.month}</span>
                  <span className="text-[18px] font-extrabold text-white tabular-nums">{group.total.replace('(', '').replace(')', '')}</span>
                </div>
                <div className="space-y-1">
                  {group.items.map((item, i) => {
                    const txItem: Transaction = {
                      ...item,
                      id: `similar-${i}-${item.day}`,
                      description: itemContext ? item.name : undefined,
                      merchant: itemContext ? '' : item.name,
                      date: item.day,
                      income: false,
                      amountValue: item.amountValue,
                    } as Transaction;

                    return (
                      <div key={i} className="group/row relative">
                        <span className="table-text-header mb-1 block ml-4 md:ml-6">{item.day}</span>
                        <TransactionRow 
                          tx={txItem} 
                          isSelected={false} 
                          onSelect={() => onMerchantClick?.(transaction.merchant)} 
                        />
                        <div className="absolute inset-0 bg-[#5b96f1]/0 group-hover/row:bg-[#5b96f1]/5 pointer-events-none transition-colors" />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {similar.length === 0 && (
              <div className="py-10 md:py-12 text-center rounded-2xl md:rounded-3xl border-2 border-dashed border-white/5 opacity-40 mx-4 md:mx-6">
                <p className="text-[13px] font-bold text-[#486e9e]">No similar transactions found</p>
              </div>
            )}
          </div>
        </section>
        {/* ── Per-Item Historical Spending (only when viewing a line item) ── */}
        {itemContext && itemHistory && (
          <section className={`pb-8 mx-0 md:mx-6 rounded-2xl md:rounded-none border border-white/[0.06] md:border-0 bg-[#071226]/65 md:bg-transparent px-4 md:px-6 py-4 md:py-0 shadow-[0_8px_20px_rgba(0,0,0,0.18)] md:shadow-none order-7 md:order-none`}>
            <div className="h-px bg-white/[0.05] !my-1 -mx-4 md:-mx-5" />
            <div className="flex items-center justify-between mt-4 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444]" />
                <span className="text-[9px] font-extrabold text-[#486e9e]/80 uppercase tracking-[1px]">Historical Spending Analysis</span>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-[#486e9e] uppercase tracking-wide">{itemHistory.countAll}× total</p>
                <p className="text-[15px] font-extrabold text-white tabular-nums">
                  {formatMoney(itemHistory.totalAll, itemHistory.currency)}
                </p>
              </div>
            </div>

            <div className="h-40 flex flex-col justify-end relative isolate">
              <div className="flex items-end justify-between h-28 relative z-30 px-1 mb-2">
                {itemHistory.buckets.map((b, i) => {
                  const heightPct = b.total > 0 ? Math.max(4, (b.total / itemHistory.max) * 100) : 0;
                  const total = itemHistory.buckets.length;
                  // Anchor tooltip so it stays inside the panel: left edge for first bars,
                  // right edge for last bars, centered otherwise.
                  const anchorLeft = i <= 2;
                  const anchorRight = i >= total - 3;
                  const tooltipPos = anchorLeft
                    ? 'left-0'
                    : anchorRight
                    ? 'right-0'
                    : 'left-1/2 -translate-x-1/2';
                  return (
                    <div
                      key={b.key}
                      className="flex flex-col items-center group relative h-full justify-end"
                      onMouseEnter={() => setHoveredItemBar(i)}
                      onMouseLeave={() => setHoveredItemBar(null)}
                    >
                      {hoveredItemBar === i && b.total > 0 && (
                        <div className={`absolute bottom-full mb-2 z-[60] bg-[#0d1b32] border border-white/10 rounded-lg px-3 py-2 shadow-xl pointer-events-none min-w-[110px] text-center ${tooltipPos}`}>
                          <p className="text-[10px] font-bold text-[#486e9e] uppercase tracking-wide whitespace-nowrap">
                            {(() => {
                              const [y, m] = b.key.split('-').map(Number);
                              return new Date(y, m, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                            })()}
                          </p>
                          <p className="text-[13px] font-extrabold text-white tabular-nums whitespace-nowrap">
                            {formatMoney(b.total, itemHistory.currency)}
                          </p>
                          <p className="text-[10px] font-bold text-[#486e9e] tabular-nums whitespace-nowrap mt-0.5">
                            {b.count}× purchase{b.count === 1 ? '' : 's'}
                          </p>
                        </div>
                      )}
                      {b.total > 0 ? (
                        <div
                          className="w-1.5 rounded-full bg-[#00c853] transition-all duration-500"
                          style={{ height: `${heightPct}%` }}
                        />
                      ) : (
                        <div className="w-1.5 h-1 rounded-full bg-white/10" />
                      )}
                    </div>
                  );
                })}

              </div>
              <div className="flex justify-between px-1">
                {itemHistory.buckets.map((b, i) => {
                  const isCurrent = i === itemHistory.buckets.length - 1;
                  return (
                    <span key={b.key} className={`text-[10px] font-bold text-center w-2 ${isCurrent ? 'text-white' : 'text-[#4a5568]'} uppercase`}>
                      {b.label}
                    </span>
                  );
                })}
              </div>
            </div>

            <p className="text-[10px] font-bold text-[#486e9e]/60 mt-3 text-center">
              Based on your complete transaction history.
            </p>
          </section>
        )}

        {/* ── Notes (last element, docked at bottom in edit mode) ── */}
        {!isEditingNote ? (
          <div
            className={`flex flex-col gap-2 mx-0 md:mx-6 rounded-2xl md:rounded-none border border-white/[0.06] md:border-0 bg-[#071226]/70 md:bg-transparent px-4 md:px-0 py-4 md:py-0 shadow-[0_8px_18px_rgba(0,0,0,0.2)] md:shadow-none order-8 md:order-none ${mobileEditing ? 'cursor-pointer' : 'cursor-default md:cursor-pointer'}`}
            onClick={() => {
              if (window.innerWidth >= 768 || mobileEditing) setIsEditingNote(true);
            }}
          >
            <label className="text-[10px] md:text-[9px] font-extrabold text-[#6f8db8] md:text-[#4e617d] uppercase tracking-[0.9px] md:tracking-[0.5px] inline-flex items-center gap-1">
              Notes
            </label>
            <div className="min-h-[48px] text-[13px] font-semibold text-white/80 whitespace-pre-line break-words">
              {note ? note : <span className="text-white/30">Add details about this transaction...</span>}
            </div>
          </div>
        ) : (
          <div
            className="fixed left-0 right-0 bottom-0 z-[300] bg-[#071226] border-t border-white/[0.08] shadow-[0_-8px_24px_rgba(0,0,0,0.25)] flex flex-col items-center px-4 py-6 gap-3"
            style={{ maxWidth: '100vw' }}
          >
            <label className="text-[11px] font-extrabold text-[#6f8db8] uppercase tracking-[0.9px] mb-1">Edit Note</label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              autoFocus
              rows={4}
              className="w-full max-w-xl h-24 bg-white/[0.04] border border-white/10 rounded-xl p-3 text-[13px] font-semibold text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1]/50 focus:bg-white/[0.07] transition-all resize-none shadow-inner select-text"
              placeholder="Add details about this transaction..."
            />
            <div className="flex gap-2 mt-2">
              <button
                className="px-5 py-2 rounded-lg bg-[#5b96f1] text-white font-bold text-[13px] shadow hover:bg-[#3b6fd1] transition-colors"
                onClick={async () => {
                  if (transaction && note !== (transaction.description || '')) {
                    updateTransaction(transaction.id.split('::')[0], { description: note });
                    try {
                      const envId = localStorage.getItem('activeEnvironmentId');
                      if (envId) {
                        await updateTransactionDescription(envId, transaction.id.split('::')[0], note);
                      }
                    } catch (err) {}
                  }
                  setIsEditingNote(false);
                }}
              >
                Save
              </button>
              <button
                className="px-5 py-2 rounded-lg bg-white/10 text-white font-bold text-[13px] shadow hover:bg-white/20 transition-colors"
                onClick={() => {
                  setNote(transaction?.description || '');
                  setIsEditingNote(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

      </div>

      {showRulePopup && (
        <div
          ref={recurringPopupRef}
          className="fixed z-[220] w-[360px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/10 bg-[#091226]/95 backdrop-blur-xl p-4 shadow-[0_24px_48px_rgba(0,0,0,0.45)] animate-in fade-in zoom-in-95 slide-in-from-top-1 duration-150"
          style={{
            top: (recurringAnchorRect?.bottom ?? 84) + 8,
            left: (() => {
              const desired = recurringAnchorRect?.left ?? (window.innerWidth - 384);
              return Math.max(12, Math.min(desired, window.innerWidth - 372));
            })(),
          }}
        >
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 text-white">
              <span className="material-symbols-outlined text-[16px]">cached</span>
              <h3 className="text-[12px] font-extrabold uppercase tracking-[0.7px]">Recurring Setup</h3>
              {isAlreadyRecurring && <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />}
            </div>
            <button
              onClick={() => setShowRulePopup(false)}
              className="w-7 h-7 rounded-lg bg-white/[0.04] border border-white/10 text-[#7e93b3] hover:text-white transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]">close</span>
            </button>
          </div>

          <p className="text-[10px] font-bold text-[#486e9e] mb-3 leading-relaxed">
            Configure automation for <span className="text-white">{cleanMerchant(transaction.merchant)}</span>
          </p>

          <div className="space-y-3.5">
            <div className="space-y-2">
              <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Frequency</label>
              <div className="flex flex-wrap gap-1.5">
                {(['weekly', 'bi-weekly', 'monthly', 'annually', 'custom'] as Frequency[]).map(f => (
                  <button
                    key={f}
                    onClick={() => setRuleFreq(f)}
                    className={`px-2.5 py-1.5 rounded-lg text-[9px] font-extrabold uppercase tracking-[0.5px] transition-all border ${ruleFreq === f ? 'bg-[#5b96f1] text-white border-[#5b96f1]' : 'bg-white/[0.03] text-[#4e617d] border-white/5 hover:text-white'}`}
                  >
                    {f.replace('-', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Amount Criteria</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'range', label: `Around ${ruleCurrSymbol}` },
                  { id: 'exact', label: `Exact ${ruleCurrSymbol}` },
                  { id: 'any', label: `Any ${ruleCurrSymbol}` },
                ].map(m => (
                  <button
                    key={m.id}
                    onClick={() => setAmountMode(m.id as any)}
                    className={`p-2 rounded-xl text-[9px] font-extrabold uppercase tracking-[0.5px] transition-all border ${amountMode === m.id ? 'bg-white/10 text-white border-white/20' : 'bg-white/[0.02] text-[#4e617d] border-white/5 hover:bg-white/[0.05]'}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {amountMode === 'range' && (
                <div className="px-2 py-1.5 bg-white/[0.02] rounded-lg border border-white/5 mt-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#5b96f1] tabular-nums">
                    <span className="text-[#4e617d] font-bold">from</span>
                    <span>{ruleCurrSymbol}{(ruleBaseAmt * 0.9).toFixed(2)}</span>
                    <span className="text-[#4e617d] font-bold">to</span>
                    <span>{ruleCurrSymbol}{(ruleBaseAmt * 1.1).toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Auto-Review Strategy</label>
              <div className="space-y-1.5">
                {[
                  { id: 'never', label: 'Never (Always show blue dot)', desc: 'Best for awareness & health goals' },
                  { id: 'exact', label: 'On Exact Match Only', desc: 'Best for fixed bills like Rent/Netflix' },
                  { id: 'always', label: 'Always (Full automation)', desc: 'Hide from review feed entirely' },
                ].map(r => (
                  <button
                    key={r.id}
                    onClick={() => setRuleReview(r.id as any)}
                    className={`w-full text-left p-2.5 rounded-xl transition-all border ${ruleReview === r.id ? 'bg-[#5b96f1]/10 text-white border-[#5b96f1]/30' : 'bg-white/[0.02] text-[#4e617d] border-white/5 hover:bg-white/[0.04]'}`}
                  >
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.5px] mb-0.5">{r.label}</div>
                    <div className="text-[8px] font-bold text-[#486e9e] leading-tight">{r.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <button
              onClick={() => {
                if (isAlreadyRecurring) {
                  unsetRecurring();
                  setShowRulePopup(false);
                  return;
                }

                const baseAmt = ruleBaseAmt;
                addRule({
                  pattern: cleanMerchant(transaction.merchant),
                  isRegex: false,
                  frequency: ruleFreq,
                  autoReviewType: ruleReview,
                  exactAmount: amountMode === 'exact' ? baseAmt : undefined,
                  amountRange: amountMode === 'range' ? { min: baseAmt * 0.9, max: baseAmt * 1.1 } : undefined,
                  updates: {
                    category: transaction.category,
                    categoryEmoji: transaction.categoryEmoji,
                    categoryClass: transaction.categoryClass,
                    isRecurring: true,
                  },
                });
                // Also create a RecurringEvent so it appears on the Recurrings page
                addEvent({
                  name: cleanMerchant(transaction.merchant),
                  icon: transaction.categoryEmoji || '🔄',
                  categoryId: transaction.categoryId,
                  category: transaction.category || 'Uncategorized',
                  categoryEmoji: transaction.categoryEmoji || '',
                  categoryClass: transaction.categoryClass || '',
                  amount: baseAmt,
                  frequency: ruleFreq,
                  nextDate: computeNextRecurringDate(transaction.date, ruleFreq),
                  source: 'rule',
                  isActive: true,
                });
                updateTransaction(transaction.id.split('::')[0], { isRecurring: true });
                setShowRulePopup(false);
              }}
              className={`flex-1 py-2.5 rounded-xl text-white text-[11px] font-extrabold uppercase tracking-[0.5px] transition-all ${isAlreadyRecurring ? 'bg-[#ef4444] hover:bg-[#dc2626]' : 'bg-[#5b96f1] hover:bg-[#6da2f3]'}`}
            >
              {isAlreadyRecurring ? 'Unset Recurring' : 'Confirm Rule'}
            </button>
            <button
              onClick={() => setShowRulePopup(false)}
              className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-[#486e9e] hover:text-white text-[11px] font-extrabold uppercase tracking-[0.5px] transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

function HeaderButton({ icon, label }: { icon?: string; label: string }) {
  return (
    <button className="flex items-center gap-2 px-4 h-10 rounded-xl bg-white/[0.03] border border-white/5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-all">
      {icon && <span className="material-symbols-outlined text-[18px]">{icon}</span>}
      {label}
    </button>
  );
}
