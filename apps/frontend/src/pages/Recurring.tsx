import { useState } from 'react';
import PanelDivider from '../components/PanelDivider';
import RecurringFeed from '../components/Recurring/RecurringFeed';
import RecurringDetail from '../components/Recurring/RecurringDetail';
import NewRecurringEventPopup from '../components/Recurring/NewRecurringEventPopup';
import { useRecurringEvents } from '../contexts/RecurringEventsContext';
import type { RecurringEvent } from '../contexts/RecurringEventsContext';

export default function Recurring() {
  const { events, addEvent, removeEvent, markOccurred } = useRecurringEvents();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newEventAnchor, setNewEventAnchor] = useState<DOMRect | null | undefined>(undefined);

  const selectedEvent: RecurringEvent | null = events.find(e => e.id === selectedId) ?? null;

  const handleNewEvent = (rect: DOMRect | null) => {
    setNewEventAnchor(rect);
  };

  const handleSaveNewEvent = (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    addEvent(event);
    setNewEventAnchor(undefined);
  };

  const handleRemove = (id: string) => {
    removeEvent(id);
    if (selectedId === id) setSelectedId(null);
  };

  return (
    <div className="flex-1 flex overflow-hidden font-manrope bg-[#010810] text-white relative">
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden border-r border-white/[0.05]">
        <RecurringFeed
          events={events}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onNewEvent={handleNewEvent}
        />
      </div>

      <PanelDivider />

      {/* ── RIGHT PANEL: Detail (flex-1) ── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30">
        <RecurringDetail
          event={selectedEvent}
          onMarkOccurred={markOccurred}
          onRemove={handleRemove}
        />
      </div>

      {/* New Event Popup */}
      {newEventAnchor !== undefined && (
        <NewRecurringEventPopup
          anchorRect={newEventAnchor}
          onSave={handleSaveNewEvent}
          onClose={() => setNewEventAnchor(undefined)}
        />
      )}
    </div>
  );
}
