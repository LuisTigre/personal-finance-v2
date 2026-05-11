import { useState, useEffect } from 'react';
import PanelDivider from '../components/PanelDivider';
import RecurringFeed from '../components/Recurring/RecurringFeed';
import RecurringDetail from '../components/Recurring/RecurringDetail';
import NewRecurringEventPopup from '../components/Recurring/NewRecurringEventPopup';
import { useRecurringEvents } from '../contexts/RecurringEventsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useRules } from '../contexts/RulesContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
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
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [newEventAnchor, setNewEventAnchor] = useState<DOMRect | null | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<RecurringEvent | null>(null);
  
  const isMobile = useMediaQuery('(max-width: 1023px)');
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
    addEvent(event);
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
    <div className="flex-1 flex overflow-hidden font-manrope bg-[#010810] text-white relative">
      {/* ── LEFT PANEL: Feed ── */}
      <div className={`${isMobile ? 'w-full' : 'w-1/2'} flex flex-col overflow-hidden border-r border-white/[0.05]`}>
        <RecurringFeed
          events={events}
          currencyCode={currencyCode}
          selectedId={selectedId}
          onSelect={(id) => {
            setSelectedId(id);
            if (isMobile) setIsPanelOpen(true);
          }}
          onNewEvent={handleNewEvent}
          onEdit={handleEditEvent}
          onRemove={handleRemove}
        />
      </div>

      {!isMobile && <PanelDivider />}

      {/* ── RIGHT PANEL: Detail (Desktop: Side, Mobile: Bottom Sheet) ── */}
      {(!isMobile || isPanelOpen) && (
        <div 
          className={`
            ${isMobile 
              ? 'fixed inset-0 z-50 flex flex-col transition-transform duration-300 transform' 
              : 'flex-1 flex flex-col overflow-hidden bg-[#020914]/30'
            }
            ${isMobile && !isPanelOpen ? 'translate-y-full' : 'translate-y-0'}
          `}
        >
          {isMobile && (
            <div 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsPanelOpen(false)}
            />
          )}
          
          <div className={`
            relative flex-1 flex flex-col overflow-hidden bg-[#010810]
            ${isMobile ? 'mt-16 rounded-t-[2.5rem] shadow-2xl' : ''}
          `}>
            {/* Mobile Handle */}
            {isMobile && (
              <div className="flex justify-center pt-4 pb-2 shrink-0">
                <div className="w-12 h-1.5 rounded-full bg-white/10" />
              </div>
            )}

            <RecurringDetail
              event={selectedEvent}
              currencyCode={currencyCode}
              onMarkOccurred={markOccurred}
              onUnmarkOccurrence={unmarkOccurrence}
              onRemove={handleRemove}
              onClose={isMobile ? () => setIsPanelOpen(false) : undefined}
            />
          </div>
        </div>
      )}

      {/* ── MOBILE DOCK TOGGLE ── */}
      {isMobile && selectedId && !isPanelOpen && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 animate-in fade-in slide-in-from-bottom-4">
          <button
            onClick={() => setIsPanelOpen(true)}
            className="flex items-center gap-2 px-6 py-3 rounded-full bg-[#5b96f1] text-white shadow-lg shadow-[#5b96f1]/20 hover:scale-105 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">expand_less</span>
            <span className="text-[14px] font-bold">Show Details</span>
          </button>
        </div>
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
