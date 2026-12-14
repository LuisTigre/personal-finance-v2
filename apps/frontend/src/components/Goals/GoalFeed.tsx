import { useTransactions } from '../../contexts/TransactionsContext';
import { useGoals } from '../../contexts/GoalsContext';
import { useCurrency } from '../../hooks/useCurrency';
import type { SavedGoal } from '../../contexts/GoalsContext';
import { formatRegistered, partitionFresh, registrationTimeOf } from '../../lib/listDates';

interface Props {
  goals: SavedGoal[];
  freshIds?: string[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  totalSaved: number;
  totalTarget: number;
}

export default function GoalFeed({ goals, freshIds = [], selectedId, onSelect, totalSaved: _totalSaved, totalTarget }: Props) {
  const { groups } = useTransactions();
  const { calculateGoalProgress } = useGoals();
  const { fmt } = useCurrency();
  
  const allTxs = groups.flatMap(g => g.items);
  
  const liveTotalSaved = goals.reduce((sum, g) => sum + calculateGoalProgress(g.id, allTxs), 0);
  const toGo = Math.max(0, totalTarget - liveTotalSaved);
  const pct = totalTarget > 0 ? Math.min(100, (liveTotalSaved / totalTarget) * 100) : 0;

  return (
    <div className="flex flex-col w-full h-full overflow-hidden font-manrope">

      {/* ── Scrollable body ── */}
      <div className="flex-1 overflow-y-auto px-6 py-5 no-scrollbar">

        {/* Summary card */}
        <div className="relative bg-[#0a101d] border border-[#1e293b] rounded-2xl p-5 mb-6">
          <button className="absolute top-3.5 right-3.5 text-[#4e617d] hover:text-white transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
          </button>


          <div className="flex items-center justify-between">
            {/* Saved */}
            <div>
              <p className="text-xl font-bold text-white">
                {fmt(liveTotalSaved)}
              </p>
              <p className="app-text-label !text-[#4e617d] mt-0.5 uppercase tracking-widest text-[10px]">saved in total</p>
            </div>

            {/* Donut */}
            <div className="relative w-16 h-16 flex-shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r="26" fill="none" stroke="#1e293b" strokeWidth="7"/>
                <circle
                  cx="32" cy="32" r="26" fill="none"
                  stroke="#4e96f1" strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 26}`}
                  strokeDashoffset={`${2 * Math.PI * 26 * (1 - pct / 100)}`}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[10px] font-bold text-[#4e617d]">{pct.toFixed(0)}%</span>
              </div>
            </div>

            {/* To go */}
            <div className="text-right">
              <p className="text-xl font-bold text-white">
                {fmt(toGo)}
              </p>
              <p className="app-text-label !text-[#4e617d] mt-0.5 uppercase tracking-widest text-[10px]">remaining goal</p>
            </div>
          </div>
        </div>

        {/* Goal list or empty state */}
        {goals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-[#4e617d] text-sm">
              Your goals will appear here after you create them.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {(() => {
              const { fresh, rest } = partitionFresh(goals, freshIds);
              rest.sort((a, b) => registrationTimeOf(b.createdAt) - registrationTimeOf(a.createdAt));
              return [...fresh, ...rest];
            })().map((g) => (
              <GoalRow
                key={g.id}
                goal={g}
                currentSaved={calculateGoalProgress(g.id, allTxs)}
                isSelected={g.id === selectedId}
                onSelect={() => onSelect(g.id)}
              />
            ))}
          </div>
        )}
      </div>

    </div>
  );
}

// ─── Goal row (clickable list item) ──────────────────────────────────────────
function GoalRow({ goal, currentSaved, isSelected, onSelect }: { goal: SavedGoal; currentSaved: number; isSelected: boolean; onSelect: () => void }) {
  const { fmt } = useCurrency();
  const target = goal.targetAmount;
  const pct = target > 0 ? Math.min(100, (currentSaved / target) * 100) : 0;

  return (
    <div
      onClick={onSelect}
      className={`table-row-condensed min-h-[60px] !items-start ${isSelected ? 'is-selected' : ''}`}
    >
      {/* Emoji */}
      <span className="text-xl flex-shrink-0 ml-1 mt-0.5">{goal.emoji ?? '🎯'}</span>

      {/* Name and saved amount on one line, registered date and target under them,
          then a full-width progress bar: every row lines up the same way. */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <p className="table-text-primary text-[14px] truncate">{goal.name}</p>
          <p className={`table-text-amount !w-auto text-[15px] whitespace-nowrap shrink-0 ${pct >= 100 ? 'text-emerald-400' : ''}`}>
            {fmt(currentSaved)}
          </p>
        </div>
        <div className="flex items-baseline justify-between gap-3 mt-0.5">
          <p className="app-text-label !text-[#4e617d] text-[10px] font-medium truncate">
            {goal.createdAt ? `Registered ${formatRegistered(goal.createdAt)}` : ''}
          </p>
          {target > 0 && (
            <p className="app-text-label !text-[#4e617d] text-[10px] font-bold uppercase tracking-tight whitespace-nowrap shrink-0">of {fmt(target)}</p>
          )}
        </div>
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1 h-1 rounded-full bg-[#1e293b] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${pct >= 100 ? 'bg-emerald-500' : 'bg-[#4e96f1]'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="table-text-secondary !text-[9px] w-8 text-right flex-shrink-0 tabular-nums font-extrabold uppercase tracking-tight">{pct.toFixed(0)}%</span>
        </div>
      </div>
    </div>
  );
}
