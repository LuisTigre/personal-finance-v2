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
import MobileBottomSheet from '../components/Shared/MobileBottomSheet';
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

  const handleSaveNewEvent = (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    const created = addEvent(event);
    setFreshEventIds((prev) => pinId(prev, created.id));
    setNewEventAnchor(undefined);
  };

  const handleEditEvent = (event: RecurringEvent) => {
    setEditingEvent(event);
  };

  const handleSaveEditEvent = (updates: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    if (editingEvent) {
      updateEvent(editingEvent.id, updates);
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
          onNewEvent={handleNewEvent}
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
            onUnmarkOccurrence={unmarkOccurrence}
            onRemove={handleRemove}
            onClose={() => setSelectedId(null)}
          />
        </div>
      )}

      {/* ── MOBILE BOTTOM SHEET: Recurring Detail ── */}
      {isMobile && (
        <MobileBottomSheet
          isOpen={isPanelOpen && !!selectedEvent}
          onClose={() => { setSelectedId(null); setIsPanelOpen(false); }}
          title="Event Details"
        >
          <RecurringDetail
            event={selectedEvent}
            currencyCode={currencyCode}
            onMarkOccurred={markOccurred}
            onUnmarkOccurrence={unmarkOccurrence}
            onRemove={handleRemove}
          />
        </MobileBottomSheet>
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
