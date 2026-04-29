import React, { useEffect, useState } from 'react';
import { useRules } from '../contexts/RulesContext';
import { useTransactions } from '../contexts/TransactionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { fetchReceiptHistoryFileBlobUrl, fetchReceiptHistoryFileBlob, listReceiptHistory, deleteReceiptHistory, type ReceiptHistoryItem } from '../api/receiptHistoryService';
import { setPendingRetryReceipt } from '../lib/pendingRetryReceipt';
import { useNavigate } from 'react-router-dom';
import { listPendingReceipts, approvePendingReceipt, rejectPendingReceipt, type PendingReceipt } from '../api/pendingReceiptService';
import { useBackgroundReceiptScan } from '../contexts/BackgroundReceiptScanContext';

function formatDateTime(input?: string): string {
  if (!input) {
    return 'Unknown';
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return input;
  }

  return parsed.toLocaleString();
}

export default function Automation() {
  const { rules, removeRule } = useRules();
  const { reapplyRules } = useTransactions();
  const { currentEnvironmentId } = useEnvironment();
  const [activeTab, setActiveTab] = useState<'Rules' | 'Receipts'>('Rules');
  const [activeReceiptsTab, setActiveReceiptsTab] = useState<'Pending' | 'History' | 'Retention'>('Pending');
  const [receipts, setReceipts] = useState<ReceiptHistoryItem[]>([]);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [receiptsError, setReceiptsError] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptHistoryItem | null>(null);
  const [pendingReceipts, setPendingReceipts] = useState<PendingReceipt[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [pendingError, setPendingError] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const navigate = useNavigate();
  const { state: backgroundScan } = useBackgroundReceiptScan();

  useEffect(() => {
    if (!currentEnvironmentId) {
      setReceipts([]);
      setPendingReceipts([]);
      return;
    }

    let mounted = true;
    setReceiptsLoading(true);
    setReceiptsError(null);
    setPendingLoading(true);
    setPendingError(null);

    Promise.all([
      listReceiptHistory(currentEnvironmentId),
      listPendingReceipts(currentEnvironmentId),
    ])
      .then(([historyItems, pendingItems]) => {
        if (!mounted) return;
        setReceipts(historyItems);
        setPendingReceipts(pendingItems);
      })
      .catch((error) => {
        console.error('Failed to load receipts:', error);
        if (!mounted) return;
        setReceiptsError('Unable to load receipt data.');
        setPendingError('Unable to load pending receipts.');
      })
      .finally(() => {
        if (mounted) {
          setReceiptsLoading(false);
          setPendingLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [currentEnvironmentId]);

  const [selectedReceiptUrl, setSelectedReceiptUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!currentEnvironmentId || !selectedReceipt) {
      setSelectedReceiptUrl(null);
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    setSelectedReceiptUrl(null);
    fetchReceiptHistoryFileBlobUrl(currentEnvironmentId, selectedReceipt.id)
      .then(url => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setSelectedReceiptUrl(url);
      })
      .catch(err => {
        console.error('Failed to load receipt file', err);
      });
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [currentEnvironmentId, selectedReceipt]);

  return (
    <div className="flex w-full h-full bg-[#010810] font-manrope overflow-hidden text-white">
      <div className="w-64 border-r border-white/[0.05] flex flex-col pt-8">
        <div className="px-4 mb-5">
          <h1 className="text-[20px] font-extrabold tracking-tight">Automation</h1>
          <p className="text-[12px] font-semibold text-[#486e9e] mt-1 leading-relaxed">
            Manage each automation entity in its own space.
          </p>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          <AutomationSidebarItem
            label="Activity Rules"
            icon="rule_settings"
            active={activeTab === 'Rules'}
            onClick={() => setActiveTab('Rules')}
          />
          <AutomationSidebarItem
            label="Receipt History"
            icon="receipt_long"
            active={activeTab === 'Receipts'}
            onClick={() => setActiveTab('Receipts')}
          />
        </nav>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {activeTab === 'Receipts' && (
          <div className="h-14 border-b border-white/[0.05] flex items-center px-8 gap-8">
            <AutomationSubNavButton
              label="Pending"
              active={activeReceiptsTab === 'Pending'}
              onClick={() => setActiveReceiptsTab('Pending')}
            />
            <AutomationSubNavButton
              label="History"
              active={activeReceiptsTab === 'History'}
              onClick={() => setActiveReceiptsTab('History')}
            />
            <AutomationSubNavButton
              label="Retention"
              active={activeReceiptsTab === 'Retention'}
              onClick={() => setActiveReceiptsTab('Retention')}
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-8 no-scrollbar">
          {backgroundScan.status !== 'idle' && (
            <div className="max-w-6xl mb-6">
              <div className={`rounded-2xl border px-5 py-4 flex items-center gap-4 ${
                backgroundScan.status === 'error'
                  ? 'bg-red-500/10 border-red-500/30'
                  : backgroundScan.status === 'done'
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-[#5b96f1]/10 border-[#5b96f1]/30'
              }`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  backgroundScan.status === 'error'
                    ? 'bg-red-500/20 text-red-200'
                    : backgroundScan.status === 'done'
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'bg-[#5b96f1]/20 text-[#9ec4ff]'
                }`}>
                  <span className={`material-symbols-outlined text-[20px] ${backgroundScan.status === 'processing' ? 'animate-spin' : ''}`}>
                    {backgroundScan.status === 'processing' ? 'progress_activity' : backgroundScan.status === 'done' ? 'check_circle' : 'error'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-extrabold text-white tracking-tight">
                    {backgroundScan.status === 'processing' && 'Receipt processing in background'}
                    {backgroundScan.status === 'done' && 'Receipt ready for review'}
                    {backgroundScan.status === 'error' && 'Receipt processing failed'}
                  </p>
                  <p className="text-[12px] text-white/60 mt-0.5 truncate">
                    {backgroundScan.fileName || 'Receipt'}
                    {backgroundScan.status === 'error' && backgroundScan.error ? ` — ${backgroundScan.error}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/transactions')}
                  className="text-[11px] font-extrabold uppercase tracking-[1px] px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 transition-colors text-white"
                >
                  {backgroundScan.status === 'done' ? 'Review' : 'Open'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Rules' && (
            <div className="max-w-6xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[24px] font-extrabold text-white tracking-tight mb-2">Activity Rules Management</h2>
                  <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed">
                    Configure and maintain transaction automation rules independently from receipt archive operations.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-[11px] font-extrabold uppercase tracking-[1px] text-[#8fb8ff]">
                    {rules.length} active
                  </div>
                  <button
                    onClick={() => {
                      reapplyRules();
                    }}
                    className="flex items-center gap-2 px-5 h-10 rounded-2xl bg-[#5b96f1] text-white text-[12px] font-extrabold uppercase tracking-[0.8px] shadow-[0_4px_12px_rgba(91,150,241,0.25)] hover:bg-[#6da2f3] hover:-translate-y-0.5 transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px]">auto_fix_high</span>
                    Apply To Historical
                  </button>
                </div>
              </div>

              <div className="grid gap-3">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="group flex items-center justify-between p-5 bg-white/[0.02] border border-white/[0.05] rounded-3xl hover:bg-white/[0.03] hover:border-[#5b96f1]/20 transition-all duration-300"
                  >
                    <div className="flex items-center gap-6">
                      <div className="w-12 h-12 rounded-2xl bg-[#5b96f1]/10 flex items-center justify-center text-[#5b96f1]">
                        <span className="material-symbols-outlined text-[24px]">
                          {rule.isRegex ? 'regular_expression' : 'storefront'}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[15px] font-extrabold text-white">{rule.pattern}</span>
                          {rule.isRegex && <span className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] font-bold text-[#486e9e] border border-white/5 uppercase">Regex</span>}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {rule.frequency && (
                            <div className="px-2 py-0.5 rounded bg-[#5b96f1]/10 text-[9px] font-extrabold text-[#5b96f1] border border-[#5b96f1]/20 uppercase tracking-[0.5px] flex items-center gap-1">
                              <span className="material-symbols-outlined text-[12px]">event_repeat</span>
                              {rule.frequency.replace('-', ' ')}
                            </div>
                          )}
                          {(rule.amountRange || rule.exactAmount) && (
                            <div className="px-2 py-0.5 rounded bg-orange-500/10 text-[9px] font-extrabold text-orange-500 border border-orange-500/20 uppercase tracking-[0.5px] flex items-center gap-1">
                              <span className="material-symbols-outlined text-[12px]">payments</span>
                              {rule.exactAmount ? `$${rule.exactAmount}` : `$${rule.amountRange?.min.toFixed(0)}-$${rule.amountRange?.max.toFixed(0)}`}
                            </div>
                          )}
                          <div className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-[0.5px] border flex items-center gap-1 ${
                            rule.autoReviewType === 'always' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                            rule.autoReviewType === 'exact' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' :
                            'bg-white/5 text-[#4e617d] border-white/10'
                          }`}>
                            <span className="material-symbols-outlined text-[12px]">
                              {rule.autoReviewType === 'never' ? 'visibility' : rule.autoReviewType === 'exact' ? 'rule' : 'check_circle'}
                            </span>
                            {rule.autoReviewType === 'exact' ? 'Exact Match' : rule.autoReviewType} review
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => removeRule(rule.id)}
                        className="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center"
                        title="Delete Rule"
                      >
                        <span className="material-symbols-outlined text-[20px]">delete</span>
                      </button>
                    </div>
                  </div>
                ))}

                {rules.length === 0 && (
                  <div className="py-24 text-center rounded-[32px] border-2 border-dashed border-white/5 bg-white/[0.01]">
                    <div className="w-16 h-16 rounded-3xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[#486e9e] mx-auto mb-6">
                      <span className="material-symbols-outlined text-[32px]">automation</span>
                    </div>
                    <h3 className="text-[17px] font-extrabold text-[#8a94a6]">No Activity Rules Yet</h3>
                    <p className="text-[13px] font-bold text-[#486e9e] mt-1 max-w-xs mx-auto">Create rules directly from the transaction detail sidebar to automate your finances.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'Receipts' && activeReceiptsTab === 'Pending' && (
            <div className="max-w-6xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[24px] font-extrabold text-white tracking-tight mb-2">Pending Receipts Queue</h2>
                  <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed">
                    Draft receipts waiting for your approval. These are stored persistently and expire after 7 days.
                  </p>
                </div>
                <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-[11px] font-extrabold uppercase tracking-[1px] text-[#8fb8ff]">
                  {pendingReceipts.length} pending
                </div>
              </div>

              {pendingLoading && (
                <div className="rounded-2xl border border-white/10 bg-[#081224]/50 px-4 py-6 text-[13px] font-semibold text-white/70">
                  Loading pending receipts...
                </div>
              )}

              {pendingError && (
                <div className="rounded-2xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-4 text-[13px] font-semibold text-[#ffb4b4]">
                  {pendingError}
                </div>
              )}

              {!pendingLoading && !pendingError && pendingReceipts.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/10 bg-[#081224]/35 px-4 py-10 text-center">
                  <p className="text-[15px] font-extrabold text-white/80">No pending receipts</p>
                  <p className="text-[13px] font-semibold text-[#486e9e] mt-2">
                    Receipts uploaded in draft mode will appear here for later approval.
                  </p>
                </div>
              )}

              {!pendingLoading && !pendingError && pendingReceipts.length > 0 && (
                <div className="grid gap-3">
                  {pendingReceipts.map((draft) => (
                    <div
                      key={draft.id}
                      className="flex items-center justify-between gap-4 rounded-3xl border border-white/[0.05] bg-[#081224]/55 px-5 py-4"
                    >
                      <div className="min-w-0 flex items-center gap-4 flex-1">
                        <div className="w-12 h-12 rounded-2xl bg-[#f59e0b]/10 text-[#f59e0b] flex items-center justify-center border border-[#f59e0b]/20">
                          <span className="material-symbols-outlined text-[24px]">
                            {draft.imageFilename?.toLowerCase().endsWith('.pdf') ? 'picture_as_pdf' : 'image'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-extrabold text-white truncate">{draft.retailer || draft.imageFilename || 'Unnamed'}</p>
                          <p className="text-[12px] font-semibold text-white/55 truncate">
                            Uploaded {formatDateTime(draft.createdAt)}
                          </p>
                          <p className="text-[12px] font-semibold text-[#f59e0b] truncate">
                            Expires {formatDateTime(draft.expiresAt)}
                            {typeof draft.totalPaid === 'number' ? ` • ${draft.totalPaid.toFixed(2)} ${draft.currency}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-[1px] border bg-[#f59e0b]/10 text-[#f59e0b] border-[#f59e0b]/20">
                          draft
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!currentEnvironmentId) return;
                            setApprovingId(draft.id);
                            try {
                              await approvePendingReceipt(currentEnvironmentId, draft.id);
                              setPendingReceipts(prev => prev.filter(r => r.id !== draft.id));
                            } catch (err) {
                              console.error('Failed to approve receipt:', err);
                            } finally {
                              setApprovingId(null);
                            }
                          }}
                          disabled={approvingId === draft.id || rejectingId === draft.id}
                          className="px-4 py-2 rounded-2xl bg-[#10b981] text-white text-[12px] font-extrabold hover:bg-[#059669] disabled:opacity-40 transition-colors"
                        >
                          {approvingId === draft.id ? 'Approving...' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!currentEnvironmentId) return;
                            setRejectingId(draft.id);
                            try {
                              await rejectPendingReceipt(currentEnvironmentId, draft.id);
                              setPendingReceipts(prev => prev.filter(r => r.id !== draft.id));
                            } catch (err) {
                              console.error('Failed to reject receipt:', err);
                            } finally {
                              setRejectingId(null);
                            }
                          }}
                          disabled={approvingId === draft.id || rejectingId === draft.id}
                          className="px-4 py-2 rounded-2xl bg-[#ef4444]/10 border border-[#ef4444]/20 text-[#ef4444] text-[12px] font-extrabold hover:bg-[#ef4444]/20 disabled:opacity-40 transition-colors"
                        >
                          {rejectingId === draft.id ? 'Rejecting...' : 'Reject'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'Receipts' && activeReceiptsTab === 'History' && (
            <div className="max-w-6xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[24px] font-extrabold text-white tracking-tight mb-2">Receipt Review History & Archive</h2>
                  <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed">
                    Review processed receipts, preview source files, and inspect receipt outcomes without mixing this flow with rule editing.
                  </p>
                </div>
                <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-[11px] font-extrabold uppercase tracking-[1px] text-[#8fb8ff]">
                  {receipts.length} stored
                </div>
              </div>

              {receiptsLoading && (
                <div className="rounded-2xl border border-white/10 bg-[#081224]/50 px-4 py-6 text-[13px] font-semibold text-white/70">
                  Loading receipt history...
                </div>
              )}

              {receiptsError && (
                <div className="rounded-2xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-4 text-[13px] font-semibold text-[#ffb4b4]">
                  {receiptsError}
                </div>
              )}

              {!receiptsLoading && !receiptsError && receipts.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/10 bg-[#081224]/35 px-4 py-10 text-center">
                  <p className="text-[15px] font-extrabold text-white/80">No recent receipts</p>
                  <p className="text-[13px] font-semibold text-[#486e9e] mt-2">
                    Receipt uploads from the last 30 days will appear here.
                  </p>
                </div>
              )}

              {!receiptsLoading && !receiptsError && receipts.length > 0 && (
                <div className="grid gap-3">
                  {receipts.map((receipt) => (
                    <div
                      key={receipt.id}
                      className="flex items-center justify-between gap-4 rounded-3xl border border-white/[0.05] bg-[#081224]/55 px-5 py-4"
                    >
                      <div className="min-w-0 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-[#5b96f1]/10 text-[#8fb8ff] flex items-center justify-center border border-[#5b96f1]/20">
                          <span className="material-symbols-outlined text-[24px]">
                            {receipt.imageFilename?.toLowerCase().endsWith('.pdf') ? 'picture_as_pdf' : 'image'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-extrabold text-white truncate">{receipt.retailer || receipt.imageFilename}</p>
                          <p className="text-[12px] font-semibold text-white/55 truncate">
                            Uploaded {formatDateTime(receipt.createdAt)}
                          </p>
                          <p className="text-[12px] font-semibold text-[#8fb8ff] truncate">
                            {receipt.receiptDate ? `Receipt date ${formatDateTime(receipt.receiptDate)}` : 'Receipt date unavailable'}
                            {typeof receipt.totalPaid === 'number' ? ` • ${receipt.totalPaid.toFixed(2)} PLN` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-[1px] border ${
                          receipt.status === 'done'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                            : receipt.status === 'error'
                              ? 'bg-red-500/10 text-red-300 border-red-500/20'
                              : 'bg-[#5b96f1]/10 text-[#8fb8ff] border-[#5b96f1]/20'
                        }`}>
                          {receipt.status}
                        </span>
                        {receipt.status === 'error' && (
                          <button
                            type="button"
                            disabled={retryingId === receipt.id || !currentEnvironmentId}
                            onClick={async () => {
                              if (!currentEnvironmentId) return;
                              setRetryingId(receipt.id);
                              try {
                                const blob = await fetchReceiptHistoryFileBlob(currentEnvironmentId, receipt.id);
                                const filename = receipt.imageFilename || `receipt-${receipt.id}`;
                                const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
                                setPendingRetryReceipt(file);
                                navigate('/transactions');
                              } catch (err) {
                                console.error('Failed to prepare receipt for re-upload:', err);
                              } finally {
                                setRetryingId(null);
                              }
                            }}
                            className="px-4 py-2 rounded-2xl bg-amber-500/15 text-amber-200 border border-amber-500/30 text-[12px] font-extrabold hover:bg-amber-500/25 transition-colors disabled:opacity-50"
                          >
                            {retryingId === receipt.id ? 'Loading…' : 'Retry'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={deletingId === receipt.id || !currentEnvironmentId}
                          onClick={async () => {
                            if (!currentEnvironmentId) return;
                            if (!window.confirm('Delete this receipt from history? This cannot be undone.')) return;
                            setDeletingId(receipt.id);
                            try {
                              await deleteReceiptHistory(currentEnvironmentId, receipt.id);
                              setReceipts((prev) => prev.filter((r) => r.id !== receipt.id));
                            } catch (err) {
                              console.error('Failed to delete receipt:', err);
                            } finally {
                              setDeletingId(null);
                            }
                          }}
                          className="px-4 py-2 rounded-2xl bg-red-500/15 text-red-200 border border-red-500/30 text-[12px] font-extrabold hover:bg-red-500/25 transition-colors disabled:opacity-50"
                        >
                          {deletingId === receipt.id ? 'Deleting…' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(receipt)}
                          className="px-4 py-2 rounded-2xl bg-[#5b96f1] text-white text-[12px] font-extrabold hover:bg-[#6da2f3] transition-colors"
                        >
                          Preview
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'Receipts' && activeReceiptsTab === 'Retention' && (
            <div className="max-w-4xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8">
                <h2 className="text-[24px] font-extrabold text-white tracking-tight mb-2">Receipt Retention Policy</h2>
                <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed">
                  Archive lifecycle and storage policy are managed in this dedicated sub-section.
                </p>
              </div>

              <div className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#8fb8ff]">policy</span>
                  <div>
                    <h3 className="text-[16px] font-extrabold text-white">Current Policy</h3>
                    <p className="text-[13px] text-[#486e9e] font-semibold mt-1">
                      Uploaded receipt files are retained for 30 days and then automatically purged from storage.
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#081224]/45 px-4 py-4">
                  <p className="text-[12px] font-semibold text-white/75">
                    This policy applies to receipt source files used for OCR and review. Records outside the retention window are removed by background cleanup routines.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedReceipt && selectedReceiptUrl && (
        <div className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-sm flex items-center justify-center px-6 py-6">
          <div className="w-full max-w-5xl h-[85vh] rounded-[32px] border border-white/10 bg-[#0a1425] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h3 className="text-[18px] font-extrabold text-white">{selectedReceipt.retailer || selectedReceipt.imageFilename}</h3>
                <p className="text-[12px] font-semibold text-[#486e9e] mt-1">
                  Stored until 30 days after upload • Uploaded {formatDateTime(selectedReceipt.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors flex items-center justify-center"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="flex-1 bg-[#020914]">
              {selectedReceipt.imageFilename?.toLowerCase().endsWith('.pdf') ? (
                <iframe src={selectedReceiptUrl} title={selectedReceipt.imageFilename} className="w-full h-full border-0" />
              ) : (
                <img src={selectedReceiptUrl} alt={selectedReceipt.imageFilename} className="w-full h-full object-contain" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AutomationSidebarItem({ label, icon, active, onClick }: { label: string; icon: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 h-11 rounded-xl transition-all ${active ? 'bg-white/5 text-white' : 'text-[#486e9e] hover:bg-white/[0.02] hover:text-[#8a94a6]'}`}
    >
      <span className="material-symbols-outlined text-[20px]">{icon}</span>
      <span className="text-[14px] font-extrabold">{label}</span>
    </button>
  );
}

function AutomationSubNavButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`h-full border-b-2 transition-all text-[13px] font-extrabold uppercase tracking-widest ${active ? 'border-[#5b96f1] text-white' : 'border-transparent text-[#486e9e] hover:text-[#8a94a6]'}`}
    >
      {label}
    </button>
  );
}
