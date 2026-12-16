import { useEffect, useMemo, useRef, useState } from 'react';
import type { AccountRecord } from '../../types/accounts';
import { isMoneyAccount } from '../../lib/moneyAccounts';
import AccountField from './AccountField';
import { AccountPicker } from './AccountPicker';
import { useBackgroundReceiptScan } from '../../contexts/BackgroundReceiptScanContext';
import { fetchAccounts } from '../../api/accountService';
import categoryService from '../../api/categoryService';
import {
  checkReceiptDuplicate,
  confirmReceipt,
  fetchReceiptFileBlob,
  type ReceiptAiDraftResponse,
  type ReceiptDuplicateCheckResponse,
} from '../../api/receiptService';
import {
  flattenCategoryOptions,
  getCategoryDisplayLabel,
  type CategoryOption,
} from '../../lib/categoryOptions';

type Step = 'upload' | 'review' | 'saved';

type LineType = 'item' | 'deposit' | 'discount';

interface EditableItem {
  id: string;
  lineType: LineType;
  name: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  categoryId: string;
  suggestion?: {
    categoryId?: string;
    categoryName: string;
    confidence: number;
    reason: string;
    altCategoryName?: string;
    altCategoryId?: string;
    emoji?: string;
    color?: string;
    altEmoji?: string;
    altColor?: string;
  } | null;
}

interface ReceiptScanFormProps {
  environmentId: string;
  onSaved: (transactionId?: string) => void | Promise<void>;
  onPersisted?: () => void | Promise<void>;
  onCancel: () => void;
  onOpenTransaction?: (transactionId: string) => void;
  onProcessInBackground?: (file: File, accountId: string) => void;
  initialDraft?: ReceiptAiDraftResponse;
  initialFileName?: string;
  initialFile?: File;
  /** Start reading initialFile as soon as an account is known, without a Process tap. */
  autoProcess?: boolean;
  initialAccountId?: string;
  existingTransactionId?: string;
  backgroundStatus?: 'idle' | 'processing' | 'done' | 'error';
  backgroundError?: string;
}

function normalize(input?: string): string {
  return (input || '').trim().toLowerCase();
}

function canonicalize(input?: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function foldPolish(value: string): string {
  return value.toLowerCase()
    .replaceAll('ż', 'z')
    .replaceAll('ł', 'l')
    .replaceAll('ó', 'o')
    .replaceAll('ą', 'a')
    .replaceAll('ę', 'e')
    .replaceAll('ś', 's')
    .replaceAll('ć', 'c')
    .replaceAll('ń', 'n');
}

function isVatBreakdown(name: string): boolean {
  const normalized = foldPolish(name);
  return /ptu|sprzedaz opodatkowana|suma ptu|\bvat\b/.test(normalized);
}

function classifyLine(name: string, amount: number, explicit?: string): LineType {
  const type = (explicit || '').toLowerCase();
  if (type === 'deposit' || type === 'discount' || type === 'item') {
    return type;
  }
  const normalized = foldPolish(name);
  if (/kaucj|opakowan|butel|deposit/.test(normalized)) {
    return 'deposit';
  }
  if (/rabat|discount|bonifikat/.test(normalized) || amount < 0) {
    return 'discount';
  }
  return 'item';
}

function parseNumber(input: string): number {
  const parsed = Number(input);
  return Number.isFinite(parsed) ? parsed : 0;
}

function findCategoryIdBySuggestion(options: CategoryOption[], suggestion?: string): string {
  const target = normalize(suggestion);
  const canonicalTarget = canonicalize(suggestion);
  if (!target) {
    return '';
  }

  const exact = options.find((option) => normalize(option.label) === target);
  if (exact) {
    return exact.id;
  }

  const byFullLabel = options.find((option) => normalize(getCategoryDisplayLabel(option)) === target);
  if (byFullLabel) {
    return byFullLabel.id;
  }

  const canonicalExact = options.find((option) => canonicalize(option.label) === canonicalTarget);
  if (canonicalExact) {
    return canonicalExact.id;
  }

  const canonicalDisplay = options.find(
    (option) => canonicalize(getCategoryDisplayLabel(option)) === canonicalTarget,
  );
  if (canonicalDisplay) {
    return canonicalDisplay.id;
  }

  const includes = options.find((option) => normalize(option.label).includes(target));
  if (includes) {
    return includes.id;
  }

  const canonicalIncludes = options.find(
    (option) => canonicalize(option.label).includes(canonicalTarget) || canonicalTarget.includes(canonicalize(option.label)),
  );
  if (canonicalIncludes) {
    return canonicalIncludes.id;
  }

  const canonicalDisplayIncludes = options.find((option) => {
    const display = canonicalize(getCategoryDisplayLabel(option));
    return display.includes(canonicalTarget) || canonicalTarget.includes(display);
  });

  return canonicalDisplayIncludes?.id || '';
}

function localCalendarDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Calendar day from a scan field, including a date nested under `transaction`. */
function calendarDayFromDraft(draft: ReceiptAiDraftResponse): { day: string; scanned?: string } {
  const extra = draft as ReceiptAiDraftResponse & {
    date?: string;
    transactionDate?: string;
    transaction?: { date?: string; receiptDate?: string; transactionDate?: string };
  };
  const nested = extra.transaction;
  const raw = extra.receiptDate
    || extra.transactionDate
    || extra.date
    || nested?.transactionDate
    || nested?.receiptDate
    || nested?.date;
  if (!raw) {
    return { day: localCalendarDay() };
  }
  const iso = String(raw).match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return { day: `${iso[1]}-${iso[2]}-${iso[3]}`, scanned: `${iso[1]}-${iso[2]}-${iso[3]}` };
  }
  const dmy = String(raw).match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (dmy) {
    const day = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return { day, scanned: day };
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { day: localCalendarDay() };
  }
  const day = localCalendarDay(parsed);
  return { day, scanned: day };
}

export default function ReceiptScanForm({
  environmentId,
  onSaved,
  onPersisted,
  onCancel,
  onOpenTransaction,
  onProcessInBackground,
  initialDraft,
  initialFileName,
  initialFile,
  autoProcess = false,
  initialAccountId,
  existingTransactionId,
  backgroundStatus = 'idle',
  backgroundError,
}: ReceiptScanFormProps) {
  // While this form is on screen the background-scan toast steps aside instead of covering it.
  const { setFormOpen } = useBackgroundReceiptScan();
  useEffect(() => {
    setFormOpen(true);
    return () => setFormOpen(false);
  }, [setFormOpen]);
  const [step, setStep] = useState<Step>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [duplicateCheck, setDuplicateCheck] = useState<ReceiptDuplicateCheckResponse | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const uploading = backgroundStatus === 'processing';

  const handleViewReceipt = async () => {
    if (!receiptObjectKey) {
      return;
    }
    setViewingReceipt(true);
    setError(null);
    try {
      const blob = await fetchReceiptFileBlob(environmentId, receiptObjectKey);
      const url = URL.createObjectURL(blob);
      setPreviewUrl((previous) => {
        if (previous) {
          URL.revokeObjectURL(previous);
        }
        return url;
      });
      if (blob.type.startsWith('image/')) {
        setPreviewKind('image');
      } else if (blob.type === 'application/pdf') {
        setPreviewKind('pdf');
      } else {
        setPreviewKind('other');
      }
    } catch (viewError) {
      console.error('Could not open receipt file:', viewError);
      setError('Could not open this receipt.');
    } finally {
      setViewingReceipt(false);
    }
  };

  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);

  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('Created from receipt scan');
  const [transactionDate, setTransactionDate] = useState(localCalendarDay);
  const [totalAmount, setTotalAmount] = useState('0.00');
  const [accountId, setAccountId] = useState('');
  const [accountPickerAnchor, setAccountPickerAnchor] = useState<DOMRect | null>(null);
  const [items, setItems] = useState<EditableItem[]>([]);
  const [receiptObjectKey, setReceiptObjectKey] = useState<string | null>(null);
  const [taxIncluded, setTaxIncluded] = useState<number | null>(null);
  const [savedTransactionId, setSavedTransactionId] = useState<string | null>(null);
  const registeredRef = useRef(false);
  const linkedTransactionId = useRef(existingTransactionId);
  const linkedReceiptKey = useRef<string | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<'image' | 'pdf' | 'other' | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // State for creating new category
  const [creatingCategoryFor, setCreatingCategoryFor] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryEmoji, setNewCategoryEmoji] = useState<string | undefined>(undefined);
  const [newCategoryColor, setNewCategoryColor] = useState<string | undefined>(undefined);
  const [creatingCategory, setCreatingCategory] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadOptions() {
      setLoadingOptions(true);
      try {
        const [accountItems, categoryTree] = await Promise.all([
          fetchAccounts(environmentId),
          categoryService.listCategories(environmentId),
        ]);

        if (!mounted) {
          return;
        }

        const flatCategories = flattenCategoryOptions(categoryTree);
        // A receipt is paid from a real money account: never a debt or money owed to you.
        const moneyAccounts = accountItems.filter(isMoneyAccount);
        setAccounts(moneyAccounts);
        setCategories(flatCategories);
        const keep = (id: string) => (moneyAccounts.some((a) => a.id === id) ? id : '');
        setAccountId((previous) => keep(previous) || moneyAccounts[0]?.id || '');
      } catch (loadError) {
        if (!mounted) {
          return;
        }
        console.error('Failed to load receipt options:', loadError);
        setError('Unable to load accounts/categories for receipt review.');
      } finally {
        if (mounted) {
          setLoadingOptions(false);
        }
      }
    }

    void loadOptions();

    return () => {
      mounted = false;
    };
  }, [environmentId]);

  const subtotal = useMemo(
    () => round2(items.filter((item) => item.lineType === 'item')
      .reduce((sum, item) => sum + parseNumber(item.amount), 0)),
    [items],
  );
  const depositTotal = useMemo(
    () => round2(items.filter((item) => item.lineType === 'deposit')
      .reduce((sum, item) => sum + parseNumber(item.amount), 0)),
    [items],
  );
  const discountTotal = useMemo(
    () => round2(items.filter((item) => item.lineType === 'discount')
      .reduce((sum, item) => sum + parseNumber(item.amount), 0)),
    [items],
  );
  const allocated = useMemo(
    () => round2(subtotal + depositTotal + discountTotal),
    [subtotal, depositTotal, discountTotal],
  );

  const totalNumeric = useMemo(() => round2(parseNumber(totalAmount)), [totalAmount]);
  const remaining = useMemo(() => round2(totalNumeric - allocated), [totalNumeric, allocated]);
  const balanced = Math.abs(remaining) <= 0.01;
  const visibleWarning = warning && balanced
    ? warning.replace(/Calculated total differs from detected total\.\s*Please review line items\.?/gi, '').trim()
    : warning;

  useEffect(() => {
    if (categories.length === 0) {
      return;
    }

    setItems((previous) =>
      previous.map((item) => {
        if (!item.suggestion) {
          return item;
        }

        const resolvedPrimary = item.suggestion.categoryId
          ? item.suggestion.categoryId
          : findCategoryIdBySuggestion(categories, item.suggestion.categoryName);

        const resolvedAlt = item.suggestion.altCategoryId || !item.suggestion.altCategoryName
          ? item.suggestion.altCategoryId
          : findCategoryIdBySuggestion(categories, item.suggestion.altCategoryName);

        const nextCategoryId = item.categoryId || resolvedPrimary || '';

        if (
          nextCategoryId === item.categoryId &&
          resolvedPrimary === item.suggestion.categoryId &&
          resolvedAlt === item.suggestion.altCategoryId
        ) {
          return item;
        }

        return {
          ...item,
          categoryId: nextCategoryId,
          suggestion: {
            ...item.suggestion,
            categoryId: resolvedPrimary || undefined,
            altCategoryId: resolvedAlt || undefined,
          },
        };
      }),
    );
  }, [categories]);

  useEffect(() => {
    if (existingTransactionId) {
      linkedTransactionId.current = existingTransactionId;
    }
  }, [existingTransactionId]);

  const runDuplicateCheck = async (merchantName: string, receiptDate: string, amount?: number) => {
    const normalizedMerchant = merchantName.trim();
    if (!normalizedMerchant || !receiptDate) {
      setDuplicateCheck(null);
      setDuplicateAcknowledged(false);
      return;
    }

    setCheckingDuplicate(true);
    try {
      const result = await checkReceiptDuplicate(environmentId, {
        merchant: normalizedMerchant,
        receiptDate,
        totalAmount: amount,
      });
      setDuplicateCheck(result);
      setDuplicateAcknowledged(false);
    } catch (duplicateError) {
      console.error('Duplicate check failed:', duplicateError);
      setDuplicateCheck(null);
    } finally {
      setCheckingDuplicate(false);
    }
  };

  const applyDraftToReview = async (draft: ReceiptAiDraftResponse, fallbackFileName?: string) => {
    const extractedTotal =
      typeof draft.totalAmount === 'number'
        ? draft.totalAmount
        : typeof draft.computedTotal === 'number'
          ? draft.computedTotal
          : 0;

    const nextMerchant = draft.merchant || (fallbackFileName || 'Receipt Upload').replace(/\.[^.]+$/, '');
    const scanned = calendarDayFromDraft(draft);
    const filedDate = scanned.day;
    if (draft.objectKey) {
      linkedReceiptKey.current = draft.objectKey;
    }

    setReceiptObjectKey(draft.objectKey || null);
    setTaxIncluded(typeof draft.taxIncluded === 'number' ? round2(draft.taxIncluded) : null);
    setMerchant(nextMerchant);
    setDescription(`Receipt from ${nextMerchant}`);
    setTotalAmount(round2(extractedTotal).toFixed(2));
    setTransactionDate(filedDate);
    const missingCategories = setItemsFromDraft({ ...draft, items: draft.items || [] });

    await runDuplicateCheck(
      nextMerchant,
      filedDate,
      extractedTotal > 0 ? extractedTotal : undefined,
    );

    const notes: string[] = [];
    if (draft.warnings && draft.warnings.length > 0) {
      notes.push(...draft.warnings);
    }
    if (notes.length > 0) {
      setWarning(notes.join(' '));
    }
    if (missingCategories > 0) {
      setError(missingCategories === 1
        ? 'Categorization failed for a line. Choose a category before saving.'
        : `Categorization failed for ${missingCategories} lines. Choose a category before saving.`);
    }

    setStep('review');
  };

  useEffect(() => {
    if (initialAccountId) {
      setAccountId((previous) => previous || initialAccountId);
    }
  }, [initialAccountId]);

  useEffect(() => {
    if (initialFile) {
      setSelectedFile(initialFile);
      setStep('upload');
      setError(null);
    }
  }, [initialFile]);

  // A photo picked from Add from receipt is read straight away; the wallet can still be changed on review.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoProcess || autoStarted.current || !selectedFile || selectedFile !== initialFile) return;
    if (loadingOptions || !accountId || backgroundStatus !== 'idle' || !onProcessInBackground) return;
    autoStarted.current = true;
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('File is larger than 10MB. Please upload a smaller file.');
      return;
    }
    onProcessInBackground(selectedFile, accountId);
  }, [autoProcess, selectedFile, initialFile, loadingOptions, accountId, backgroundStatus, onProcessInBackground]);

  useEffect(() => {
    if (!initialDraft || registeredRef.current) {
      return;
    }

    setError(null);
    setWarning(null);
    setDuplicateCheck(null);
    setDuplicateAcknowledged(false);
    void applyDraftToReview(initialDraft, initialFileName);
  }, [initialDraft, initialFileName]);

  const setItemsFromDraft = (draft: ReceiptAiDraftResponse): number => {
    const mapped = (draft.items || []).filter((item) => !isVatBreakdown(item.name || '')).map((item, index) => {
      const quantity = item.quantity && item.quantity > 0 ? item.quantity : 1;
      const amount = typeof item.amount === 'number' ? item.amount : 0;
      const unitPrice =
        typeof item.unitPrice === 'number'
          ? item.unitPrice
          : quantity > 0
            ? amount / quantity
            : amount;

      const categoryId = item.categoryId || findCategoryIdBySuggestion(categories, item.category);
      const altCategoryId = item.categoryAlt ? findCategoryIdBySuggestion(categories, item.categoryAlt) : '';

      // Always show the suggestion card when the AI returned a category, so
      // the user can see confidence + alternative options. categoryId on the
      // item itself is still populated when the suggestion matched an
      // existing category, so Save works without an extra click.
      const suggestion = item.category
        ? {
            categoryId: categoryId || undefined,
            categoryName: item.category,
            confidence: item.categoryConfidence ?? 50,
            reason: item.categoryReason ?? `AI assigned "${item.category}" based on item description.`,
            altCategoryName: item.categoryAlt || undefined,
            altCategoryId: altCategoryId || undefined,
            emoji: item.categoryEmoji || undefined,
            color: item.categoryColor || undefined,
            altEmoji: item.categoryAltEmoji || undefined,
            altColor: item.categoryAltColor || undefined,
          }
        : null;

      const lineType = classifyLine(item.name || '', amount, item.lineType);
      return {
        id: crypto.randomUUID(),
        lineType,
        name: item.name || `Item ${index + 1}`,
        quantity: round2(quantity).toFixed(2),
        unitPrice: round2(unitPrice).toFixed(2),
        amount: round2(amount).toFixed(2),
        categoryId,
        suggestion: lineType === 'item' ? suggestion : null,
      } satisfies EditableItem;
    });

    const fallbackCategory = mapped.find((item) => item.lineType === 'item' && item.categoryId)?.categoryId || '';
    const withCategories = mapped.map((item) => (
      item.lineType !== 'item' && !item.categoryId
        ? { ...item, categoryId: fallbackCategory }
        : item
    ));

    const nextItems = withCategories.length > 0
      ? withCategories
      : [
          {
            id: crypto.randomUUID(),
            lineType: 'item' as const,
            name: 'Receipt Item',
            quantity: '1.00',
            unitPrice: totalAmount,
            amount: totalAmount,
            categoryId: '',
          },
        ];
    setItems(nextItems);
    return nextItems.filter((item) => item.lineType === 'item' && !item.categoryId).length;
  };

  const handleProcess = () => {
    if (!selectedFile) {
      setError('Choose a receipt image or PDF file first.');
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('File is larger than 10MB. Please upload a smaller file.');
      return;
    }

    if (!accountId) {
      setError('Choose an account before processing.');
      return;
    }

    setError(null);
    setWarning(null);
    setDuplicateCheck(null);
    setDuplicateAcknowledged(false);
    onProcessInBackground?.(selectedFile, accountId);
  };

  const updateItem = (id: string, key: keyof EditableItem, value: string) => {
    setItems((previous) =>
      previous.map((item) => {
        if (item.id !== id) {
          return item;
        }

        const next = { ...item, [key]: value };
        if (item.lineType === 'item' && (key === 'quantity' || key === 'unitPrice')) {
          const quantity = parseNumber(key === 'quantity' ? value : next.quantity);
          const unitPrice = parseNumber(key === 'unitPrice' ? value : next.unitPrice);
          next.amount = round2(quantity * unitPrice).toFixed(2);
        }

        return next;
      }),
    );
  };

  const addItem = () => {
    setItems((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        lineType: 'item',
        name: '',
        quantity: '1.00',
        unitPrice: '0.00',
        amount: '0.00',
        categoryId: '',
      },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
  };

  const autoBalance = () => {
    if (balanced) {
      return;
    }
    const gap = round2(Math.abs(remaining));
    if (remaining < 0) {
      const duplicates = items.filter(
        (item) => item.lineType === 'item' && round2(parseNumber(item.amount)) === gap,
      );
      if (duplicates.length >= 2) {
        const removeId = duplicates[duplicates.length - 1].id;
        setItems((previous) => previous.filter((item) => item.id !== removeId));
        setWarning(`Removed a duplicated ${gap.toFixed(2)} line. That gap is not a discount.`);
        setError(null);
        return;
      }
    }
    const categoryId = items.find((item) => item.categoryId)?.categoryId || '';
    const signed = remaining;
    const lineType: LineType = signed < 0 ? 'discount' : 'deposit';
    setItems((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        lineType,
        name: lineType === 'discount' ? 'Discount' : 'Bottle deposit',
        quantity: '1.00',
        unitPrice: round2(signed).toFixed(2),
        amount: round2(signed).toFixed(2),
        categoryId,
      },
    ]);
    setError(null);
  };

  const acceptSuggestion = (itemId: string) => {
    setItems((previous) =>
      previous.map((item) => {
        if (item.id !== itemId || !item.suggestion?.categoryId) {
          return item;
        }

        return {
          ...item,
          categoryId: item.suggestion.categoryId,
          suggestion: undefined,
        };
      }),
    );
  };

  const initiateCreateCategory = (
    itemId: string,
    categoryName: string,
    emoji?: string,
    color?: string,
  ) => {
    setCreatingCategoryFor(itemId);
    setNewCategoryName(categoryName);
    setNewCategoryEmoji(emoji);
    setNewCategoryColor(color);
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      setError('Category name is required.');
      return;
    }

    if (!creatingCategoryFor) {
      return;
    }

    setCreatingCategory(true);
    setError(null);

    try {
      const emoji = newCategoryEmoji || '🏷️';
      const colorClass = newCategoryColor || 'bg-white/[0.05] text-white/80';

      const newCategory = await categoryService.createCategory(environmentId, {
        name: newCategoryName.trim(),
        type: 'EXPENSE',
        emoji,
        colorClass,
      });

      // Add new category to the list
      setCategories((previous) => [...previous, {
        id: newCategory.id,
        label: newCategory.name,
        emoji: newCategory.emoji || '🏷️',
        cls: newCategory.colorClass || 'bg-white/[0.05] text-white/80',
      }]);

      // Update the item with the new category
      setItems((previous) =>
        previous.map((item) => {
          if (item.id !== creatingCategoryFor) {
            return item;
          }

          return {
            ...item,
            categoryId: newCategory.id,
            suggestion: undefined,
          };
        }),
      );

      setCreatingCategoryFor(null);
      setNewCategoryName('');
      setNewCategoryEmoji(undefined);
      setNewCategoryColor(undefined);
    } catch (createError) {
      console.error('Failed to create category:', createError);
      const apiMessage = (createError as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(apiMessage || 'Failed to create new category. Please try again.');
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleConfirm = async () => {
    if (!accountId) {
      setError('Choose an account to save the receipt transaction.');
      return;
    }

    if (items.length === 0) {
      setError('At least one receipt item is required.');
      return;
    }

    if (!balanced) {
      setError('Line items must add up to the receipt total before saving.');
      return;
    }

    const duplicateCandidates = (duplicateCheck?.candidates || []).filter(
      (candidate) => candidate.transactionId !== existingTransactionId,
    );
    if (duplicateCheck?.duplicateFound && duplicateCandidates.length > 0 && !duplicateAcknowledged) {
      setError('Possible duplicate found. Review the matched transaction and confirm you want to save anyway.');
      return;
    }

    const normalizedItems = items.filter((item) => item.lineType !== 'discount').map((item, index) => ({
      name: item.name.trim() || (item.lineType === 'deposit' ? 'Bottle deposit' : `Item ${index + 1}`),
      amount: round2(parseNumber(item.amount)),
      ...(item.categoryId ? { categoryId: item.categoryId } : {}),
      quantity: parseNumber(item.quantity),
      unitPrice: parseNumber(item.unitPrice),
      lineType: item.lineType === 'deposit' ? 'deposit' as const : 'item' as const,
    }));
    const discounts = items.filter((item) => item.lineType === 'discount').map((item) => ({
      name: item.name.trim() || 'Discount',
      ...(item.categoryId ? { categoryId: item.categoryId } : {}),
      amount: round2(Math.abs(parseNumber(item.amount))),
    }));

    if (normalizedItems.some((item) => item.amount <= 0)) {
      setError('Product and deposit amounts must be greater than zero.');
      return;
    }

    if (discounts.some((discount) => discount.amount <= 0)) {
      setError('A discount line cannot be zero.');
      return;
    }

    const discountHidesDuplicate = discounts.some((discount) =>
      normalizedItems.filter((item) => item.lineType === 'item' && item.amount === discount.amount).length >= 2,
    );
    if (discountHidesDuplicate) {
      setError('That discount matches a duplicated product line. Delete the extra product instead of saving a discount.');
      return;
    }

    if (
      !(linkedTransactionId.current || existingTransactionId)
      && (normalizedItems.some((item) => !item.categoryId) || discounts.some((discount) => !discount.categoryId))
    ) {
      setError('Every line item must have a category selected.');
      return;
    }

    setSaving(true);
    setError(null);

    const receiptKey = linkedReceiptKey.current || receiptObjectKey || initialDraft?.objectKey || undefined;
    const transactionId = linkedTransactionId.current || existingTransactionId;

    try {
      const saved = await confirmReceipt(environmentId, {
        accountId,
        transactionDate: new Date(`${transactionDate}T12:00:00`).toISOString(),
        merchant: merchant.trim() || 'Receipt Upload',
        description: description.trim() || 'Created from receipt scan',
        totalAmount: totalNumeric,
        currency: accounts.find((account) => account.id === accountId)?.currency || 'PLN',
        receiptObjectKey: receiptKey,
        existingTransactionId: transactionId,
        items: normalizedItems,
        discounts,
      });

      registeredRef.current = true;
      setSavedTransactionId(saved.transactionId);
      if (saved.receiptObjectKey) {
        linkedReceiptKey.current = saved.receiptObjectKey;
        setReceiptObjectKey(saved.receiptObjectKey);
      }
      await onPersisted?.();
      await onSaved(saved.transactionId);
    } catch (confirmError) {
      console.error('Receipt confirmation failed:', confirmError);
      const apiMessage = (confirmError as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(apiMessage || 'Unable to save receipt items as transactions.');
    } finally {
      setSaving(false);
    }
  };

  const receiptPreview = previewUrl ? (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-black/30">
      {previewKind === 'image' && (
        <img src={previewUrl} alt="Uploaded receipt" className="max-h-[420px] w-full object-contain" />
      )}
      {previewKind === 'pdf' && (
        <iframe title="Uploaded receipt" src={previewUrl} className="h-[420px] w-full bg-white" />
      )}
      {previewKind === 'other' && (
        <a href={previewUrl} target="_blank" rel="noreferrer" className="block px-4 py-3 text-[13px] font-semibold text-[#9ec4ff]">
          Open receipt
        </a>
      )}
    </div>
  ) : null;

  // The app's account picker, as in Add transaction: money accounts only, with their bank logos.
  const accountPicker = accountPickerAnchor && (
    <AccountPicker
      anchorRect={accountPickerAnchor}
      title="Wallet"
      selectedAccountId={accountId}
      onClose={() => setAccountPickerAnchor(null)}
      onSelect={({ id }) => {
        setAccountId(id);
        setAccountPickerAnchor(null);
      }}
    />
  );

  if (step === 'saved') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-[#10b981]/30 bg-[#10b981]/10 px-4 py-3 text-[13px] font-semibold text-[#86efac]">
          Receipt saved. The file is stored privately and can be opened from here.
        </div>
        {receiptPreview}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => void handleViewReceipt()}
            disabled={!receiptObjectKey || viewingReceipt}
            className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all disabled:opacity-50"
          >
            {viewingReceipt ? 'Opening...' : 'View receipt'}
          </button>
          <button
            type="button"
            onClick={() => void onSaved(savedTransactionId ?? undefined)}
            className="flex-1 py-3 rounded-xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight transition-all"
          >
            Done
          </button>
        </div>
        {savedTransactionId && onOpenTransaction && (
          <button
            type="button"
            onClick={() => onOpenTransaction(savedTransactionId)}
            className="w-full text-[12px] font-semibold text-[#9ec4ff]"
          >
            Open the transaction
          </button>
        )}
        {error && (
          <div className="rounded-xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-2 text-[11px] font-semibold text-[#ffb4b4]">
            {error}
          </div>
        )}
      </div>
    );
  }

  if (step === 'upload') {
    return (
      <div className="space-y-5">
        {accountPicker}
        <div className="rounded-xl border border-[#5b96f1]/35 bg-[#5b96f1]/10 px-4 py-3 text-[13px] font-semibold text-[#9ec4ff]">
          AI scanning can take a while. If it takes more than 5 seconds we'll move it to the background so you can keep working — you can find it again from the Automation page.
        </div>

        {backgroundStatus === 'processing' && !autoProcess && (
          <div className="rounded-xl border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-4 py-3 text-[12px] font-semibold text-[#fcd34d]">
            Background processing is ongoing for {initialFileName || 'your receipt'}. You can close this and continue using the app.
          </div>
        )}

        {backgroundStatus === 'error' && backgroundError && (
          <div className="rounded-xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-3 text-[12px] font-semibold text-[#ffb4b4]">
            Background processing failed: {backgroundError}
          </div>
        )}

        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
          {uploading ? (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#081224]/75 px-4 py-3">
              <span className="material-symbols-outlined text-[22px] text-[#8fb8ff]">receipt_long</span>
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-white">Reading your receipt</p>
                <p className="text-[12px] text-white/55 truncate">{selectedFile?.name || initialFileName || 'Receipt'}</p>
              </div>
            </div>
          ) : (
          <>
          <div className="grid gap-3 md:grid-cols-[220px_1fr] md:items-end">
            <div>
<AccountField
                label="Wallet To Deduct"
                account={accounts.find((a) => a.id === accountId)}
                loading={loadingOptions}
                empty={accounts.length === 0}
                onOpen={setAccountPickerAnchor}
              />
            </div>
            <p className="text-[12px] text-white/55 md:text-right">
              Support for JPEG, PNG and PDF receipts.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#081224]/75 p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full border border-[#5b96f1]/50 bg-[#5b96f1]/10 flex items-center justify-center text-[#8fb8ff]">
              <span className="material-symbols-outlined text-[24px]">cloud_upload</span>
            </div>
            <div>
              <p className="text-[24px] font-bold text-white tracking-tight">Upload Receipt Image</p>
              <p className="text-[13px] text-white/55 mt-1">Select a file and process it in one step.</p>
            </div>

            <div className="space-y-2">
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-[12px] text-white file:mr-3 file:rounded-lg file:border-0 file:bg-[#1d2e4a] file:px-3 file:py-2 file:text-[11px] file:font-bold file:text-white"
              />
              {selectedFile && (
                <p className="text-[12px] text-white/65">Selected: {selectedFile.name}</p>
              )}
            </div>
          </div>
          </>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onCancel}
              className={`${selectedFile && !uploading ? 'flex-1' : 'w-full'} py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all`}
            >
              Cancel
            </button>
            {selectedFile && !uploading && (
              <button
                type="button"
                onClick={handleProcess}
                disabled={loadingOptions || !onProcessInBackground}
                className="flex-1 py-3 rounded-xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all disabled:opacity-50"
              >
                Process
              </button>
            )}
            {uploading && (
              <button
                type="button"
                disabled
                className="flex-1 py-3 rounded-xl bg-[#5b96f1]/60 text-white font-extrabold tracking-tight transition-all opacity-70 cursor-not-allowed flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                Processing…
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-2 text-[11px] font-semibold text-[#ffb4b4]">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {accountPicker}
      {receiptObjectKey && (
        <div className="rounded-xl border border-[#10b981]/30 bg-[#10b981]/10 px-4 py-3 space-y-3">
          <p className="text-[13px] font-semibold text-[#86efac]">Receipt uploaded.</p>
          <button
            type="button"
            onClick={() => void handleViewReceipt()}
            disabled={viewingReceipt}
            className="py-2 px-4 rounded-lg bg-white/10 hover:bg-white/15 text-[12px] font-bold text-white transition-all disabled:opacity-50"
          >
            {viewingReceipt ? 'Opening...' : 'View receipt'}
          </button>
          {receiptPreview}
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        <div>
<AccountField
            label="Wallet"
            account={accounts.find((a) => a.id === accountId)}
            loading={loadingOptions}
            empty={accounts.length === 0}
            onOpen={setAccountPickerAnchor}
          />
        </div>
        <div>
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Purchase date</label>
          <input
            type="date"
            value={transactionDate}
            onChange={(event) => setTransactionDate(event.target.value)}
            className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white [color-scheme:dark] focus:outline-none focus:border-[#5b96f1]"
          />
        </div>
        <div>
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Merchant</label>
          <input
            value={merchant}
            onChange={(event) => setMerchant(event.target.value)}
            className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_240px]">
        <div>
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Description</label>
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
          />
        </div>
        <div>
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Total Amount</label>
          <input
            type="number"
            step="0.01"
            value={totalAmount}
            onChange={(event) => setTotalAmount(event.target.value)}
            className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">
          <span>Items</span>
          <span className="text-[#9ec4ff]">{items.length}</span>
        </div>
        {items.map((item, index) => (
          <div key={item.id} className="rounded-xl border border-white/10 bg-[#081224]/65 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <input
                value={item.name}
                onChange={(event) => updateItem(item.id, 'name', event.target.value)}
                placeholder={item.lineType === 'discount' ? 'Discount' : item.lineType === 'deposit' ? 'Bottle deposit' : `Item ${index + 1}`}
                className="min-w-0 flex-1 bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white placeholder:text-white/25 focus:outline-none focus:border-[#5b96f1]"
              />
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                disabled={items.length <= 1}
                className="h-9 shrink-0 px-2 text-[#ef4444] disabled:opacity-30 hover:text-white transition-colors"
                title="Remove item"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </div>

            {item.lineType === 'item' ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">Qty</span>
                  <input
                    value={item.quantity}
                    onChange={(event) => updateItem(item.id, 'quantity', event.target.value)}
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">Unit price</span>
                  <input
                    value={item.unitPrice}
                    onChange={(event) => updateItem(item.id, 'unitPrice', event.target.value)}
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
                  />
                </label>
              </div>
            ) : null}
            {item.lineType === 'item' && (
              <p className="text-[11px] font-semibold text-white/70">
                Line total <span className="text-white">{round2(parseNumber(item.amount)).toFixed(2)}</span>
              </p>
            )}
            {item.lineType !== 'item' ? (
              <label className="block">
                <span className="text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">
                  {item.lineType === 'discount' ? 'Discount' : 'Deposit'}
                </span>
                <input
                  value={item.amount}
                  onChange={(event) => updateItem(item.id, 'amount', event.target.value)}
                  type="number"
                  step="0.01"
                  className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
                />
              </label>
            ) : null}

            <label className="block">
              <span className="text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">Category</span>
              <select
                value={item.categoryId}
                onChange={(event) => updateItem(item.id, 'categoryId', event.target.value)}
                className="mt-1 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.emoji} {getCategoryDisplayLabel(category)}
                  </option>
                ))}
              </select>
            </label>

              {item.suggestion && (
                <div className={`rounded-lg border p-3 space-y-2 ${
                  item.suggestion.confidence >= 70
                    ? 'border-[#5b96f1]/30 bg-[#5b96f1]/10'
                    : item.suggestion.confidence >= 50
                      ? 'border-[#f59e0b]/30 bg-[#f59e0b]/10'
                      : 'border-[#6b7280]/30 bg-[#6b7280]/10'
                }`}>
                  <div>
                    <div className="flex items-center justify-between">
                      <p className={`text-[11px] font-semibold ${
                        item.suggestion.confidence >= 70
                          ? 'text-[#9ec4ff]'
                          : item.suggestion.confidence >= 50
                            ? 'text-[#fcd34d]'
                            : 'text-[#d1d5db]'
                      }`}>
                        💡 Smart Suggestion ({item.suggestion.confidence}% confident)
                      </p>
                      {item.suggestion.confidence < 50 && (
                        <span className="text-[9px] px-2 py-1 rounded bg-[#6b7280]/50 text-[#e5e7eb] font-bold">
                          LOW CONFIDENCE - REVIEW
                        </span>
                      )}
                    </div>
                    <p className={`text-[10px] mt-1 ${
                      item.suggestion.confidence >= 70
                        ? 'text-[#8ab4f8]'
                        : item.suggestion.confidence >= 50
                          ? 'text-[#fed7aa]'
                          : 'text-[#b4b7bd]'
                    }`}>
                      {item.suggestion.reason}
                    </p>
                    <p className="text-[12px] font-bold text-white mt-2 flex items-center gap-2">
                      {item.suggestion.emoji && (
                        <span
                          className="inline-flex items-center justify-center w-5 h-5 rounded text-[12px]"
                          style={item.suggestion.color ? { backgroundColor: `${item.suggestion.color}33`, color: item.suggestion.color } : undefined}
                        >
                          {item.suggestion.emoji}
                        </span>
                      )}
                      {item.suggestion.categoryName}
                    </p>
                    {item.suggestion.altCategoryName && (
                      <div className="mt-2 pt-2 border-t border-white/10">
                        <p className="text-[10px] text-white/50 mb-1">Alternative:</p>
                        <button
                          type="button"
                          onClick={() => {
                            const alt = item.suggestion?.altCategoryName;
                            const altId = item.suggestion?.altCategoryId;
                            if (!alt) return;
                            if (altId) {
                              setItems((prev) =>
                                prev.map((p) =>
                                  p.id === item.id
                                    ? { ...p, categoryId: altId, suggestion: undefined }
                                    : p,
                                ),
                              );
                            } else {
                              initiateCreateCategory(
                                item.id,
                                alt,
                                item.suggestion?.altEmoji,
                                item.suggestion?.altColor,
                              );
                            }
                          }}
                          className="text-[11px] font-semibold text-[#a78bfa] hover:text-[#c4b5fd] underline-offset-2 hover:underline inline-flex items-center gap-1"
                        >
                          {item.suggestion.altEmoji && (
                            <span
                              className="inline-flex items-center justify-center w-4 h-4 rounded text-[10px]"
                              style={item.suggestion.altColor ? { backgroundColor: `${item.suggestion.altColor}33`, color: item.suggestion.altColor } : undefined}
                            >
                              {item.suggestion.altEmoji}
                            </span>
                          )}
                          {item.suggestion.altCategoryId ? 'Use' : 'Create & Use'}: {item.suggestion.altCategoryName}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {item.suggestion.categoryId ? (
                      <button
                        type="button"
                        onClick={() => acceptSuggestion(item.id)}
                        className={`flex-1 px-3 py-2 rounded-lg text-white text-[11px] font-bold transition-all ${
                          item.suggestion.confidence >= 70
                            ? 'bg-[#5b96f1] hover:bg-[#6da2f3]'
                            : item.suggestion.confidence >= 50
                              ? 'bg-[#f59e0b] hover:bg-[#d97706]'
                              : 'bg-[#6b7280] hover:bg-[#4b5563]'
                        }`}
                      >
                        {item.suggestion.confidence >= 70 ? 'Use This Category' : 'Review & Use'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (item.suggestion) {
                            initiateCreateCategory(
                              item.id,
                              item.suggestion.categoryName,
                              item.suggestion.emoji,
                              item.suggestion.color,
                            );
                          }
                        }}
                        className={`flex-1 px-3 py-2 rounded-lg text-white text-[11px] font-bold transition-all ${
                          item.suggestion.confidence >= 70
                            ? 'bg-[#10b981] hover:bg-[#059669]'
                            : 'bg-[#8b5cf6] hover:bg-[#7c3aed]'
                        }`}
                      >
                        Create & Use: {item.suggestion.categoryName}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setItems((previous) =>
                          previous.map((prev) => ({
                            ...prev,
                            suggestion: prev.id === item.id ? undefined : prev.suggestion,
                          }))
                        );
                      }}
                      className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 text-[11px] font-bold transition-all"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
      </div>

      <div className="rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-semibold text-white/80">
          <span>Subtotal</span>
          <span>{subtotal.toFixed(2)}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-semibold text-white/80">
          <span>Deposits</span>
          <span>{depositTotal.toFixed(2)}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-semibold text-white/80">
          <span>Discounts</span>
          <span className={discountTotal < 0 ? 'text-[#fcd34d]' : 'text-white/80'}>{discountTotal.toFixed(2)}</span>
        </div>
        {taxIncluded != null && (
          <div className="flex items-center justify-between text-[11px] font-semibold text-white/45">
            <span>VAT included in prices</span>
            <span>{taxIncluded.toFixed(2)}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-[11px] font-semibold text-white/80">
          <span>Receipt total</span>
          <span>{totalNumeric.toFixed(2)}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[1px]">
          <span className="text-[#486e9e]">Remaining</span>
          <span className={balanced ? 'text-[#22c55e]' : 'text-[#ef4444]'}>{remaining.toFixed(2)}</span>
        </div>
      </div>

      {visibleWarning && (
        <div className="rounded-xl border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-4 py-2 text-[11px] font-semibold text-[#fcd34d]">
          {visibleWarning}
        </div>
      )}

      {duplicateCheck?.duplicateFound && (
        <div className="rounded-xl border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-4 py-3 space-y-3">
          <p className="text-[12px] font-bold text-[#fcd34d]">{duplicateCheck.message}</p>
          <div className="space-y-2">
            {duplicateCheck.candidates.map((candidate) => (
              <div
                key={candidate.transactionId}
                className="rounded-lg border border-white/10 bg-[#081224]/60 px-3 py-2 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-white truncate">{candidate.merchant || 'Unknown merchant'}</p>
                  <p className="text-[11px] text-white/60 truncate">
                    {new Date(candidate.transactionDate).toLocaleString()} • {candidate.amount.toFixed(2)} {candidate.currency}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenTransaction) {
                      onOpenTransaction(candidate.transactionId);
                    }
                  }}
                  className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold transition-colors"
                >
                  Open Transaction
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-[11px] text-[#fcd34d] font-semibold">
              <input
                type="checkbox"
                checked={duplicateAcknowledged}
                onChange={(event) => setDuplicateAcknowledged(event.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-white/10"
              />
              I reviewed this and still want to save a new transaction.
            </label>
            <button
              type="button"
              onClick={() => void runDuplicateCheck(merchant, transactionDate, totalNumeric > 0 ? totalNumeric : undefined)}
              disabled={checkingDuplicate}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold transition-colors disabled:opacity-50"
            >
              {checkingDuplicate ? 'Checking...' : 'Re-check'}
            </button>
          </div>
        </div>
      )}

      {/* Create Category Modal */}
      {creatingCategoryFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-neutral-overlay">
          <div className="rounded-2xl border border-dark-neutral-border bg-dark-neutral-surface p-6 max-w-md w-full space-y-4">
            <h3 className="text-[16px] font-bold text-white">Create New Category</h3>
            <div>
              <label className="text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">
                Category Name
              </label>
              <input
                type="text"
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                autoFocus
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    void handleCreateCategory();
                  }
                }}
                className="mt-2 w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#5b96f1]"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setCreatingCategoryFor(null);
                  setNewCategoryName('');
                  setNewCategoryEmoji(undefined);
                  setNewCategoryColor(undefined);
                }}
                disabled={creatingCategory}
                className="flex-1 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white font-bold text-[12px] transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleCreateCategory()}
                disabled={creatingCategory || !newCategoryName.trim()}
                className="flex-1 px-4 py-2 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white font-bold text-[12px] transition-all disabled:opacity-50"
              >
                {creatingCategory ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-2 text-[11px] font-semibold text-[#ffb4b4]">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addItem}
            className="py-2 px-4 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-extrabold uppercase tracking-[1px] text-[#5b96f1] hover:text-white transition-colors"
          >
            + Add Item
          </button>
          <button
            type="button"
            onClick={autoBalance}
            disabled={balanced}
            className="py-2 px-4 rounded-lg bg-[#f59e0b]/15 hover:bg-[#f59e0b]/25 text-[11px] font-extrabold uppercase tracking-[1px] text-[#fcd34d] transition-colors disabled:opacity-40"
          >
            Auto-balance difference
          </button>
        </div>

        <button
          type="button"
          onClick={() => setStep('upload')}
          disabled={saving}
          className="text-[11px] font-extrabold uppercase tracking-[1px] text-[#8a94a6] hover:text-white transition-colors"
        >
          Back to upload
        </button>
      </div>

      <div className="pt-2 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={saving || !balanced || items.length === 0}
          className="flex-1 py-3 rounded-xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Confirm & Save'}
        </button>
      </div>
    </div>
  );
}
