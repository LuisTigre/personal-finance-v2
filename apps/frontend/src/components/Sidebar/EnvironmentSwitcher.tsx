import { useState, useRef, useEffect } from 'react';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { useSidebar } from '../../contexts/SidebarContext';

const TYPE_META: Record<string, { icon: string }> = {
  PERSONAL:     { icon: 'person' },
  PROFESSIONAL: { icon: 'business_center' },
  SHARED:       { icon: 'group' },
};

export default function EnvironmentSwitcher() {
  const { currentEnvironment, environments, setCurrentEnvironmentId } = useEnvironment();
  const { isCollapsed } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeIcon = currentEnvironment ? (TYPE_META[currentEnvironment.type]?.icon ?? 'folder') : 'folder';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className={`relative mb-4 transition-all duration-300 ${isCollapsed ? 'px-2' : 'px-3'}`} ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center rounded-xl border border-white/5 transition-all duration-300 group
          ${isCollapsed ? 'justify-center p-1.5' : 'gap-2.5 p-2'}
          ${isOpen ? 'bg-white/[0.08] border-white/10' : 'bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/10'}`}
        title={isCollapsed ? (currentEnvironment?.name ?? '') : undefined}
      >
        <div className={`rounded-lg bg-[#1e293b] flex items-center justify-center text-white shrink-0 shadow-lg transition-all duration-300 ${isCollapsed ? 'w-8 h-8' : 'w-7 h-7'}`}>
          <span className="material-symbols-outlined text-[16px]">{activeIcon}</span>
        </div>

        {!isCollapsed && (
          <>
            <div className="flex-1 text-left min-w-0">
              <div className="app-text-title !text-[12px] leading-tight truncate">{currentEnvironment?.name ?? '…'}</div>
              <div className="app-text-label !text-[8.5px] !normal-case !tracking-normal !text-[#4e617d] mt-0.5 truncate uppercase !tracking-[0.5px]">Workspace</div>
            </div>
            <span className={`material-symbols-outlined text-[16px] text-[#4e617d] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>
              unfold_more
            </span>
          </>
        )}
      </button>

      {isOpen && (
        <div className={`absolute top-full z-[100] bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${isCollapsed ? 'left-full ml-2 w-56 -mt-10' : 'left-3 right-3 mt-1.5'}`}>
          <div className="p-1.5 flex flex-col gap-1">
            <div className="px-3 py-2 text-[9px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Switch Workspace</div>

            {environments.map((env) => {
              const isActive = currentEnvironment?.id === env.id;
              const icon = TYPE_META[env.type]?.icon ?? 'folder';
              const isProfessionalLocked = env.type === 'PROFESSIONAL';
              return (
                <button
                  key={env.id}
                  onClick={() => { if (!isProfessionalLocked) { setCurrentEnvironmentId(env.id); setIsOpen(false); } }}
                  disabled={isProfessionalLocked}
                  title={isProfessionalLocked ? 'Professional workspace is locked for now' : undefined}
                  className={`w-full flex items-center gap-3 p-1.5 rounded-lg transition-all text-left group ${isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'} ${isProfessionalLocked ? 'opacity-45 cursor-not-allowed hover:bg-transparent' : ''}`}
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${isActive ? 'bg-[#1e293b] text-white' : 'bg-white/5 text-[#4e617d] group-hover:text-white'}`}>
                    <span className="material-symbols-outlined text-[16px]">{icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-[12px] font-semibold transition-colors ${isActive ? 'text-white' : 'text-white/60 group-hover:text-white'}`}>{env.name}</div>
                    <div className="text-[9px] text-[#4e617d] truncate">{env.type.toLowerCase()}</div>
                  </div>
                  {isProfessionalLocked ? (
                    <span className="material-symbols-outlined text-[14px] text-[#4e617d]">lock</span>
                  ) : (
                    isActive && <span className="material-symbols-outlined text-[14px] text-[#5b96f1]">check_circle</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
