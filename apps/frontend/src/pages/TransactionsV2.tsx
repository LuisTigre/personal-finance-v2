/**
 * TransactionsV2 — Vixuz redesign, MOBILE ONLY visual layer.
 *
 * Route: /transactions-v2
 *
 * Phase 1 (current): renders with MOCK DATA to validate the visual design.
 * Phase 2 (next): wire to real TransactionsContext and APIs.
 *
 * Desktop layout is NOT touched — this page is mobile-first only.
 * The original /transactions page is unchanged.
 */

import { useState } from 'react';
import { TRANSACTIONS } from '../data/transactions';
import type { Transaction, SubItem } from '../data/transactions';
import {
  VixuzTransactionList,
  VixuzHeader,
  VixuzBottomNav,
  VixuzTransactionDetail,
  VixuzMerchantEditor,
  VixuzSettingsSheet,
} from '../components/Vixuz';
import type { NavTab, TransactionDetailData, MerchantData } from '../components/Vixuz';

// ── Mock summary (Phase 1 — will come from real data in Phase 2) ──────────────
const MOCK_SUMMARY = {
  income:  'zł 8 000',
  spent:   'zł 3 200',
  balance: 'zł 4 800',
  balancePositive: true,
};

// ── Helper: build TransactionDetailData from Transaction ──────────────────────
function txToDetail(tx: Transaction): TransactionDetailData {
  return {
    id: tx.id,
    title: tx.description || tx.merchant || 'Transaction',
    meta: tx.account,
    amount: tx.amount,
    isCredit: tx.income === true,
    date: tx.date,
    merchantDisplay: tx.merchantDisplay,
    merchantPrimaryColor: tx.merchantPrimaryColor,
    merchantSecondaryColor: tx.merchantSecondaryColor,
    category: tx.category,
    categoryEmoji: tx.categoryEmoji,
    account: tx.account,
    accountEmoji: '🏦',
    similar: [],
  };
}

// ── Helper: build detail from sub-item ───────────────────────────────────────
function subItemToDetail(item: SubItem, parent: Transaction): TransactionDetailData {
  return {
    id: item.id,
    title: item.name,
    meta: parent.merchant,
    amount: `zł ${item.amount}`,
    isCredit: item.income === true,
    date: parent.date,
    merchantDisplay: parent.merchantDisplay,
    merchantPrimaryColor: parent.merchantPrimaryColor,
    merchantSecondaryColor: parent.merchantSecondaryColor,
    category: item.category,
    categoryEmoji: item.categoryEmoji,
    account: parent.account,
    accountEmoji: '🏦',
    similar: [],
  };
}

export default function TransactionsV2() {
  // ── Navigation ────────────────────────────────────────────────────────────
  const [activeNav, setActiveNav] = useState<NavTab>('activity');

  // ── Search ────────────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');

  // ── Detail sheet ─────────────────────────────────────────────────────────
  const [detailData, setDetailData] = useState<TransactionDetailData | null>(null);

  // ── Merchant editor ───────────────────────────────────────────────────────
  const [merchantOpen, setMerchantOpen] = useState(false);
  const [merchantInitial, setMerchantInitial] = useState<MerchantData>({ name: '' });

  // ── Settings sheet ────────────────────────────────────────────────────────
  const [settingsOpen, setSettingsOpen] = useState(false);

  // ── Open transaction detail ───────────────────────────────────────────────
  function openTx(id: string) {
    const tx = TRANSACTIONS.flatMap((g) => g.items).find((t) => t.id === id);
    if (tx) setDetailData(txToDetail(tx));
  }

  function openSubItem(item: SubItem, parent: Transaction) {
    setDetailData(subItemToDetail(item, parent));
  }

  // ── Open merchant editor from detail ─────────────────────────────────────
  function openMerchantEditor() {
    if (!detailData) return;
    setMerchantInitial({
      name: detailData.title,
      display: detailData.merchantDisplay,
      primaryColor: detailData.merchantPrimaryColor,
      secondaryColor: detailData.merchantSecondaryColor,
    });
    setMerchantOpen(true);
  }

  // ── Filtered groups ───────────────────────────────────────────────────────
  const filteredGroups = searchQuery.trim()
    ? TRANSACTIONS.map((g) => ({
        ...g,
        items: g.items.filter((t) =>
          (t.merchant + ' ' + (t.description ?? '') + ' ' + t.account)
            .toLowerCase()
            .includes(searchQuery.toLowerCase()),
        ),
      })).filter((g) => g.items.length > 0)
    : TRANSACTIONS;

  return (
    <div className="flex flex-col h-full w-full overflow-hidden font-manrope bg-[#010810]">

      {/* ── Vixuz Header ── */}
      <VixuzHeader
        summary={MOCK_SUMMARY}
        onSearch={setSearchQuery}
        searchValue={searchQuery}
        onSettings={() => setSettingsOpen(true)}
      />

      {/* ── Feed ── */}
      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain" style={{ paddingBottom: 'calc(60px + env(safe-area-inset-bottom, 0px))' }}>
        <VixuzTransactionList
          groups={filteredGroups}
          onOpen={openTx}
          onSubItemOpen={openSubItem}
        />
      </div>

      {/* ── Bottom Nav ── */}
      <VixuzBottomNav active={activeNav} onChange={setActiveNav} />

      {/* ── Transaction Detail Sheet ── */}
      <VixuzTransactionDetail
        open={!!detailData}
        data={detailData}
        onClose={() => setDetailData(null)}
        onEditMerchant={openMerchantEditor}
      />

      {/* ── Merchant Editor Sheet ── */}
      <VixuzMerchantEditor
        open={merchantOpen}
        initial={merchantInitial}
        onClose={() => setMerchantOpen(false)}
        onSave={(data) => {
          console.log('Merchant saved:', data);
          setMerchantOpen(false);
        }}
      />

      {/* ── Settings Sheet ── */}
      <VixuzSettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

    </div>
  );
}
