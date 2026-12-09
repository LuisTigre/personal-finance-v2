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
  const { tags, addTag, updateTag, deleteTag } = useTags();
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const [mobileCreateOpen, setMobileCreateOpen] = useState(false);
  const [mobileEditingTagId, setMobileEditingTagId] = useState<string | null>(null);
  const [mobileLabel, setMobileLabel] = useState('');
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [isAdvanced, setIsAdvanced] = useState(false);
  const [customHex, setCustomHex] = useState('#007aff');
  
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    function handle(e: MouseEvent) { 
      if (ref.current && !ref.current.contains(e.target as Node)) onClose(); 
    }
    function handleScroll() { onClose(); }

    if (isMobile) return;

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
  const anchor = anchorRect;

  const filtered = tags.filter(t => 
    t.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const exactMatch = tags.find(t => t.label.toLowerCase() === searchTerm.toLowerCase());
  const showClearAll = !!onClearAll && (selectedTagIds.length > 0 || partialTagIds.length > 0);

  const startEditTag = (id: string, currentLabel: string) => {
    setEditingTagId(id);
    setEditingLabel(currentLabel);
  };

  const submitEditTag = async () => {
    if (!editingTagId) return;
    const next = editingLabel.trim();
    if (!next) return;
    await updateTag(editingTagId, { label: next });
    setEditingTagId(null);
    setEditingLabel('');
  };

  const removeTagFromPopup = async (id: string) => {
    await deleteTag(id);
    if (editingTagId === id) {
      setEditingTagId(null);
      setEditingLabel('');
    }
  };

  const createTagWithCurrentColor = async (label: string) => {
    const normalized = label.trim();
    if (!normalized) return null;
    if (isAdvanced) {
      return addTag(normalized, '', '', customHex);
    }
    const colorSet = TAG_COLORS[selectedColorIndex];
    return addTag(normalized, colorSet.chip, colorSet.dot, colorSet.hex);
  };

  const handleCreateNew = async () => {
    if (searchTerm && !exactMatch) {
      const newTag = await createTagWithCurrentColor(searchTerm);
      if (newTag) onToggle(newTag.id);
      setSearchTerm('');
      setIsAdvanced(false);
    }
  };

  const handleCreateNewMobile = async () => {
    const label = mobileLabel.trim();
    if (!label) return;

    const colorPayload = isAdvanced
      ? { color: '', dotColor: '', hex: customHex }
      : {
          color: TAG_COLORS[selectedColorIndex].chip,
          dotColor: TAG_COLORS[selectedColorIndex].dot,
          hex: TAG_COLORS[selectedColorIndex].hex,
        };

    if (mobileEditingTagId) {
      const duplicate = tags.find(
        (t) => t.id !== mobileEditingTagId && t.label.toLowerCase() === label.toLowerCase(),
      );
      if (duplicate) return;

      await updateTag(mobileEditingTagId, {
        label,
        color: colorPayload.color,
        dotColor: colorPayload.dotColor,
        hex: colorPayload.hex,
      });
      setMobileLabel('');
      setIsAdvanced(false);
      setMobileEditingTagId(null);
      setMobileCreateOpen(false);
      return;
    }

    const duplicate = tags.find((t) => t.label.toLowerCase() === label.toLowerCase());
    if (duplicate) {
      onToggle(duplicate.id);
      setMobileLabel('');
      setMobileEditingTagId(null);
      setMobileCreateOpen(false);
      return;
    }

    const newTag = await createTagWithCurrentColor(label);
    if (!newTag) return;
    onToggle(newTag.id);
    setMobileLabel('');
    setIsAdvanced(false);
    setMobileEditingTagId(null);
    setMobileCreateOpen(false);
  };

  const openMobileCreateSheet = () => {
    setMobileEditingTagId(null);
    setMobileLabel('');
    setSelectedColorIndex(0);
    setIsAdvanced(false);
    setCustomHex('#007aff');
    setMobileCreateOpen(true);
  };

  const openMobileEditSheet = (tagId: string) => {
    const tag = tags.find((t) => t.id === tagId);
    if (!tag) return;

    setMobileEditingTagId(tag.id);
    setMobileLabel(tag.label);

    const tagHex = tag.hex?.toLowerCase();
    const byHex = tagHex ? TAG_COLORS.findIndex((c) => c.hex.toLowerCase() === tagHex) : -1;
    const byDot = TAG_COLORS.findIndex((c) => c.dot === tag.dotColor);
    const presetIndex = byHex >= 0 ? byHex : byDot;

    if (presetIndex >= 0) {
      setSelectedColorIndex(presetIndex);
      setCustomHex(TAG_COLORS[presetIndex].hex);
      setIsAdvanced(false);
    } else {
      setSelectedColorIndex(0);
      setCustomHex(tag.hex || '#007aff');
      setIsAdvanced(true);
    }

    setMobileCreateOpen(true);
  };

  const deleteFromMobileEdit = async () => {
    if (!mobileEditingTagId) return;
    await deleteTag(mobileEditingTagId);
    setMobileLabel('');
    setIsAdvanced(false);
    setMobileEditingTagId(null);
    setMobileCreateOpen(false);
  };

  if (isMobile) {
    return createPortal(
      <div className="fixed inset-0 z-[10000] md:hidden" onClick={onClose}>
        <div className="absolute inset-0 bg-black/55" />

        {!mobileCreateOpen && (
          <div
            className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between h-12 px-4 border-b border-white/5">
              <span className="text-[13px] font-bold text-white">Select tags</span>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full border border-white/10 bg-white/[0.03] text-white/60"
              >
                <span className="material-symbols-outlined text-[16px] leading-none">close</span>
              </button>
            </div>

            <div className="px-3 pt-3 pb-1">
              <div className="h-10 rounded-lg border border-white/10 bg-white/[0.02] px-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-white/40">search</span>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search tags..."
                  className="w-full bg-transparent border-none outline-none text-[13px] text-white placeholder:text-white/35"
                />
              </div>
            </div>

            <div className="max-h-[46vh] overflow-y-auto no-scrollbar p-2">
              {showClearAll && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="w-full h-10 px-3 mb-2 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 text-[12px] font-bold uppercase tracking-wide flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                  Clear all tags
                </button>
              )}

              {filtered.map((t) => {
                const isSelected = selectedTagIds.includes(t.id);
                const isPartial = partialTagIds.includes(t.id);
                return (
                  <div
                    key={t.id}
                    role="button"
                    tabIndex={0}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onToggle(t.id);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onToggle(t.id);
                      }
                    }}
                    className={`w-full h-10 px-3 rounded-lg flex items-center justify-between gap-3 text-left ${isSelected || isPartial ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-2 h-2 rounded-full ${t.hex ? '' : t.dotColor}`}
                        style={t.hex ? { backgroundColor: t.hex } : {}}
                      />
                      <span className="text-[13px] font-semibold text-white/85 truncate">{t.label}</span>
                    </div>

                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <div className="w-4 h-4 flex items-center justify-center">
                        {isSelected && <span className="material-symbols-outlined text-[13px] text-[#5b96f1]">check</span>}
                        {isPartial && !isSelected && <span className="material-symbols-outlined text-[13px] text-[#486e9e]">horizontal_rule</span>}
                      </div>

                      <button
                        type="button"
                        onClick={() => openMobileEditSheet(t.id)}
                        className="w-7 h-7 rounded-md bg-white/[0.03] border border-white/10 text-white/50"
                        title="Edit tag"
                      >
                        <span className="material-symbols-outlined text-[14px] leading-none">edit</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {filtered.length === 0 && (
                <div className="px-3 py-8 text-center flex flex-col items-center gap-2">
                  <span className="material-symbols-outlined text-[22px] text-white/20">search_off</span>
                  <span className="text-[11px] font-bold text-white/45 uppercase tracking-widest">No tags found</span>
                </div>
              )}
            </div>

            <div className="p-3 border-t border-white/5">
              <button
                type="button"
                onClick={openMobileCreateSheet}
                className="w-full h-10 rounded-xl border border-[#5b96f1]/30 bg-[#5b96f1]/10 text-[#8db6ef] text-[12px] font-bold uppercase tracking-wide"
              >
                Add new tag
              </button>
            </div>
          </div>
        )}

        {mobileCreateOpen && (
          <div
            className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between h-12 px-4 border-b border-white/5">
              <div className="w-10" />
              <span className="text-[13px] font-bold text-white">{mobileEditingTagId ? 'Edit tag' : 'Create tag'}</span>
              <button
                type="button"
                onClick={() => {
                  setMobileCreateOpen(false);
                  setMobileEditingTagId(null);
                  setMobileLabel('');
                  setIsAdvanced(false);
                }}
                className="w-10 h-10 rounded-full border border-white/10 bg-white/[0.03] text-white/60 flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[16px] leading-none">arrow_back</span>
              </button>
            </div>

            <div className="p-3 space-y-3">
              <input
                type="text"
                value={mobileLabel}
                onChange={(e) => setMobileLabel(e.target.value)}
                placeholder={mobileEditingTagId ? 'Edit name' : 'Tag name'}
                className="w-full h-10 rounded-lg border border-white/10 bg-white/[0.02] px-3 text-[13px] text-white placeholder:text-white/35"
              />

              {!isAdvanced ? (
                <div className="flex items-center justify-between gap-1.5">
                  {TAG_COLORS.map((c, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedColorIndex(i)}
                      className={`w-7 h-7 rounded-full flex items-center justify-center ${selectedColorIndex === i ? 'ring-2 ring-[#5b96f1] ring-offset-2 ring-offset-[#0a1425]' : 'ring-1 ring-white/10'}`}
                    >
                      <div className={`w-4 h-4 rounded-full ${c.dot}`} />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsAdvanced(true)}
                    className="w-7 h-7 rounded-full border border-white/10 bg-white/[0.03]"
                  >
                    <span className="material-symbols-outlined text-[13px] text-white/60">palette</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <AdvancedColorPicker initialHex={customHex} onChange={(hex) => setCustomHex(hex)} />
                  <button
                    type="button"
                    onClick={() => setIsAdvanced(false)}
                    className="w-full h-8 rounded-lg border border-white/10 bg-white/[0.03] text-[11px] font-bold text-white/70"
                  >
                    Back to presets
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleCreateNewMobile}
                disabled={!mobileLabel.trim()}
                className="w-full h-10 rounded-xl bg-[#5b96f1] text-white text-[12px] font-bold uppercase tracking-wide disabled:opacity-50"
              >
                {mobileEditingTagId ? 'Save changes' : 'Create tag'}
              </button>

              {mobileEditingTagId && (
                <button
                  type="button"
                  onClick={deleteFromMobileEdit}
                  className="w-full h-10 rounded-xl border border-red-500/35 bg-red-500/10 text-red-400 text-[12px] font-bold uppercase tracking-wide"
                >
                  Delete tag
                </button>
              )}
            </div>
          </div>
        )}
      </div>,
      document.body,
    );
  }

  if (!anchor) return null;

  const showAbove = anchor.bottom + (isAdvanced ? 520 : 400) > window.innerHeight;
  const top = showAbove ? anchor.top - 8 : anchor.bottom + 8;

  // Responsive width: shrink on small viewports and clamp horizontally
  const margin = 8;
  const width = Math.min(256, window.innerWidth - margin * 2);
  const desiredLeft = anchor.right - width;
  const left = Math.max(margin, Math.min(desiredLeft, window.innerWidth - width - margin));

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
      className="bg-dark-neutral-surface border border-dark-neutral-border rounded-2xl shadow-[0_32px_96px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200"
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
               <div className="flex items-center gap-3 min-w-0 flex-1">
                  {editingTagId === t.id ? (
                    <input
                      value={editingLabel}
                      onChange={(e) => setEditingLabel(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          submitEditTag();
                        }
                        if (e.key === 'Escape') {
                          setEditingTagId(null);
                          setEditingLabel('');
                        }
                      }}
                      className="h-7 w-full rounded-md border border-white/15 bg-white/[0.03] px-2 text-[12px] text-white"
                      autoFocus
                    />
                  ) : (
                    <>
                      <div 
                        className={`w-2 h-2 rounded-full ${t.hex ? '' : t.dotColor} shrink-0 shadow-[0_0_8px_rgba(255,255,255,0.15)]`} 
                        style={t.hex ? { backgroundColor: t.hex } : {}}
                      />
                      <span className={`text-[13px] font-bold truncate tracking-tight ${isSelected || isPartial ? 'text-white' : 'text-white/60 group-hover/item:text-white'}`}>
                        {t.label}
                      </span>
                    </>
                  )}
               </div>

               <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                 {editingTagId === t.id ? (
                   <button
                     type="button"
                     onClick={submitEditTag}
                     className="w-6 h-6 rounded-md bg-[#5b96f1]/15 border border-[#5b96f1]/35 text-[#8fbaf8]"
                     title="Save"
                   >
                     <span className="material-symbols-outlined text-[12px] leading-none">check</span>
                   </button>
                 ) : (
                   <button
                     type="button"
                     onClick={() => startEditTag(t.id, t.label)}
                     className="w-6 h-6 rounded-md bg-white/[0.03] border border-white/10 text-white/45"
                     title="Edit tag"
                   >
                     <span className="material-symbols-outlined text-[12px] leading-none">edit</span>
                   </button>
                 )}

                 <button
                   type="button"
                   onClick={() => removeTagFromPopup(t.id)}
                   className="w-6 h-6 rounded-md bg-red-500/10 border border-red-500/25 text-red-400"
                   title="Delete tag"
                 >
                   <span className="material-symbols-outlined text-[12px] leading-none">delete</span>
                 </button>

                 {isSelected && (
                   <span className="material-symbols-outlined text-[16px] text-[#5b96f1] font-bold">check</span>
                 )}
                 {isPartial && !isSelected && (
                   <span className="material-symbols-outlined text-[16px] text-[#486e9e] font-bold">horizontal_rule</span>
                 )}
               </div>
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
