/**
 * Add or edit a recurring bill or income. On phones it is the same stacked
 * sheet as the rest of the app; on desktop a popup next to the button that
 * opened it. Both use the shared RecurringForm.
 */
import { useState } from 'react';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import StackSheet from '../Shared/StackSheet';
import RoundAction from '../Shared/RoundAction';
import RecurringForm from './RecurringForm';
import { draftFrom, eventFrom } from './recurringDraft';

interface NewRecurringEventPopupProps {
  anchorRect?: DOMRect | null;
  currencyCode: string;
  initialEvent?: RecurringEvent; // when provided, the form edits it
  onSave: (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => void | Promise<void>;
  onClose: () => void;
}

export default function NewRecurringEventPopup({ anchorRect, currencyCode, initialEvent, onSave, onClose }: NewRecurringEventPopupProps) {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const [draft, setDraft] = useState(() => draftFrom(initialEvent));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const title = initialEvent ? 'Edit recurring' : 'New recurring';

  async function save() {
    const result = eventFrom(draft, initialEvent);
    if ('error' in result) { setError(result.error); return; }
    setBusy(true);
    setError(null);
    try {
      await onSave(result.event);
      onClose();
    } catch {
      setError('Could not save. Please try again.');
      setBusy(false);
    }
  }

  const body = (
    <>
      <RecurringForm draft={draft} onChange={(d) => { setDraft(d); setError(null); }} currencyCode={currencyCode} />
      {error && <p className="px-4 -mt-1 pb-2 text-[12px] text-red-400">{error}</p>}
    </>
  );

  const saveButton = (
    <button
      type="button"
      onClick={() => { void save(); }}
      disabled={busy}
      className="flex-1 h-11 rounded-xl bg-[#5b96f1] text-white text-[14px] font-bold hover:bg-[#4a85e0] disabled:opacity-50 transition-colors"
    >
      {busy ? 'Saving…' : initialEvent ? 'Save' : 'Create'}
    </button>
  );

  if (isMobile) {
    return (
      <StackSheet level={0} leading={draft.icon} title={title} subtitle={draft.name.trim() || undefined} onClose={onClose}>
        {body}
        <div className="px-4 pt-1 flex">{saveButton}</div>
      </StackSheet>
    );
  }

  const top = Math.min((anchorRect?.bottom ?? 80) + 8, window.innerHeight - 120);
  const left = Math.max(12, Math.min(anchorRect?.left ?? window.innerWidth - 432, window.innerWidth - 432));

  return (
    <>
      <div className="fixed inset-0 z-[220]" onMouseDown={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ top, left }}
        className="fixed z-[230] w-[420px] max-h-[85vh] flex flex-col rounded-2xl border border-dark-neutral-border bg-dark-neutral-surface shadow-[0_32px_80px_rgba(0,0,0,0.7)] font-manrope text-white animate-in fade-in zoom-in-95"
      >
        <div className="flex items-center gap-3 px-4 pt-4 pb-3 shrink-0">
          <div className="text-[26px] leading-none shrink-0">{draft.icon}</div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-bold leading-tight truncate">{title}</h2>
            {draft.name.trim() && <p className="text-[11px] text-[#7d8590] mt-0.5 truncate">{draft.name.trim()}</p>}
          </div>
          <RoundAction label="Close" onClick={onClose}>
            <span className="material-symbols-outlined text-[16px] leading-none">close</span>
          </RoundAction>
        </div>
        <div className="h-px bg-white/[0.06] mx-4 shrink-0" />
        <div className="flex-1 min-h-0 overflow-y-auto">{body}</div>
        <div className="flex gap-2 px-4 py-3 border-t border-white/[0.06] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-5 rounded-xl text-[14px] font-semibold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            Cancel
          </button>
          {saveButton}
        </div>
      </div>
    </>
  );
}
