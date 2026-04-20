import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useGoals } from '../../contexts/GoalsContext';

interface GoalPickerProps {
  selectedGoalId?: string;
  onSelect: (goalId: string | undefined) => void;
  onClose: () => void;
  anchorRect?: DOMRect | null;
}

export function GoalPicker({ selectedGoalId, onSelect, onClose, anchorRect }: GoalPickerProps) {
  const { goals } = useGoals();
  const [searchTerm, setSearchTerm] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) { 
      if (ref.current && !ref.current.contains(e.target as Node)) onClose(); 
    }
    window.addEventListener('mousedown', handle);
    return () => window.removeEventListener('mousedown', handle);
  }, [onClose]);

  if (!anchorRect) return null;

  const filtered = goals.filter(g => 
    g.template.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const showAbove = anchorRect.bottom + 300 > window.innerHeight;
  const top = showAbove ? anchorRect.top - 8 : anchorRect.bottom + 8;

  return createPortal(
    <div 
      ref={ref} 
      style={{
        position: 'fixed',
        top: top,
        left: anchorRect.left,
        width: 240,
        transform: showAbove ? 'translateY(-100%)' : 'none',
        zIndex: 10000
      }}
      className="bg-[#0a1425] border border-white/10 rounded-2xl shadow-[0_32px_96px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* Search Header */}
      <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5 bg-white/[0.01]">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e]">flag</span>
        <input
          autoFocus
          type="text"
          placeholder="Find a goal..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
        />
      </div>

      {/* Goal List */}
      <div className="flex flex-col gap-0.5 max-h-64 overflow-y-auto no-scrollbar p-1.5">
        {/* Unlink option */}
        {selectedGoalId && (
          <button 
            onClick={() => { onSelect(undefined); onClose(); }}
            className="flex items-center gap-3 px-2.5 h-9 rounded-xl hover:bg-white/5 transition-all text-left group/item"
          >
            <div className="w-2 h-2 rounded-full bg-[#486e9e]/30 shrink-0" />
            <span className="text-[13px] font-bold text-[#486e9e] group-hover:text-white transition-colors uppercase tracking-wider">
              No goal
            </span>
          </button>
        )}

        {filtered.map(g => {
          const isSelected = g.id === selectedGoalId;
          return (
            <button 
              key={g.id} 
              onClick={() => { onSelect(g.id); onClose(); }} 
              className={`flex items-center justify-between px-2.5 h-10 rounded-xl hover:bg-white/5 transition-all text-left group/item ${isSelected ? 'bg-white/[0.03]' : ''}`}
            >
               <div className="flex items-center gap-3 min-w-0">
                  <span className="text-[18px] flex-shrink-0">{g.template.emoji}</span>
                  <span className={`text-[13px] font-bold truncate tracking-tight ${isSelected ? 'text-white' : 'text-white/60 group-hover/item:text-white'}`}>
                    {g.template.name}
                  </span>
               </div>
               {isSelected && (
                 <span className="material-symbols-outlined text-[16px] text-[#5b96f1] font-bold">check</span>
               )}
            </button>
          );
        })}

        {filtered.length === 0 && (
          <div className="px-3 py-6 text-center text-[11px] font-bold text-[#486e9e] opacity-40 uppercase tracking-widest leading-loose">
            No matching goals<br/>Create one in the Goals tab
          </div>
        )}
      </div>

      <div className="px-4 py-2 border-t border-white/5 bg-white/[0.01]">
        <p className="text-[9px] font-extrabold text-[#486e9e] uppercase tracking-[2px] text-center opacity-70">Linking tracks progress</p>
      </div>
    </div>,
    document.body
  );
}
