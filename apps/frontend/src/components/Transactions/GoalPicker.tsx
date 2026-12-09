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
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { goals } = useGoals();

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const offset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      setKeyboardOffset(offset);
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    update();
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    if (isMobile) return;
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
  }, [isMobile, onClose]);

  if (!isMobile && !anchorRect) return null;

  const filtered = goals.filter(g => 
    g.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isMobile) {
    const sheetMaxHeight = Math.max(220, Math.round((window.visualViewport?.height ?? window.innerHeight) * 0.62));
    return createPortal(
      <div className="fixed inset-0 z-[10000] md:hidden" onClick={onClose}>
        <div className="absolute inset-0 bg-black/55" />
        <div
          ref={ref}
          className="absolute left-0 right-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)] flex flex-col transition-[bottom] duration-100"
          style={{ bottom: keyboardOffset, maxHeight: sheetMaxHeight }}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-9 h-1 rounded-full bg-white/20" />
          </div>
          <div className="flex items-center justify-between h-12 px-4 border-b border-white/5">
            <span className="text-[13px] font-bold text-white">Select goal</span>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full border border-white/10 bg-white/[0.03] text-white/60 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[16px] leading-none">close</span>
            </button>
          </div>
          <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5 shrink-0">
            <span className="material-symbols-outlined text-[18px] text-[#486e9e]">search</span>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search goals..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
            />
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar p-1.5 pb-[max(env(safe-area-inset-bottom),12px)]">
            <button
              type="button"
              onClick={() => { onSelect(undefined); onClose(); }}
              className="flex items-center gap-3 px-2.5 h-11 w-full rounded-lg hover:bg-white/5 transition-all text-left"
            >
              <span className="text-[16px] shrink-0 opacity-50">🚫</span>
              <span className="text-[13px] font-medium text-white/50">No Goal</span>
            </button>
            {filtered.map((goal) => (
              <button
                key={goal.id}
                type="button"
                onClick={() => { onSelect(goal.id); onClose(); }}
                className={`flex items-center gap-3 px-2.5 h-11 w-full rounded-lg hover:bg-white/5 transition-all text-left ${selectedGoalId === goal.id ? 'bg-[#5b96f1]/10' : ''}`}
              >
                <span className="text-[16px] shrink-0">{goal.emoji ?? '🎯'}</span>
                <span className={`text-[13px] font-medium truncate ${selectedGoalId === goal.id ? 'text-[#5b96f1]' : 'text-white/70'}`}>
                  {goal.name}
                </span>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="px-3 py-4 text-center text-[12px] text-[#486e9e]">No goals found</div>
            )}
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  if (!anchorRect) return null;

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
      className="bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200"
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
             <span className="text-[16px] shrink-0 transition-all">{g.emoji ?? '🎯'}</span>
             <span className={`text-[13px] font-medium truncate ${selectedGoalId === g.id ? 'text-[#5b96f1]' : 'text-white/70 group-hover/item:text-white'}`}>
                {g.name}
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
