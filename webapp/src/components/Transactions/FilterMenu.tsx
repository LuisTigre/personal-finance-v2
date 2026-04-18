import { useState } from 'react';
import { useTags } from '../../contexts/TagsContext';

interface FilterMenuProps {
  onClose: () => void;
  onSelect?: (filter: { id: string; label: string; type: string }) => void;
  anchorRef?: React.RefObject<HTMLDivElement>;
}

export default function FilterMenu({ onClose, onSelect }: FilterMenuProps) {
  const { tags } = useTags();
  const [activeSubMenu, setActiveSubMenu] = useState<string | null>(null);

  const DATE_PRESETS = [
    { label: 'This week', range: 'Today – Today' },
    { label: 'Last week', range: 'Dec 7 – Dec 13' },
    { label: 'This month', range: 'Dec 1 – Today' },
    { label: 'Last month', range: 'Nov 1 – Nov 30' },
    { label: 'Last 30 days', range: 'Nov 14 – Today' },
    { label: 'This year', range: 'Jan 1, 2025 – Today' },
    { label: 'Last year', range: '2024' },
    { label: 'Last 365 days', range: 'Dec 14, 2024 – Today' },
  ];

  const MenuItem = ({
    icon,
    label,
    hasSubmenu = false,
    isActive = false,
    onHover
  }: {
    icon: string;
    label: string;
    hasSubmenu?: boolean;
    isActive?: boolean;
    onHover?: () => void;
  }) => (
    <div
      className={`flex items-center justify-between px-3 py-2 cursor-pointer transition-colors group ${isActive ? 'bg-white/10' : 'hover:bg-white/[0.04]'}`}
      onMouseEnter={onHover}
      onClick={(e) => { e.stopPropagation(); }}
    >
      <div className="flex items-center gap-3">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover:text-[#5b96f1] transition-colors">{icon}</span>
        <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{label}</span>
      </div>
      {hasSubmenu && (
        <span className="material-symbols-outlined text-[16px] text-[#486e9e]">chevron_right</span>
      )}
    </div>
  );

  return (
    <div
      className="absolute top-full left-0 mt-2 z-[1000] flex animate-in fade-in zoom-in-95 duration-200"
      onMouseLeave={() => setActiveSubMenu(null)}
    >
      {/* Primary Menu */}
      <div className="w-56 bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden backdrop-blur-xl">
        <div className="px-3 py-2 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] border-b border-white/[0.03]">Filter by</div>
        <MenuItem icon="credit_card" label="Account" hasSubmenu />
        <MenuItem icon="category" label="Category" hasSubmenu />
        <MenuItem
          icon="calendar_month"
          label="Date"
          hasSubmenu
          isActive={activeSubMenu === 'date'}
          onHover={() => setActiveSubMenu('date')}
        />
        <MenuItem icon="cached" label="Recurring" hasSubmenu />
        <MenuItem icon="check_circle" label="Review status" hasSubmenu />
        <MenuItem 
          icon="sell" 
          label="Tag" 
          hasSubmenu 
          isActive={activeSubMenu === 'tag'}
          onHover={() => setActiveSubMenu('tag')}
        />
        <MenuItem icon="view_in_ar" label="Type" hasSubmenu />

        <div className="px-3 py-2 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] border-t border-b border-white/[0.03] mt-2">Sort by</div>
        <MenuItem icon="calendar_today" label="Date" hasSubmenu />
        <MenuItem icon="payments" label="Amount" hasSubmenu />

        <div
          className="px-3 py-3 border-t border-white/[0.03] text-[11px] font-bold text-[#486e9e] hover:text-[#5b96f1] cursor-pointer transition-colors mt-2"
          onClick={(e) => { e.stopPropagation(); onClose(); }}
        >
          Reset all
        </div>
      </div>

      {/* Tag Sub-menu */}
      {activeSubMenu === 'tag' && (
        <div className="w-56 ml-1 bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden backdrop-blur-xl animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {tags.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-3 px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: t.id, label: t.label, type: 'tag' });
                  onClose();
                }}
              >
                <div className={`w-2 h-2 rounded-full ${t.dotColor}`} />
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{t.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Date Sub-menu */}
      {activeSubMenu === 'date' && (
        <div className="w-64 ml-1 bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden backdrop-blur-xl animate-in fade-in slide-in-from-left-2 duration-200">
          <div className="py-2">
            {DATE_PRESETS.map((p) => (
              <div
                key={p.label}
                className="flex items-center justify-between px-4 py-2 hover:bg-white/[0.04] cursor-pointer group"
                onClick={() => {
                  onSelect?.({ id: Math.random().toString(), label: p.label, type: 'date' });
                  onClose();
                }}
              >
                <span className="text-[13px] font-semibold text-white/80 group-hover:text-white">{p.label}</span>
                <span className="text-[11px] font-medium text-[#486e9e] tabular-nums">{p.range}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
