import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTags } from '../../contexts/TagsContext';
import AdvancedColorPicker from './AdvancedColorPicker';

interface TagPickerProps {
  selectedTagIds: string[];
  partialTagIds?: string[];
  onToggle: (tagId: string) => void;
  onClearAll?: () => void;
  onClose: () => void;
  anchorRect?: DOMRect | null;
}

const TAG_COLORS = [
  { chip: 'bg-[#007aff]/10 text-[#007aff] border-[#007aff]/20', dot: 'bg-[#007aff]', hex: '#007aff' }, // Blue
  { chip: 'bg-[#ff3b30]/10 text-[#ff3b30] border-[#ff3b30]/20', dot: 'bg-[#ff3b30]', hex: '#ff3b30' }, // Red
  { chip: 'bg-[#34c759]/10 text-[#34c759] border-[#34c759]/20', dot: 'bg-[#34c759]', hex: '#34c759' }, // Green
  { chip: 'bg-[#ff9500]/10 text-[#ff9500] border-[#ff9500]/20', dot: 'bg-[#ff9500]', hex: '#ff9500' }, // Orange
  { chip: 'bg-[#5856d6]/10 text-[#5856d6] border-[#5856d6]/20', dot: 'bg-[#5856d6]', hex: '#5856d6' }, // Purple
  { chip: 'bg-[#af52de]/10 text-[#af52de] border-[#af52de]/20', dot: 'bg-[#af52de]', hex: '#af52de' }, // Indigo/Violet
  { chip: 'bg-[#ff2d55]/10 text-[#ff2d55] border-[#ff2d55]/20', dot: 'bg-[#ff2d55]', hex: '#ff2d55' }, // Pink
  { chip: 'bg-[#5ac8fa]/10 text-[#5ac8fa] border-[#5ac8fa]/20', dot: 'bg-[#5ac8fa]', hex: '#5ac8fa' }, // Cyan
];

export function TagPicker({ 
  selectedTagIds, 
  partialTagIds = [], 
  onToggle, 
  onClearAll,
  onClose, 
  anchorRect 
}: TagPickerProps) {
  const { tags, addTag } = useTags();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [isAdvanced, setIsAdvanced] = useState(false);
  const [customHex, setCustomHex] = useState('#007aff');
  
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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

  const filtered = tags.filter(t => 
    t.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const exactMatch = tags.find(t => t.label.toLowerCase() === searchTerm.toLowerCase());

  const handleCreateNew = () => {
    if (searchTerm && !exactMatch) {
      if (isAdvanced) {
        const newTag = addTag(searchTerm, '', '', customHex);
        onToggle(newTag.id);
      } else {
        const colorSet = TAG_COLORS[selectedColorIndex];
        const newTag = addTag(searchTerm, colorSet.chip, colorSet.dot, colorSet.hex);
        onToggle(newTag.id);
      }
      setSearchTerm('');
      setIsAdvanced(false);
    }
  };

  const showAbove = anchorRect.bottom + (isAdvanced ? 520 : 400) > window.innerHeight;
  const top = showAbove ? anchorRect.top - 8 : anchorRect.bottom + 8;

  // Responsive width: shrink on small viewports and clamp horizontally
  const margin = 8;
  const width = Math.min(256, window.innerWidth - margin * 2);
  const desiredLeft = anchorRect.right - width;
  const left = Math.max(margin, Math.min(desiredLeft, window.innerWidth - width - margin));

  const showClearAll = !!onClearAll && (selectedTagIds.length > 0 || partialTagIds.length > 0);

  return createPortal(
    <div 
      ref={ref} 
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: top,
        left: left,
        width: width,
        transform: showAbove ? 'translateY(-100%)' : 'none',
        zIndex: 10000
      }}
      className="bg-[#0a1425] border border-white/10 rounded-2xl shadow-[0_32px_96px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* ── Search/Create Header ── */}
      <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5 bg-white/[0.01]">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e]">sell</span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Find or create tag..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleCreateNew(); }}
          className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
        />
      </div>

      {/* ── Existing Tags List ── */}
      <div className={`flex flex-col gap-0.5 overflow-y-auto no-scrollbar p-1.5 transition-all duration-300 ${isAdvanced ? 'max-h-[480px]' : 'max-h-64'}`}>
        
        {/* Clear All Option */}
        {showClearAll && !searchTerm && (
          <button 
            onClick={onClearAll}
            className="flex items-center gap-3 px-2.5 h-9 rounded-xl hover:bg-red-500/10 transition-all text-left group/clear mb-1 border border-transparent hover:border-red-500/20"
          >
            <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 shadow-[0_0_8px_rgba(239,68,68,0.3)]" />
            <span className="text-[12px] font-extrabold text-red-500/80 group-hover:text-red-500 uppercase tracking-wider">
              Clear all tags
            </span>
          </button>
        )}

        {filtered.map(t => {
          const isSelected = selectedTagIds.includes(t.id);
          const isPartial = partialTagIds.includes(t.id);
          return (
            <button 
              key={t.id} 
              onClick={() => onToggle(t.id)} 
              className={`flex items-center justify-between px-2.5 h-9 rounded-xl hover:bg-white/5 transition-all text-left group/item ${isSelected || isPartial ? 'bg-white/[0.03]' : ''}`}
            >
               <div className="flex items-center gap-3 min-w-0">
                  <div 
                    className={`w-2 h-2 rounded-full ${t.hex ? '' : t.dotColor} shrink-0 shadow-[0_0_8px_rgba(255,255,255,0.15)]`} 
                    style={t.hex ? { backgroundColor: t.hex } : {}}
                  />
                  <span className={`text-[13px] font-bold truncate tracking-tight ${isSelected || isPartial ? 'text-white' : 'text-white/60 group-hover/item:text-white'}`}>
                    {t.label}
                  </span>
               </div>
               {isSelected && (
                 <span className="material-symbols-outlined text-[16px] text-[#5b96f1] font-bold">check</span>
               )}
               {isPartial && !isSelected && (
                 <span className="material-symbols-outlined text-[16px] text-[#486e9e] font-bold">horizontal_rule</span>
               )}
            </button>
          );
        })}

        {searchTerm && !exactMatch && (
          <div className="p-1 px-1.5 mt-1 border-t border-white/5 bg-white/[0.01] animate-in fade-in duration-300">
            <div className="flex flex-col gap-2 p-2 rounded-xl border border-[#5b96f1]/20 bg-[#5b96f1]/5 shadow-sm">
              <button 
                onClick={handleCreateNew}
                className="flex items-center gap-3 w-full h-8 px-1.5 rounded-lg hover:bg-[#5b96f1]/10 transition-all text-left group/create"
              >
                <div 
                  className={`w-2.5 h-2.5 rounded-full shrink-0 shadow-sm ${!isAdvanced ? TAG_COLORS[selectedColorIndex].dot : ''}`} 
                  style={isAdvanced ? { backgroundColor: customHex } : {}}
                />
                <span className="text-[12px] font-extrabold text-[#5b96f1] tracking-tight">Create "{searchTerm}"</span>
              </button>
              
              {!isAdvanced ? (
                <>
                  <div className="flex items-center justify-between gap-1 px-1 mt-0.5">
                    {TAG_COLORS.map((c, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedColorIndex(i)}
                        className={`
                          w-5 h-5 rounded-full flex items-center justify-center transition-all hover:scale-125
                          ${selectedColorIndex === i ? 'ring-2 ring-[#5b96f1] ring-offset-2 ring-offset-[#0d1b32]' : 'ring-1 ring-white/10'}
                        `}
                      >
                        <div className={`w-3 h-3 rounded-full ${c.dot}`} />
                      </button>
                    ))}
                    <button
                      onClick={() => setIsAdvanced(true)}
                      className="w-5 h-5 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all group/custom"
                      title="Custom color"
                    >
                      <span className="material-symbols-outlined text-[10px] text-white/40 group-hover/custom:text-white">palette</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="animate-in zoom-in-95 duration-200">
                  <AdvancedColorPicker 
                     initialHex={isAdvanced ? customHex : TAG_COLORS[selectedColorIndex].hex}
                     onChange={(hex) => setCustomHex(hex)}
                  />
                  <button 
                    onClick={() => setIsAdvanced(false)}
                    className="w-full h-7 mt-2 rounded-lg bg-white/[0.03] border border-white/5 text-[10px] font-bold text-[#486e9e] hover:text-white transition-all uppercase tracking-wider"
                  >
                    Back to presets
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {filtered.length === 0 && !searchTerm && (
          <div className="px-3 py-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-[24px] text-[#486e9e] opacity-20">sell</span>
            <span className="text-[11px] font-bold text-[#486e9e] opacity-40 uppercase tracking-widest">No tags found</span>
          </div>
        )}
      </div>

      {/* ── Footer Info ── */}
      <div className="px-4 py-2 border-t border-white/5 bg-white/[0.01]">
        <p className="text-[9px] font-extrabold text-[#486e9e] uppercase tracking-[2px] text-center opacity-70">Press enter to confirm</p>
      </div>
    </div>,
    document.body
  );
}
