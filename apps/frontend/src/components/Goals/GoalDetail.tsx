import { useGoals } from '../../contexts/GoalsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import type { SavedGoal } from '../../contexts/GoalsContext';

interface Props {
  goal: SavedGoal | null;
}

export default function GoalDetail({ goal }: Props) {
  const { calculateGoalProgress } = useGoals();
  const { groups } = useTransactions();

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
  const currentSaved = calculateGoalProgress(goal.id, allTxs);
  const target = parseFloat(goal.targetAmount.replace(/[^0-9.]/g, '')) || 0;
  const pct = target > 0 ? Math.min(100, (currentSaved / target) * 100) : 0;
  const toGo = Math.max(0, target - currentSaved);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden font-manrope">
      <div className="flex-1 overflow-y-auto px-8 py-7">

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <span className="text-5xl">{goal.template.emoji}</span>
          <div>
            <h2 className="app-text-title !text-[22px]">{goal.template.name}</h2>
            {target > 0 && (
              <p className="app-text-data text-[#4e617d] mt-0.5">Goal: ${target.toLocaleString()}</p>
            )}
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
            <StatRow label="Saved" value={`$${currentSaved.toLocaleString()}`} color="text-[#4e96f1]" />
            <StatRow label="To go"   value={`$${toGo.toLocaleString()}`}           color="text-white" />
            {target > 0 && (
              <StatRow label="Target" value={`$${target.toLocaleString()}`}         color="text-[#4e617d]" />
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

        {/* Empty detail placeholder */}
        <div className="flex flex-col items-center justify-center py-12 border border-dashed border-[#1e293b] rounded-2xl">
          <span className="material-symbols-outlined text-3xl text-[#1e293b] mb-3">pending</span>
          <p className="text-xs text-[#2d3b4f] text-center">
            More details coming soon
          </p>
        </div>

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
