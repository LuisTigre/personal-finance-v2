import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useHeaderActions } from '../../contexts/HeaderActionsContext';

interface TransactionMoreMenuProps {
  type: 'more' | 'split';
  onClose: () => void;
  anchorRect?: DOMRect | null;
  onSplitEvenly?: () => void;
  onCustomSplit?: () => void;
  onDelete?: () => void;
}

export default function TransactionMoreMenu({ type, onClose, anchorRect, onSplitEvenly, onCustomSplit, onDelete }: TransactionMoreMenuProps) {
  const {  } = useHeaderActions();
  const [activeSubMenu, setActiveSubMenu] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState('regular');

  const MenuItem = ({ 
    label, 
    showArrow = false, 
    isChecked = false, 
    isDanger = false,
    onClick,
    onHover 
  }: { 
    label: string; 
    showArrow?: boolean; 
    isChecked?: boolean; 
    isDanger?: boolean;
    onClick?: () => void;
    onHover?: () => void;
  }) => (
    <div 
      onMouseEnter={onHover}
      onClick={onClick}
      className={`group flex items-center justify-between px-6 py-2.5 cursor-pointer transition-all ${isDanger ? 'hover:bg-red-500/10' : 'hover:bg-white/[0.04]'}`}
    >
      <div className="flex items-center gap-3">
        {isChecked && <span className="material-symbols-outlined text-[18px] text-[#5b96f1]">check</span>}
        {!isChecked && isChecked !== undefined && <div className="w-[18px]" />}
        <span className={`text-[13px] font-bold tracking-tight transition-colors ${isDanger ? 'text-red-400 group-hover:text-red-300' : 'text-white/70 group-hover:text-white'}`}>
          {label}
        </span>
      </div>
      {showArrow && <span className="material-symbols-outlined text-[16px] text-[#4e617d] group-hover:text-white transition-colors">chevron_right</span>}
    </div>
  );

  if (!anchorRect) {
    return null;
  }

  return createPortal(
    <div
      className="fixed flex animate-in fade-in zoom-in-95 duration-200 z-[1400] items-start"
      style={{
        top: anchorRect.bottom + 8,
        right: Math.max(8, window.innerWidth - anchorRect.right),
      }}
    >
      {/* Sub-menu (Left Side) */}
      {activeSubMenu === 'transaction-type' && (
        <div className="w-56 bg-[#0a1425] border border-white/10 rounded-2xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden backdrop-blur-xl animate-in fade-in slide-in-from-right-4 duration-300 mr-2">
          <div className="py-2">
            <MenuItem 
              label="Internal Transfer" 
              isChecked={selectedType === 'transfer'} 
              onClick={() => { setSelectedType('transfer'); onClose(); }} 
            />
            <MenuItem 
              label="Regular" 
              isChecked={selectedType === 'regular'} 
              onClick={() => { setSelectedType('regular'); onClose(); }} 
            />
          </div>
        </div>
      )}

      {/* Main Menu (Right Side) */}
      <div className="w-56 bg-[#0a1425] border border-white/10 rounded-2xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden backdrop-blur-xl">
        <div className="py-2">
          {type === 'more' ? (
            <>
              <MenuItem 
                label="Transaction type" 
                showArrow 
                onHover={() => setActiveSubMenu('transaction-type')}
              />
              <MenuItem 
                label="Delete" 
                isDanger 
                onClick={() => {
                  if (!onDelete) { onClose(); return; }
                  const confirmed = window.confirm('Delete this transaction?\n\nThis action cannot be undone.');
                  if (confirmed) onDelete();
                  onClose();
                }} 
              />
            </>
          ) : (
            <>
              <MenuItem
                label="Split evenly"
                onClick={() => {
                  onSplitEvenly?.();
                  onClose();
                }}
              />
              <MenuItem
                label="Custom split"
                onClick={() => {
                  onCustomSplit?.();
                  onClose();
                }}
              />
              <div className="h-px bg-white/[0.03] my-1" />
              <MenuItem 
                label="Transaction type" 
                showArrow 
                onHover={() => setActiveSubMenu('transaction-type')}
              />
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
