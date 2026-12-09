import { useState } from 'react';
import type { AccountRecord } from '../../types/accounts';
import { useCurrency } from '../../hooks/useCurrency';

// ─── Types ────────────────────────────────────────────────────────────────────
export type GoalTemplate = {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  tag?: { label: string; emoji: string; color: string };
  section: 'recommended' | 'special';
};

// ─── Goal template data ───────────────────────────────────────────────────────
const TEMPLATES: GoalTemplate[] = [
  {
    id: 'emergency', name: 'Emergency Fund',
    emoji: '🆘', desc: 'Good for financial wellbeing',
    section: 'recommended',
  },
  {
    id: 'car', name: 'Car Repairs',
    emoji: '🚗', desc: 'Because you spend on',
    tag: { label: 'GAS & TOLLS', emoji: '⛽', color: 'bg-[#5ac8fa]/15 text-[#5ac8fa]' },
    section: 'recommended',
  },
  {
    id: 'vacation', name: 'Vacation Fund',
    emoji: '🏖️', desc: 'Because you spend on',
    tag: { label: 'TRAVEL & VACATION', emoji: '✈️', color: 'bg-[#a855f7]/15 text-[#a855f7]' },
    section: 'recommended',
  },
  { id: 'wedding',  name: 'Dream Wedding',    emoji: '💍', desc: '', section: 'special' },
  { id: 'gifts',   name: 'Holiday Gifts',     emoji: '🎁', desc: '', section: 'special' },
  { id: 'moving',  name: 'Moving Expenses',   emoji: '📦', desc: '', section: 'special' },
];

// ─── Step type ────────────────────────────────────────────────────────────────
type Step = 'pick' | 'target' | 'started' | 'accounts';

interface GoalDraft {
  template: GoalTemplate | null;
  targetAmount: string;
  startedSaving: boolean | null;
  accountAmounts: Record<string, string>;
  accountUseAll: Record<string, boolean>;
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  accounts: AccountRecord[];
  onClose: () => void;
  onComplete: (draft: GoalDraft) => void;
}

export default function AddGoalModal({ accounts, onClose, onComplete }: Props) {
  const [step, setStep] = useState<Step>('pick');
  const [draft, setDraft] = useState<GoalDraft>({
    template: null,
    targetAmount: '',
    startedSaving: null,
    accountAmounts: {},
    accountUseAll: {},
  });

  // Steps for progress bar
  const STEPS: Step[] = ['pick', 'target', 'started', 'accounts'];
  const stepIdx = STEPS.indexOf(step);

  function back() {
    if (stepIdx > 0) setStep(STEPS[stepIdx - 1]);
    else onClose();
  }

  function pickTemplate(t: GoalTemplate) {
    setDraft((d) => ({ ...d, template: t }));
    setStep('target');
  }

  function setTarget() {
    setStep('started');
  }

  function setStarted(v: boolean) {
    setDraft((d) => ({ ...d, startedSaving: v }));
    setStep('accounts');
  }

  function finish() {
    const total = Object.values(draft.accountAmounts)
      .reduce((s, v) => s + (parseFloat(v.replace(/[^0-9.]/g, '')) || 0), 0);
    onComplete({ ...draft, accountAmounts: draft.accountAmounts });
  }

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-[120] flex items-end md:items-center justify-center bg-dark-neutral-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative flex w-full md:w-[460px] max-h-[92dvh] md:max-h-[90vh] flex-col overflow-hidden bg-dark-neutral-surface border-t md:border border-dark-neutral-border rounded-t-2xl md:rounded-2xl shadow-2xl font-manrope">

        <div className="flex shrink-0 justify-center pt-3 pb-1 md:hidden">
          <div className="w-9 h-1 rounded-full bg-white/20" />
        </div>

        {/* ── Header row ── */}
        <div className="flex shrink-0 items-center justify-between px-6 pt-5 pb-4">
          <button onClick={back} className="text-[#4e617d] hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"/>
            </svg>
          </button>

          {/* Progress bar */}
          <div className="flex gap-1.5">
            {STEPS.map((s, i) => (
              <div key={s} className={`h-1.5 rounded-full transition-all duration-300
                ${i <= stepIdx ? 'bg-[#4e96f1] w-8' : 'bg-[#1e293b] w-5'}`} />
            ))}
          </div>

          <button onClick={onClose} className="text-[#4e617d] hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* ── Step content ── */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {step === 'pick'     && <StepPick    onPick={pickTemplate} />}
          {step === 'target'   && <StepTarget  draft={draft} setDraft={setDraft} onNext={setTarget} />}
          {step === 'started'  && <StepStarted onSelect={setStarted} />}
          {step === 'accounts' && <StepAccounts accounts={accounts} draft={draft} setDraft={setDraft} onFinish={finish} />}
        </div>
      </div>
    </div>
  );
}

// ─── Step 1: Pick a goal type ─────────────────────────────────────────────────
function StepPick({ onPick }: { onPick: (t: GoalTemplate) => void }) {
  const recommended = TEMPLATES.filter((t) => t.section === 'recommended');
  const special     = TEMPLATES.filter((t) => t.section === 'special');
  const [customName, setCustomName] = useState('');

  function pickCustom() {
    const name = customName.trim();
    if (!name) return;
    onPick({
      id: `custom-${Date.now()}`,
      name,
      emoji: '🛠️',
      desc: 'Custom plan',
      section: 'special',
    });
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-white text-center mb-6">What are you saving for?</h2>

      <p className="text-[11px] font-bold text-[#4e96f1] uppercase tracking-wider mb-3">
        ✦ Recommended
      </p>
      <div className="space-y-2 mb-6">
        {recommended.map((t) => (
          <TemplateRow key={t.id} t={t} onPick={onPick} />
        ))}

        <div className="bg-[#0f1724] border border-dashed border-[#4e96f1]/45 rounded-xl p-4">
          <p className="text-sm font-semibold text-white mb-1">Custom plan</p>
          <p className="text-xs text-[#4e617d] mb-3">Type your own goal name (for example: Emergency car repair)</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Enter custom goal name"
              className="flex-1 h-9 rounded-lg bg-[#0a101d] border border-[#1e293b] px-3 text-sm text-white placeholder-[#4e617d] outline-none focus:border-[#4e96f1]/60"
            />
            <button
              onClick={pickCustom}
              disabled={!customName.trim()}
              className="h-9 px-3 rounded-lg bg-[#4e96f1] hover:bg-[#3a80e0] text-white text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Create
            </button>
          </div>
        </div>
      </div>

      <p className="text-[11px] font-semibold text-[#4e617d] uppercase tracking-wider mb-3">
        Special Occasions
      </p>
      <div className="space-y-2">
        {special.map((t) => (
          <TemplateRow key={t.id} t={t} onPick={onPick} />
        ))}
      </div>
    </div>
  );
}

function TemplateRow({ t, onPick }: { t: GoalTemplate; onPick: (t: GoalTemplate) => void }) {
  return (
    <button
      onClick={() => onPick(t)}
      className="w-full flex items-center justify-between px-4 py-3.5 bg-[#0f1724] border border-[#1e293b] rounded-xl hover:border-[#4e96f1]/50 hover:bg-[#0f1e35] transition-all text-left group"
    >
      <div>
        <p className="text-sm font-semibold text-white">{t.name}</p>
        {t.desc && (
          <p className="text-xs text-[#4e617d] mt-0.5 flex items-center gap-1.5">
            {t.desc}
            {t.tag && (
              <span className={`category-tag flex items-center gap-1 ${t.tag.color}`}>
                {t.tag.emoji} {t.tag.label}
              </span>
            )}
          </p>
        )}
      </div>
      <span className="text-2xl ml-3 flex-shrink-0">{t.emoji}</span>
    </button>
  );
}

// ─── Step 2: How much to save ─────────────────────────────────────────────────
function StepTarget({ draft, setDraft, onNext }: {
  draft: GoalDraft;
  setDraft: React.Dispatch<React.SetStateAction<GoalDraft>>;
  onNext: () => void;
}) {
  return (
    <div className="text-center">
      <h2 className="text-xl font-bold text-white mb-8">How much do you want to save?</h2>

      {/* Big dollar input */}
      <div className="flex items-center justify-center gap-2 mb-3">
        <span className="text-3xl font-bold text-[#4e617d]">$</span>
        <input
          autoFocus
          type="text"
          inputMode="decimal"
          placeholder="0"
          value={draft.targetAmount}
          onChange={(e) => setDraft((d) => ({ ...d, targetAmount: e.target.value }))}
          className="text-4xl font-bold text-white bg-transparent border-none outline-none text-center w-48 placeholder-[#2d3b4f]"
        />
      </div>

      {draft.template && (
        <p className="text-sm text-[#4e617d] mb-10">
          for{' '}
          <span className="text-white font-medium">
            {draft.template.emoji} {draft.template.name}
          </span>
        </p>
      )}

      <button
        onClick={onNext}
        className="w-full py-3.5 bg-[#4e96f1] hover:bg-[#3a80e0] text-white font-semibold rounded-xl transition-colors"
      >
        Continue
      </button>
    </div>
  );
}

// ─── Step 3: Have you started saving? ─────────────────────────────────────────
function StepStarted({ onSelect }: { onSelect: (v: boolean) => void }) {
  return (
    <div className="text-center">
      <h2 className="text-xl font-bold text-white mb-2">Have you started saving?</h2>
      <p className="text-sm text-[#4e617d] mb-8">
        Tap an option to continue.
      </p>

      <div className="space-y-3">
        <button
          onClick={() => onSelect(false)}
          className="w-full flex flex-col items-center py-5 px-4 bg-[#0f1724] border border-[#1e293b] rounded-xl hover:border-[#4e96f1]/50 hover:bg-[#0f1e35] transition-all"
        >
          <span className="text-2xl mb-2">🌱</span>
          <p className="text-sm font-semibold text-white">I'm starting from scratch</p>
          <p className="text-xs text-[#4e617d] mt-0.5">Connect your account balances later</p>
        </button>

        <button
          onClick={() => onSelect(true)}
          className="w-full flex flex-col items-center py-5 px-4 bg-[#0f1724] border border-[#1e293b] rounded-xl hover:border-[#4e96f1]/50 hover:bg-[#0f1e35] transition-all"
        >
          <span className="text-2xl mb-2">💰</span>
          <p className="text-sm font-semibold text-white">I have some savings already</p>
          <p className="text-xs text-[#4e617d] mt-0.5">Connect your account balances now</p>
        </button>
      </div>
    </div>
  );
}

// ─── Step 4: Set account amounts ─────────────────────────────────────────────
function StepAccounts({ accounts, draft, setDraft, onFinish }: {
  accounts: AccountRecord[];
  draft: GoalDraft;
  setDraft: React.Dispatch<React.SetStateAction<GoalDraft>>;
  onFinish: () => void;
}) {
  const { fmt, currencyCode } = useCurrency();
  const total = accounts.reduce((sum, acc) => {
    const raw = draft.accountAmounts[acc.id] ?? '';
    return sum + (parseFloat(raw.replace(/[^0-9.]/g, '')) || 0);
  }, 0);

  // Use material icon name based on account type
  function getEmoji(acc: AccountRecord) {
    if (acc.icon === 'savings') return '💰';
    if (acc.icon === 'credit_card') return '💳';
    if (acc.icon === 'trending_up') return '📈';
    return '🏦';
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-white text-center mb-1">How are you saving today?</h2>
      <p className="text-sm text-[#4e617d] text-center mb-6">Tap or slide to set a contribution.</p>

      <div className="space-y-3 mb-6">
        {accounts.length === 0 ? (
          <p className="text-sm text-[#4e617d] text-center py-4">No accounts found. You can skip this step.</p>
        ) : accounts.map((acc) => (
          <div key={acc.id} className="bg-[#0f1724] border border-[#1e293b] rounded-xl p-4">
            {/* Account header */}
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-full bg-[#1e293b] flex items-center justify-center text-lg">
                {getEmoji(acc)}
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{acc.name}</p>
                <p className="text-xs text-[#4e617d]">{fmt(acc.balance)} available</p>
              </div>
            </div>

            {/* Amount input */}
            <div className="flex items-center gap-1 mb-2">
              <span className="text-sm font-bold text-[#4e617d]">{currencyCode}</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={draft.accountAmounts[acc.id] ?? ''}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    accountAmounts: { ...d.accountAmounts, [acc.id]: e.target.value },
                  }))
                }
                className="text-sm font-bold text-white bg-transparent border-none outline-none placeholder-[#2d3b4f] w-full"
              />
            </div>

            {/* Divider */}
            <div className="border-t border-[#1e293b] pt-2 flex items-center justify-between">
              <span className="text-xs text-[#4e617d]">Always use the entire balance</span>
              <Toggle
                value={draft.accountUseAll[acc.id] ?? false}
                onChange={(v) =>
                  setDraft((d) => ({
                    ...d,
                    accountUseAll: { ...d.accountUseAll, [acc.id]: v },
                  }))
                }
              />
            </div>
          </div>
        ))}
      </div>

      {/* Total */}
      <p className="text-center text-sm font-semibold text-white mb-4">
        ${total.toFixed(2)} <span className="text-[#4e617d] font-normal">saved to date</span>
      </p>

      <button
        onClick={onFinish}
        className="w-full py-3.5 bg-[#4e96f1] hover:bg-[#3a80e0] text-white font-semibold rounded-xl transition-colors"
      >
        Continue
      </button>
    </div>
  );
}

// ─── Toggle switch ────────────────────────────────────────────────────────────
function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`relative w-10 h-5 rounded-full transition-colors duration-200 flex-shrink-0
        ${value ? 'bg-[#4e96f1]' : 'bg-[#1e293b]'}`}
    >
      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-200
        ${value ? 'left-5' : 'left-0.5'}`} />
    </button>
  );
}
