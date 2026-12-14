import { useState, useEffect } from 'react';
import { pinId } from '../lib/listDates';
import { useParams, useNavigate } from 'react-router-dom';
import AddGoalModal from '../components/Goals/AddGoalModal';
import GoalFeed from '../components/Goals/GoalFeed';
import GoalDetail from '../components/Goals/GoalDetail';
import GoalSheet from '../components/Goals/GoalSheet';
import { useMediaQuery } from '../hooks/useMediaQuery';
import PanelDivider from '../components/PanelDivider';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useGoals } from '../contexts/GoalsContext';
import { useTransactions } from '../contexts/TransactionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { fetchAccounts } from '../api/accountService';
import type { AccountRecord } from '../types/accounts';
import type { GoalTemplate } from '../components/Goals/AddGoalModal';

export default function Goals() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { goals, addGoal, calculateGoalProgress } = useGoals();
  const { groups } = useTransactions();
  const { currentEnvironmentId } = useEnvironment();
  const selectedId = id || null;
  // Phones: the list stays on screen and a goal opens in a bottom sheet.
  const isMobile = useMediaQuery('(max-width: 767px)');
  const [showModal, setShowModal] = useState(false);
  const [freshGoalIds, setFreshGoalIds] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const { setOnAddGoal } = useHeaderSetters();

  const setSelectedId = (newId: string | null) => {
    if (newId) {
      navigate(`/goals/${newId}`);
    } else {
      // Closing a sheet that was opened from the list goes back, so the phone's Back button also closes it.
      if (isMobile && window.history.state?.idx > 0) navigate(-1);
      else navigate('/goals', { replace: true });
    }
  };

  useEffect(() => {
    setOnAddGoal(() => setShowModal(true));
    return () => setOnAddGoal(undefined);
  }, [setOnAddGoal]);

  useEffect(() => {
    if (!currentEnvironmentId) return;
    fetchAccounts(currentEnvironmentId)
      .then(setAccounts)
      .catch((err) => console.error('Failed to load accounts for goals:', err));
  }, [currentEnvironmentId]);

  const selectedGoal = goals.find((g) => g.id === selectedId) ?? null;

  const allTxs = groups.flatMap(g => g.items);
  const totalSaved  = goals.reduce((s, g) => s + calculateGoalProgress(g.id, allTxs), 0);
  const totalTarget = goals.reduce((s, g) => s + (g.targetAmount || 0), 0);

  async function handleComplete(draft: {
    template: GoalTemplate | null;
    targetAmount: string;
    startedSaving: boolean | null;
    accountAmounts: Record<string, string>;
    accountUseAll: Record<string, boolean>;
  }) {
    if (!draft.template) return;
    const saved = Object.values(draft.accountAmounts)
      .reduce((s, v) => s + (parseFloat(v.replace(/[^0-9.]/g, '')) || 0), 0);
    const targetNum = parseFloat(draft.targetAmount.replace(/[^0-9.]/g, '')) || 0;

    try {
      const created = await addGoal({
        name: draft.template.name,
        emoji: draft.template.emoji,
        description: draft.template.desc,
        targetAmount: targetNum,
        initialAmount: saved,
      });
      setFreshGoalIds((prev) => pinId(prev, created.id));
      setSelectedId(created.id);
      setShowModal(false);
    } catch (err) {
      console.error('Failed to create goal:', err);
    }
  }

  return (
    <div className="flex flex-1 overflow-hidden font-manrope relative">
      {/* Left panel — Goal feed */}
      <div className={`
        flex-1 flex flex-col overflow-hidden 
        ${selectedId && !isMobile ? 'hidden md:flex' : 'flex'}
        md:w-1/2
      `}>
        <GoalFeed
          goals={goals}
          freshIds={freshGoalIds}
          selectedId={selectedId}
          onSelect={setSelectedId}
          totalSaved={totalSaved}
          totalTarget={totalTarget}
        />
      </div>

      <PanelDivider className="hidden md:block" />

      {/* Right panel — Goal detail (desktop) */}
      {!isMobile && (
        <div className="flex-1 flex flex-col overflow-hidden md:w-1/2">
          <GoalDetail
            goal={selectedGoal}
            onDeleted={() => setSelectedId(null)}
            onBack={() => setSelectedId(null)}
          />
        </div>
      )}

      {/* Phones: goal detail in a bottom sheet over the list */}
      {isMobile && selectedGoal && (
        <GoalSheet key={selectedGoal.id} goal={selectedGoal} onClose={() => setSelectedId(null)} />
      )}

      {/* Add Goal Modal */}
      {showModal && (
        <AddGoalModal
          accounts={accounts}
          onClose={() => setShowModal(false)}
          onComplete={handleComplete}
        />
      )}
    </div>
  );
}
