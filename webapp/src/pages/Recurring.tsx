import { useState } from 'react';
import PanelDivider from '../components/PanelDivider';
import RecurringFeed from '../components/Recurring/RecurringFeed';
import RecurringDetail from '../components/Recurring/RecurringDetail';
import { MOCK_RECURRING_DETAIL, RECURRING_ITEMS } from '../data/recurrings';

export default function Recurring() {
  const [selectedId, setSelectedId] = useState<string | null>('r1');

  // For simulation, we just use the mock detail for the first one, or a derivation
  const activeDetail = selectedId === 'r1' ? MOCK_RECURRING_DETAIL : {
    ...(RECURRING_ITEMS.find(i => i.id === selectedId) || RECURRING_ITEMS[0]),
    rules: { minAmount: 0, maxAmount: 0, frequencyWeeks: 4 },
    metrics: [],
    history: [],
    lastTransactionAmount: 0,
    recentTransactions: []
  } as any;

  return (
    <div className="flex-1 flex overflow-hidden font-manrope bg-[#010810] text-white">
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden border-r border-white/[0.05]">
        <RecurringFeed 
          selectedId={selectedId} 
          onSelect={setSelectedId} 
        />
      </div>

      <PanelDivider />

      {/* ── RIGHT PANEL: Detail (flex-1) ── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30">
        <RecurringDetail data={activeDetail} />
      </div>
    </div>
  );
}
