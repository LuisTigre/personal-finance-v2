import { useState, useEffect } from 'react';
import AddGoalModal from '../components/Goals/AddGoalModal';
import GoalFeed from '../components/Goals/GoalFeed';
import GoalDetail from '../components/Goals/GoalDetail';
import PanelDivider from '../components/PanelDivider';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useGoals } from '../contexts/GoalsContext';
import { useTransactions } from '../contexts/TransactionsContext';
import type { GoalTemplate } from '../components/Goals/AddGoalModal';

export default function Goals() {
  const { goals, addGoal, calculateGoalProgress } = useGoals();
  const { groups } = useTransactions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const { setOnAddGoal } = useHeaderSetters();

  // Register the header "Add a goal" button callback
  useEffect(() => {
    setOnAddGoal(() => setShowModal(true));
    return () => setOnAddGoal(undefined);
  }, [setOnAddGoal]);

  const selectedGoal = goals.find((g) => g.id === selectedId) ?? null;

  const allTxs = groups.flatMap(g => g.items);
  const totalSaved  = goals.reduce((s, g) => s + calculateGoalProgress(g.id, allTxs), 0);
  const totalTarget = goals.reduce((s, g) => s + (parseFloat(g.targetAmount.replace(/[^0-9.]/g, '')) || 0), 0);

  function handleComplete(draft: {
    template: GoalTemplate | null;
    targetAmount: string;
    startedSaving: boolean | null;
    accountAmounts: Record<string, string>;
    accountUseAll: Record<string, boolean>;
  }) {
    if (!draft.template) return;
    const saved = Object.values(draft.accountAmounts)
      .reduce((s, v) => s + (parseFloat(v.replace(/[^0-9.]/g, '')) || 0), 0);
    
    addGoal({
      id: crypto.randomUUID(),
      template: draft.template,
      targetAmount: draft.targetAmount,
      initialAmount: saved,
    });
    setShowModal(false);
  }

  return (
    <div className="flex flex-1 overflow-hidden font-manrope">

      {/* Left panel — Goal feed */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        <GoalFeed
          goals={goals}
          selectedId={selectedId}
          onSelect={setSelectedId}
          totalSaved={totalSaved}
          totalTarget={totalTarget}
        />
      </div>

      <PanelDivider />

      {/* Right panel — Goal detail (empty) */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        <GoalDetail goal={selectedGoal} />
      </div>

      {/* Add Goal Modal */}
      {showModal && (
        <AddGoalModal
          onClose={() => setShowModal(false)}
          onComplete={handleComplete}
        />
      )}
    </div>
  );
}
