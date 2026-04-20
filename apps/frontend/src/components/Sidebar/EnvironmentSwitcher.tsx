import { useState, useRef, useEffect } from 'react';
import { useEnvironment, type EnvironmentType } from '../../contexts/EnvironmentContext';
import { useSidebar } from '../../contexts/SidebarContext';

export default function EnvironmentSwitcher() {
  const { currentEnvironment, setEnvironment } = useEnvironment();
  const { isCollapsed } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const environments: { id: EnvironmentType; label: string; icon: string; desc: string }[] = [
    { id: 'PERSONAL', label: 'Personal Board', icon: 'person', desc: 'Main financial workspace' },
    { id: 'PROFESSIONAL', label: 'Work Board', icon: 'business_center', desc: 'Professional expenses' },
    { id: 'SHARED', label: 'Shared Board', icon: 'group', desc: 'Joint household spend' },
  ];

  const activeEnv = environments.find(e => e.id === currentEnvironment) || environments[0];

  // Close menu when clicking outside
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
      {/* ── Trigger Block ── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center rounded-xl border border-white/5 transition-all duration-300 group
          ${isCollapsed ? 'justify-center p-1.5' : 'gap-2.5 p-2'}
          ${isOpen ? 'bg-white/[0.08] border-white/10' : 'bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/10'}`}
        title={isCollapsed ? activeEnv.label : undefined}
      >
        <div className={`rounded-lg bg-[#1e293b] flex items-center justify-center text-white shrink-0 shadow-lg transition-all duration-300 ${isCollapsed ? 'w-8 h-8' : 'w-7 h-7'}`}>
          <span className="material-symbols-outlined text-[16px]">{activeEnv.icon}</span>
        </div>
        
        {!isCollapsed && (
          <>
            <div className="flex-1 text-left min-w-0">
              <div className="app-text-title !text-[12px] leading-tight truncate">{activeEnv.label}</div>
              <div className="app-text-label !text-[8.5px] !normal-case !tracking-normal !text-[#4e617d] mt-0.5 truncate uppercase !tracking-[0.5px]">Workspace</div>
            </div>

            <span className={`material-symbols-outlined text-[16px] text-[#4e617d] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>
              unfold_more
            </span>
          </>
        )}
      </button>

      {/* ── Floating Dropdown Menu ── */}
      {isOpen && (
        <div className={`absolute top-full z-[100] bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200 ${isCollapsed ? 'left-full ml-2 w-56 -mt-10' : 'left-3 right-3 mt-1.5'}`}>
          <div className="p-1.5 flex flex-col gap-1">
            <div className="px-3 py-2 text-[9px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Switch Environment</div>
            
            {environments.map((env) => {
              const isActive = currentEnvironment === env.id;
              return (
                <button
                  key={env.id}
                  onClick={() => {
                    setEnvironment(env.id);
                    setIsOpen(false);
                  }}
                  className={`
                    w-full flex items-center gap-3 p-1.5 rounded-lg transition-all text-left group
                    ${isActive 
                      ? 'bg-white/[0.06]' 
                      : 'hover:bg-white/[0.04]'
                    }
                  `}
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors
                    ${isActive ? 'bg-[#1e293b] text-white' : 'bg-white/5 text-[#4e617d] group-hover:text-white'}`}>
                    <span className="material-symbols-outlined text-[16px]">{env.icon}</span>
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className={`text-[12px] font-semibold transition-colors ${isActive ? 'text-white' : 'text-white/60 group-hover:text-white'}`}>
                      {env.label}
                    </div>
                    <div className="text-[9px] text-[#4e617d] truncate">{env.desc}</div>
                  </div>

                  {isActive && (
                    <span className="material-symbols-outlined text-[14px] text-[#5b96f1]">check_circle</span>
                  )}
                </button>
              );
            })}

            <div className="mt-1 pt-1 border-t border-white/5">
              <button className="w-full flex items-center gap-3 p-1.5 rounded-lg hover:bg-white/[0.04] transition-all text-left group">
                <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-[#4e617d] group-hover:text-white">
                  <span className="material-symbols-outlined text-[16px]">settings</span>
                </div>
                <div className="text-[12px] font-semibold text-white/60 group-hover:text-white">Settings</div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
