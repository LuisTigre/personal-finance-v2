import { useState, useEffect } from 'react';
import { useGoals } from '../../contexts/GoalsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import type { SavedGoal } from '../../contexts/GoalsContext';
import RecurringLineChart from '../Recurring/RecurringLineChart';
import { useHeaderSetters } from '../../contexts/HeaderActionsContext';
import type { HistoryEntry } from '../../data/recurrings';
import { formatMoney } from '../../lib/currency';

interface Props {
  goal: SavedGoal | null;
  onDeleted?: () => void;
  onBack?: () => void;
}

export default function GoalDetail({ goal, onDeleted, onBack }: Props) {
  const { calculateGoalProgress, updateGoal, deleteGoal } = useGoals();
  const { setOnEditGoal, setOnDeleteGoal } = useHeaderSetters();
  const { groups } = useTransactions();
  const { currentEnvironment } = useEnvironment();
  const baseCurrency = currentEnvironment?.baseCurrency || 'PLN';
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmoji, setEditEmoji] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (goal) {
      setOnEditGoal(() => startEdit);
      setOnDeleteGoal(() => handleDelete);
    } else {
      setOnEditGoal(undefined);
      setOnDeleteGoal(undefined);
    }
    return () => {
      setOnEditGoal(undefined);
      setOnDeleteGoal(undefined);
    };
  }, [goal, setOnEditGoal, setOnDeleteGoal]);

  function startEdit() {
    if (!goal) return;
    setEditName(goal.name);
    setEditEmoji(goal.emoji ?? '');
    setEditTarget(String(goal.targetAmount));
    setIsEditing(true);
  }

  async function saveEdit() {
    if (!goal) return;
    setSaving(true);
    try {
      await updateGoal(goal.id, {
        name: editName || undefined,
        emoji: editEmoji || undefined,
        targetAmount: parseFloat(editTarget) || undefined,
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!goal) return;
    setDeleting(true);
    try {
      await deleteGoal(goal.id);
      onDeleted?.();
    } finally {
      setDeleting(false);
    }
  }

  /* ── Empty state — no goal selected ── */
  if (!goal) {
    return (
      <div className="w-full h-full flex items-center justify-center font-manrope">
        <div className="text-center">
          <span className="material-symbols-outlined text-5xl block mb-3 opacity-10 text-white">
            flag
          </span>
          <p className="text-sm text-[#2d3b4f]">Select a goal to view details</p>
        </div>
      </div>
    );
  }

  /* ── Detail view ── */
  const allTxs = groups.flatMap(g => g.items);
  const goalTxs = allTxs.filter((tx: any) => tx.goalId === goal.id);
  const currentSaved = calculateGoalProgress(goal.id, allTxs);
  const target = goal.targetAmount;
  const pct = target > 0 ? Math.min(100, (currentSaved / target) * 100) : 0;
  const toGo = Math.max(0, target - currentSaved);

  // Chart: monthly contributions for current year
  const currentYear = new Date().getFullYear();
  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyTotals = Array.from({ length: 12 }, () => 0);
  goalTxs.forEach((tx: any) => {
    const d = new Date(tx.date + 'T12:00:00');
    if (d.getFullYear() === currentYear) {
      monthlyTotals[d.getMonth()] += Math.abs(tx.amount);
    }
  });
  const chartData: HistoryEntry[] = monthLabels.map((month, i) => ({ month, amount: monthlyTotals[i] }));

  // Key metrics: last 4 years
  const metricYears = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];
  const yearlyMetrics = metricYears.map((year) => {
    const yearTxs = goalTxs.filter((tx: any) => new Date(tx.date + 'T12:00:00').getFullYear() === year);
    const savedPerYear = yearTxs.reduce((sum: number, tx: any) => sum + Math.abs(tx.amount), 0);
    const avgTransaction = yearTxs.length > 0 ? savedPerYear / yearTxs.length : 0;
    return { year, savedPerYear, avgTransaction };
  });

  const currencyCode = (goalTxs[0] as any)?.currency || baseCurrency;
  const fmt = (n: number) => formatMoney(n, currencyCode);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden font-manrope">
      <div className="flex-1 overflow-y-auto px-8 py-7">

        {/* Header */}
        <div className="flex items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <span className="text-5xl">{goal.emoji ?? '🎯'}</span>
            <div>
              <h2 className="app-text-title !text-[22px]">{goal.name}</h2>
              {target > 0 && (
                <p className="app-text-data text-[#4e617d] mt-0.5">Goal: {fmt(target)}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Mobile Back Button - on the right per Rule 25 */}
            <button
              onClick={onBack}
              className="md:hidden p-2 rounded-lg text-[#4e617d] hover:text-white hover:bg-[#1e293b] transition-colors"
              title="Go back"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            </button>

            <button
              onClick={startEdit}
              className="p-1.5 rounded-lg text-[#4e617d] hover:text-white hover:bg-[#1e293b] transition-colors"
              title="Edit goal"
            >
              <span className="material-symbols-outlined text-[18px]">edit</span>
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="p-1.5 rounded-lg text-[#4e617d] hover:text-red-400 hover:bg-red-400/10 transition-colors disabled:opacity-50"
              title="Delete goal"
            >
              <span className="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        </div>

        {/* Progress ring + stats */}
        <div className="bg-[#0a101d] border border-[#1e293b] rounded-2xl p-6 mb-6 flex items-center gap-8">
          {/* Ring */}
          <div className="relative w-24 h-24 flex-shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r="38" fill="none" stroke="#1e293b" strokeWidth="9"/>
              <circle
                cx="48" cy="48" r="38" fill="none"
                stroke="#4e96f1" strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 38}`}
                strokeDashoffset={`${2 * Math.PI * 38 * (1 - pct / 100)}`}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-sm font-bold text-white">{pct.toFixed(0)}%</span>
            </div>
          </div>

          {/* Stats */}
          <div className="flex-1 space-y-3">
            <StatRow label="Saved" value={fmt(currentSaved)} color="text-[#4e96f1]" />
            <StatRow label="To go"   value={fmt(toGo)}           color="text-white" />
            {target > 0 && (
              <StatRow label="Target" value={fmt(target)}         color="text-[#4e617d]" />
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="mb-8">
          <div className="flex justify-between text-xs text-[#4e617d] mb-2">
            <span>Progress</span>
            <span>{pct.toFixed(1)}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#1e293b] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#4e96f1] transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Edit form */}
        {isEditing ? (
          <div className="bg-[#0a101d] border border-[#4e96f1]/30 rounded-2xl p-6 mb-6 space-y-4">
            <h3 className="text-sm font-semibold text-white mb-2">Edit Goal</h3>

            <div>
              <label className="text-xs text-[#4e617d] mb-1 block">Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full bg-[#0f1724] border border-[#1e293b] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#4e96f1]/60"
              />
            </div>

            <div>
              <label className="text-xs text-[#4e617d] mb-1 block">Emoji</label>
              <input
                type="text"
                value={editEmoji}
                onChange={(e) => setEditEmoji(e.target.value)}
                className="w-full bg-[#0f1724] border border-[#1e293b] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#4e96f1]/60"
                placeholder="🎯"
              />
            </div>

            <div>
              <label className="text-xs text-[#4e617d] mb-1 block">Target Amount</label>
              <div className="flex items-center gap-1 bg-[#0f1724] border border-[#1e293b] rounded-xl px-3 py-2">
                <span className="text-sm text-[#4e617d]">{currencyCode}</span>
                <input
                  type="number"
                  min="0"
                  value={editTarget}
                  onChange={(e) => setEditTarget(e.target.value)}
                  className="flex-1 bg-transparent text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setIsEditing(false)}
                className="flex-1 py-2 border border-[#1e293b] text-[#4e617d] rounded-xl text-sm hover:text-white hover:border-[#2d3b4f] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveEdit}
                disabled={saving}
                className="flex-1 py-2 bg-[#4e96f1] hover:bg-[#3a80e0] text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Chart + Key metrics */}
            <div className="mb-6 space-y-4">
              <RecurringLineChart data={chartData} />

              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
                <div className="grid grid-cols-3 px-5 py-3 border-b border-white/[0.06]">
                  <p className="text-[12px] font-extrabold text-white">Key metrics</p>
                  <p className="text-[12px] font-semibold text-[#8a94a6] text-right">Saved per year</p>
                  <p className="text-[12px] font-semibold text-[#8a94a6] text-right">Avg transaction</p>
                </div>
                <div className="divide-y divide-white/[0.05]">
                  {yearlyMetrics.map((row) => (
                    <div key={row.year} className="grid grid-cols-3 px-5 py-2.5">
                      <p className="text-[12px] text-[#8a94a6]">{row.year}</p>
                      <p className="text-[12px] text-white tabular-nums text-right">{fmt(row.savedPerYear)}</p>
                      <p className="text-[12px] text-white tabular-nums text-right">{fmt(row.avgTransaction)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Transaction history */}
            <div className="space-y-4 pb-4">
              <h5 className="app-text-label">Occurrence history</h5>
              {goalTxs.length === 0 ? (
                <p className="text-[13px] text-[#2e3f54]">No transactions linked to this goal yet.</p>
              ) : (
                <div className="space-y-0.5">
                  {[...goalTxs].sort((a: any, b: any) => new Date(b.transactionDate ?? b.date).getTime() - new Date(a.transactionDate ?? a.date).getTime()).map((tx: any) => (
                    <div key={tx.id} className="flex items-center justify-between p-4 rounded-xl hover:bg-white/[0.02] transition-all">
                      <div className="flex items-center gap-4">
                        <div className="w-28 text-[12px] font-bold text-[#4e617d]">{tx.date}</div>
                        <span className="material-symbols-outlined text-[14px] text-[#22c55e]">check_circle</span>
                        <span className="text-[13px] font-semibold text-[#8a94a6]">{tx.merchant}</span>
                      </div>
                      <span className="text-[14px] font-bold text-white tabular-nums">{tx.amount}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

      </div>
    </div>
  );
}

// ─── Stat row ─────────────────────────────────────────────────────────────────
function StatRow({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="app-text-label">{label}</span>
      <span className={`app-text-data tabular-nums ${color}`}>{value}</span>
    </div>
  );
}
