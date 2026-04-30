import { useState } from 'react';
import { useGoals } from '../../contexts/GoalsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import type { SavedGoal } from '../../contexts/GoalsContext';

interface Props {
  goal: SavedGoal | null;
  onDeleted?: () => void;
}

export default function GoalDetail({ goal, onDeleted }: Props) {
  const { calculateGoalProgress, updateGoal, deleteGoal } = useGoals();
  const { groups } = useTransactions();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmoji, setEditEmoji] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
  const currentSaved = calculateGoalProgress(goal.id, allTxs);
  const target = goal.targetAmount;
  const pct = target > 0 ? Math.min(100, (currentSaved / target) * 100) : 0;
  const toGo = Math.max(0, target - currentSaved);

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
                <p className="app-text-data text-[#4e617d] mt-0.5">Goal: ${target.toLocaleString()}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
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

        {/* Edit form */}
        {isEditing && (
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
                <span className="text-sm text-[#4e617d]">$</span>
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
