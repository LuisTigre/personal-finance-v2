import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useGoals } from '../../contexts/GoalsContext';

interface GoalPickerProps {
  onSelect: (goalId: string | undefined) => void;
  onClose: () => void;
  anchorRect?: DOMRect | null;
  selectedGoalId?: string;
}

export function GoalPicker({ onSelect, onClose, anchorRect, selectedGoalId }: GoalPickerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { goals } = useGoals();

  useEffect(() => {
    function handle(e: MouseEvent) { 
      if (ref.current && !ref.current.contains(e.target as Node)) onClose(); 
    }
    function handleScroll() { onClose(); }

    setTimeout(() => {
      document.addEventListener('mousedown', handle);
      window.addEventListener('scroll', handleScroll, true);
      inputRef.current?.focus();
    }, 10);
    
    return () => {
      document.removeEventListener('mousedown', handle);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose]);

  if (!anchorRect) return null;

  const filtered = goals.filter(g => 
    g.template.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const showAbove = anchorRect.bottom + 400 > window.innerHeight;
  const top = showAbove 
    ? anchorRect.top - 8 
    : anchorRect.bottom + 8;

  return createPortal(
    <div 
      ref={ref} 
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: top,
        left: anchorRect.right - 256,
        width: 256,
        transform: showAbove ? 'translateY(-100%)' : 'none',
        zIndex: 9999
      }}
      className="bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* ── Search Header ── */}
      <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e]">search</span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Search goals..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
        />
      </div>

      {/* ── Goal List ── */}
      <div className="flex flex-col gap-0.5 max-h-72 overflow-y-auto no-scrollbar p-1.5">
        <button 
          onClick={() => { onSelect(undefined); onClose(); }} 
          className="flex items-center gap-3 px-2.5 h-9 rounded-lg hover:bg-white/5 transition-all text-left group/item"
        >
           <span className="text-[16px] shrink-0 opacity-50">🚫</span>
           <span className="text-[13px] font-medium text-white/50 group-hover/item:text-white">
              No Goal
           </span>
        </button>

        {filtered.map(g => (
          <button 
            key={g.id} 
            onClick={() => { onSelect(g.id); onClose(); }} 
            className={`flex items-center gap-3 px-2.5 h-9 rounded-lg hover:bg-white/5 transition-all text-left group/item ${selectedGoalId === g.id ? 'bg-[#5b96f1]/10' : ''}`}
          >
             <span className="text-[16px] shrink-0 transition-all">{g.template.emoji}</span>
             <span className={`text-[13px] font-medium truncate ${selectedGoalId === g.id ? 'text-[#5b96f1]' : 'text-white/70 group-hover/item:text-white'}`}>
                {g.template.name}
             </span>
          </button>
        ))}
        {filtered.length === 0 && searchTerm && (
          <div className="px-3 py-4 text-center text-[12px] text-[#486e9e]">
            No goals found
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
