import { useState, useEffect } from 'react';
import { pinId } from '../lib/listDates';
import PanelDivider from '../components/PanelDivider';
import RecurringFeed from '../components/Recurring/RecurringFeed';
import RecurringDetail from '../components/Recurring/RecurringDetail';
import NewRecurringEventPopup from '../components/Recurring/NewRecurringEventPopup';
import { useRecurringEvents } from '../contexts/RecurringEventsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useRules } from '../contexts/RulesContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import RecurringSheet from '../components/Recurring/RecurringSheet';
import { confirmDialog } from '../components/Shared/confirmDialog';
import type { RecurringEvent } from '../contexts/RecurringEventsContext';

const FREQ_LABEL: Record<string, string> = {
  weekly: 'Weekly',
  'bi-weekly': 'Bi-Weekly',
  monthly: 'Monthly',
  annually: 'Annually',
  custom: 'Custom',
};

export default function Recurring() {
  const { events, addEvent, updateEvent, removeEvent, markOccurred, linkPayment, unmarkOccurrence } = useRecurringEvents();
  const [saveError, setSaveError] = useState<string | null>(null);
  const { currentEnvironment } = useEnvironment();
  const { updateRule } = useRules();
  const { setOnEditRecurring, setOnRemoveRecurring, setOnAddRecurring, setRecurringHeaderTitle } = useHeaderSetters();
  
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [freshEventIds, setFreshEventIds] = useState<string[]>([]);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [newEventAnchor, setNewEventAnchor] = useState<DOMRect | null | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<RecurringEvent | null>(null);
  
  const isMobile = useMediaQuery('(max-width: 767px)');
  const currencyCode = currentEnvironment?.baseCurrency ?? 'PLN';

  const selectedEvent: RecurringEvent | null = events.find(e => e.id === selectedId) ?? null;

  // Sync isPanelOpen when selection changes on mobile
  useEffect(() => {
    if (isMobile && selectedId) {
      setIsPanelOpen(true);
    }
  }, [selectedId, isMobile]);

  const handleNewEvent = (rect: DOMRect | null) => {
    setNewEventAnchor(rect);
  };

  // Errors show in the form, which stays open.
  const handleSaveNewEvent = async (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    const created = await addEvent(event);
    setFreshEventIds((prev) => pinId(prev, created.id));
  };

  // On phones an edit happens in the recurring's own sheet, like a goal's.
  const [editInSheet, setEditInSheet] = useState(false);
  const handleEditEvent = (event: RecurringEvent) => {
    if (isMobile) {
      setSelectedId(event.id);
      setIsPanelOpen(true);
      setEditInSheet(true);
      return;
    }
    setEditingEvent(event);
  };

  const saveEdit = async (id: string, updates: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    const before = events.find((e) => e.id === id);
    await updateEvent(id, updates);
    if (before?.ruleId) {
      updateRule(before.ruleId, {
        frequency: updates.frequency,
        autoReviewType: updates.autoReviewType ?? 'never',
        exactAmount: updates.amountMode === 'exact' ? updates.amount : undefined,
        amountRange: updates.amountMode === 'range' ? { min: updates.amount * 0.9, max: updates.amount * 1.1 } : undefined,
      });
    }
  };

  const handleSaveEditEvent = async (updates: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    if (editingEvent) await saveEdit(editingEvent.id, updates);
  };

  const handleRemove = async (id: string) => {
    const name = events.find((e) => e.id === id)?.name ?? 'this recurring';
    if (!(await confirmDialog({ title: `Delete "${name}"?`, message: 'Its payments stay as transactions; only their link to this recurring goes.' }))) return;
    removeEvent(id).catch(() => setSaveError('Could not delete the recurring event. Please try again.'));
    if (selectedId === id) {
      setSelectedId(null);
      setIsPanelOpen(false);
    }
  };

  // Register add recurring button in header
  useEffect(() => {
    setOnAddRecurring(() => handleNewEvent(null));
    return () => setOnAddRecurring(undefined);
  }, [setOnAddRecurring]);

  // Register header more-menu actions for selected event
  useEffect(() => {
    if (selectedEvent) {
      setOnEditRecurring(() => handleEditEvent(selectedEvent));
      setOnRemoveRecurring(() => handleRemove(selectedEvent.id));
    } else {
      setOnEditRecurring(undefined);
      setOnRemoveRecurring(undefined);
    }
    return () => {
      setOnEditRecurring(undefined);
      setOnRemoveRecurring(undefined);
    };
  }, [selectedEvent, setOnEditRecurring, setOnRemoveRecurring]);

  useEffect(() => {
    if (selectedEvent) {
      const freq = FREQ_LABEL[selectedEvent.frequency] ?? selectedEvent.frequency;
      setRecurringHeaderTitle(`${freq} recurring`);
    } else {
      setRecurringHeaderTitle(undefined);
    }
    return () => setRecurringHeaderTitle(undefined);
  }, [selectedEvent, setRecurringHeaderTitle]);

  return (
    <div className="flex flex-1 overflow-hidden font-public-sans bg-[#010810] text-white relative">
      
      {saveError && (
        <div role="alert" className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/30 text-[13px] text-[#fca5a5] flex items-center gap-3">
          {saveError}
          <button onClick={() => setSaveError(null)} aria-label="Dismiss" className="material-symbols-outlined text-[16px]">close</button>
        </div>
      )}

      {/* ── LEFT PANEL: Feed ── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#010810] md:w-1/2">
        <RecurringFeed
          events={events}
          freshIds={freshEventIds}
          currencyCode={currencyCode}
          selectedId={selectedId}
          onSelect={(id) => {
            setSelectedId(id);
            setIsPanelOpen(true);
          }}
          onEdit={handleEditEvent}
          onRemove={handleRemove}
        />
      </div>

      {/* ── DIVIDER ── */}
      <PanelDivider className="hidden md:block" />

      {/* ── RIGHT PANEL: Recurring Detail (Desktop) ── */}
      {!isMobile && (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30 md:w-1/2 border-l border-white/5">
          <RecurringDetail
            event={selectedEvent}
            currencyCode={currencyCode}
            onMarkOccurred={markOccurred}
            onLinkPayment={linkPayment}
            onUnmarkOccurrence={unmarkOccurrence}
            onRemove={handleRemove}
            onClose={() => setSelectedId(null)}
          />
        </div>
      )}

      {/* ── MOBILE: the same stacked sheet as Goals, Accounts and Categories ── */}
      {isMobile && isPanelOpen && selectedEvent && (
        <RecurringSheet
          key={`${selectedEvent.id}:${editInSheet}`}
          event={selectedEvent}
          currencyCode={currencyCode}
          onSave={saveEdit}
          startEditing={editInSheet}
          onRemove={removeEvent}
          onMarkOccurred={markOccurred}
          onLinkPayment={linkPayment}
          onUnmarkOccurrence={unmarkOccurrence}
          onClose={() => { setSelectedId(null); setIsPanelOpen(false); setEditInSheet(false); }}
        />
      )}

      {/* New Event Popup */}
      {newEventAnchor !== undefined && (
        <NewRecurringEventPopup
          anchorRect={newEventAnchor}
          currencyCode={currencyCode}
          onSave={handleSaveNewEvent}
          onClose={() => setNewEventAnchor(undefined)}
        />
      )}

      {/* Edit Event Popup */}
      {editingEvent && (
        <NewRecurringEventPopup
          currencyCode={currencyCode}
          initialEvent={editingEvent}
          onSave={handleSaveEditEvent}
          onClose={() => setEditingEvent(null)}
        />
      )}
    </div>
  );
}
