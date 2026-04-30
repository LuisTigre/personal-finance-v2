import { useState, useEffect } from 'react';
import PanelDivider from '../components/PanelDivider';
import RecurringFeed from '../components/Recurring/RecurringFeed';
import RecurringDetail from '../components/Recurring/RecurringDetail';
import NewRecurringEventPopup from '../components/Recurring/NewRecurringEventPopup';
import { useRecurringEvents } from '../contexts/RecurringEventsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useRules } from '../contexts/RulesContext';
import type { RecurringEvent } from '../contexts/RecurringEventsContext';

const FREQ_LABEL: Record<string, string> = {
  weekly: 'Weekly',
  'bi-weekly': 'Bi-Weekly',
  monthly: 'Monthly',
  annually: 'Annually',
  custom: 'Custom',
};

export default function Recurring() {
  const { events, addEvent, updateEvent, removeEvent, markOccurred, unmarkOccurrence } = useRecurringEvents();
  const { currentEnvironment } = useEnvironment();
  const { updateRule } = useRules();
  const { setOnEditRecurring, setOnRemoveRecurring, setOnAddRecurring, setRecurringHeaderTitle } = useHeaderSetters();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newEventAnchor, setNewEventAnchor] = useState<DOMRect | null | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<RecurringEvent | null>(null);
  const currencyCode = currentEnvironment?.baseCurrency ?? 'PLN';

  const selectedEvent: RecurringEvent | null = events.find(e => e.id === selectedId) ?? null;

  const handleNewEvent = (rect: DOMRect | null) => {
    setNewEventAnchor(rect);
  };

  const handleSaveNewEvent = (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    addEvent(event);
    setNewEventAnchor(undefined);
  };

  const handleEditEvent = (event: RecurringEvent) => {
    setEditingEvent(event);
  };

  const handleSaveEditEvent = (updates: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    if (editingEvent) {
      updateEvent(editingEvent.id, updates);
      // Sync rule if this event is linked to one
      if (editingEvent.ruleId && updates.amountMode !== undefined) {
        updateRule(editingEvent.ruleId, {
          frequency: updates.frequency,
          autoReviewType: updates.autoReviewType ?? 'never',
          exactAmount: updates.amountMode === 'exact' ? updates.amount : undefined,
          amountRange: updates.amountMode === 'range' ? { min: updates.amount * 0.9, max: updates.amount * 1.1 } : undefined,
        });
      }
    }
    setEditingEvent(null);
  };

  const handleRemove = (id: string) => {
    removeEvent(id);
    if (selectedId === id) setSelectedId(null);
  };

  // Register add recurring button in header
  useEffect(() => {
    setOnAddRecurring(() => handleNewEvent(null));
    return () => setOnAddRecurring(undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEvent?.id]);

  useEffect(() => {
    if (selectedEvent) {
      const freq = FREQ_LABEL[selectedEvent.frequency] ?? selectedEvent.frequency;
      setRecurringHeaderTitle(`${freq} recurring`);
    } else {
      setRecurringHeaderTitle(undefined);
    }

    return () => setRecurringHeaderTitle(undefined);
  }, [selectedEvent?.id, selectedEvent?.frequency, setRecurringHeaderTitle]);

  return (
    <div className="flex-1 flex overflow-hidden font-manrope bg-[#010810] text-white relative">
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden border-r border-white/[0.05]">
        <RecurringFeed
          events={events}
          currencyCode={currencyCode}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onNewEvent={handleNewEvent}
          onEdit={handleEditEvent}
          onRemove={handleRemove}
        />
      </div>

      <PanelDivider />

      {/* ── RIGHT PANEL: Detail (flex-1) ── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30">
        <RecurringDetail
          event={selectedEvent}
          currencyCode={currencyCode}
          onMarkOccurred={markOccurred}
          onUnmarkOccurrence={unmarkOccurrence}
          onRemove={handleRemove}
        />
      </div>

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
