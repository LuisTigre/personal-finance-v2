import type { Transaction, TransactionGroup } from '../../data/transactions';
import TransactionRow from './TransactionRow';

interface TransactionListProps {
  groups: TransactionGroup[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string) => void;
  variant?: 'default' | 'history';
}

export default function TransactionList({ 
  groups, 
  selectedId, 
  onSelect, 
  onCategoryChange,
  variant = 'default'
}: TransactionListProps) {
  return (
    <div className="flex-1 overflow-y-auto no-scrollbar relative">
      {groups.map((group) => (
        <div key={group.dateLabel}>
          <div className="sticky top-0 z-20 bg-[#010810]/90 backdrop-blur-md px-6 py-4">
            <span className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">
              {group.dateLabel}
            </span>
          </div>
          
          <div className="px-3">
            {group.items.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                isSelected={tx.id === selectedId}
                onSelect={onSelect}
                onCategoryChange={onCategoryChange}
                variant={variant}
              />
            ))}
          </div>
        </div>
      ))}
      <div className="h-32" />
    </div>
  );
}
