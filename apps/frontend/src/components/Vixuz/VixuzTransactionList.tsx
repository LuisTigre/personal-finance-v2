/**
 * VixuzTransactionList — groups transactions by date and renders them
 * with VixuzDateHeader + VixuzTransactionRow.
 *
 * This replaces TransactionFeed on MOBILE only.
 * Desktop layout (TransactionFeed + PanelDivider + TransactionDetail) is unchanged.
 */

import type { Transaction, TransactionGroup, SubItem } from '../../data/transactions';
import VixuzDateHeader from './VixuzDateHeader';
import VixuzTransactionRow from './VixuzTransactionRow';

interface VixuzTransactionListProps {
  /** Pre-grouped data (same shape as TransactionFeed receives) */
  groups: TransactionGroup[];
  /** Currently open transaction id */
  activeId?: string | null;
  onOpen: (id: string) => void;
  onSubItemOpen?: (subItem: SubItem, parentTx: Transaction) => void;
  onSelect?: (id: string) => void;
  /** Show a loading skeleton */
  loading?: boolean;
  /** Show an error message */
  error?: string | null;
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-0">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 px-4 py-2.5 border-b border-white/[0.04] animate-pulse"
        >
          <div className="w-9 h-9 rounded-full bg-white/[0.06] shrink-0" />
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <div className="h-2.5 w-32 rounded bg-white/[0.06]" />
            <div className="h-2 w-20 rounded bg-white/[0.04]" />
          </div>
          <div className="h-2.5 w-16 rounded bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}

export default function VixuzTransactionList({
  groups,
  activeId,
  onOpen,
  onSubItemOpen,
  onSelect,
  loading = false,
  error = null,
}: VixuzTransactionListProps) {
  if (loading) return <LoadingSkeleton />;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 gap-2 text-center">
        <p className="font-manrope font-bold text-sm text-white/40">Erro ao carregar</p>
        <p className="font-manrope text-xs text-white/25">{error}</p>
      </div>
    );
  }

  if (!groups || groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 gap-2 text-center">
        <p className="font-manrope font-bold text-sm text-white/40">Sem transações</p>
        <p className="font-manrope text-xs text-white/25">
          Adiciona a tua primeira transação para começares.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {groups.map((group) => (
        <div key={group.dateLabel}>
          <VixuzDateHeader label={group.dateLabel} />
          {group.items.map((tx: Transaction) => (
            <VixuzTransactionRow
              key={tx.id}
              tx={tx}
              isActive={activeId === tx.id}
              onOpen={onOpen}
              onSubItemOpen={onSubItemOpen}
              onSelect={onSelect}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
