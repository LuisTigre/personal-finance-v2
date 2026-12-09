import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { useSidebar } from '../../contexts/SidebarContext';

const PALETTE_GRADIENTS = [
  'from-[#8b5cf6] to-[#6366f1]', // 0: Purple
  'from-[#10b981] to-[#059669]', // 1: Green
  'from-[#eab308] to-[#ca8a04]', // 2: Yellow
  'from-[#f97316] to-[#ea580c]', // 3: Orange
  'from-[#3b82f6] to-[#2563eb]', // 4: Blue
  'from-[#ec4899] to-[#db2777]', // 5: Pink
  'from-[#ef4444] to-[#dc2626]', // 6: Red
  'from-[#06b6d4] to-[#0891b2]', // 7: Cyan
  'from-[#6366f1] to-[#4f46e5]', // 8: Indigo
  'from-[#f43f5e] to-[#e11d48]'  // 9: Rose
];

const TYPE_ICONS: Record<string, string> = {
  PERSONAL:     'person',
  PROFESSIONAL: 'business_center',
  SHARED:       'group',
};
const DEFAULT_ICON = 'folder';

const getWorkspaceMeta = (env: any, index: number) => {
  return {
    icon: TYPE_ICONS[env.type] ?? DEFAULT_ICON,
    color: PALETTE_GRADIENTS[index % PALETTE_GRADIENTS.length]
  };
};

/** `header`: avatar in the top-right of the desktop header, menu opening downwards. */
export default function AccountCenter({ variant = 'sidebar' }: { variant?: 'sidebar' | 'header' }) {
  const inHeader = variant === 'header';
  const { user, logout } = useAuth();
  const { currentEnvironment, environments, setCurrentEnvironmentId } = useEnvironment();
  const { isCollapsed: sidebarCollapsed } = useSidebar();
  // In the header only the avatar shows, as when the sidebar is collapsed.
  const isCollapsed = inHeader || sidebarCollapsed;
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeIndex = environments.findIndex(e => e.id === currentEnvironment?.id);
  const activeMeta = currentEnvironment ? getWorkspaceMeta(currentEnvironment, activeIndex >= 0 ? activeIndex : 0) : { icon: DEFAULT_ICON, color: 'from-[#64748b] to-[#475569]' };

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

  if (!user) return null;

  const userInitial = user.displayName?.charAt(0) || user.email?.charAt(0) || '?';
  const userName = user.displayName || user.email || 'User';

  return (
    <div className={inHeader ? 'relative' : 'relative w-full'} ref={menuRef}>
      {/* ── Trigger Component ── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Account menu"
        title={inHeader ? `${userName} · ${currentEnvironment?.name ?? ''}` : undefined}
        className={`${inHeader ? '' : 'w-full'} flex items-center rounded-xl transition-all duration-300 group
          ${isCollapsed ? 'justify-center p-2' : 'gap-3 p-2.5'}
          ${isOpen ? 'bg-white/[0.08] ring-1 ring-white/10' : 'hover:bg-white/[0.05]'}`}
      >
        <div className={`relative flex-shrink-0`}>
          <div className={`rounded-full flex items-center justify-center text-black font-bold shadow-lg transition-all duration-300 overflow-hidden ${!user.picture ? `bg-gradient-to-br ${activeMeta.color}` : ''} ${isCollapsed ? 'w-8 h-8 text-[12px]' : 'w-8 h-8 text-[12px]'}`}>
            {user.picture ? <img src={user.picture} alt={userName} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : userInitial}
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#8b5cf6] border-2 border-[#050b14] shadow-sm" />
        </div>

        {!isCollapsed && (
          <>
            <div className="flex-1 text-left min-w-0">
              <div className="app-text-title !text-[13px] leading-tight truncate text-white">{userName}</div>
              <div className="app-text-label !text-[10px] !normal-case !tracking-normal !text-[#4e617d] mt-0.5 truncate flex items-center gap-1.5">
                <span className={`w-1 h-1 rounded-full bg-gradient-to-r ${activeMeta.color}`} />
                {currentEnvironment?.name ?? '…'}
              </div>
            </div>
            <span className={`material-symbols-outlined text-[18px] text-[#4e617d] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>
              unfold_more
            </span>
          </>
        )}
      </button>

      {/* ── Integrated Menu ── */}
      {isOpen && (
        <div className={`absolute z-[1300] bg-[#0a1425]/95 border border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden backdrop-blur-2xl fade-in duration-200 ${
          inHeader
            ? 'top-full right-0 mt-2 w-72 animate-in slide-in-from-top-2'
            : `bottom-full mb-2 animate-in slide-in-from-bottom-2 ${isCollapsed ? 'left-full ml-3 w-64' : 'left-0 right-0'}`
        }`}>
          {/* Header / Current User */}
          <div className="p-4 border-b border-white/[0.05] bg-white/[0.02]">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-black font-bold overflow-hidden ${!user.picture ? `bg-gradient-to-br ${activeMeta.color}` : ''}`}>
                {user.picture ? <img src={user.picture} alt={userName} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : userInitial}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-bold text-white truncate">{userName}</div>
                <div className="text-[11px] text-[#4e617d] truncate">{user.email}</div>
              </div>
            </div>
          </div>

          <div className="p-2 flex flex-col gap-1">
            <div className="px-3 pt-2 pb-1 text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1.5px]">Switch Workspace</div>

            {environments.map((env, idx) => {
              const isActive = currentEnvironment?.id === env.id;
              const meta = getWorkspaceMeta(env, idx);
              const isProfessionalLocked = env.type === 'PROFESSIONAL' && idx > 2; // Keep logic if needed or remove
              return (
                <button
                  key={env.id}
                  onClick={() => { if (!isProfessionalLocked) { setCurrentEnvironmentId(env.id); setIsOpen(false); } }}
                  disabled={isProfessionalLocked}
                  title={isProfessionalLocked ? 'Professional workspace is locked for now' : undefined}
                  className={`w-full flex items-center gap-3 p-2 rounded-xl transition-all text-left group ${isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'} ${isProfessionalLocked ? 'opacity-45 cursor-not-allowed hover:bg-transparent' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-300 shadow-md
                    ${isActive ? `bg-gradient-to-br ${meta.color} text-black` : 'bg-white/5 text-[#4e617d] group-hover:text-white'}`}>
                    <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-[12px] font-semibold transition-colors ${isActive ? 'text-white' : 'text-white/60 group-hover:text-white'}`}>{env.name}</div>
                    <div className="text-[9px] text-[#4e617d] truncate uppercase tracking-wide">{env.type.toLowerCase()}</div>
                  </div>
                  {isProfessionalLocked ? (
                    <span className="material-symbols-outlined text-[14px] text-[#4e617d]">lock</span>
                  ) : (
                    isActive && <div className="w-1.5 h-1.5 rounded-full bg-[#5b96f1] shadow-[0_0_10px_rgba(91,150,241,0.5)]" />
                  )}
                </button>
              );
            })}

            <div className="mt-2 pt-2 border-t border-white/5 flex flex-col gap-1">
              <button
                onClick={() => { navigate('/settings?tab=Workspaces'); setIsOpen(false); }}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.04] transition-all text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-[#4e617d] group-hover:text-white">
                  <span className="material-symbols-outlined text-[18px]">add_circle</span>
                </div>
                <div className="text-[12px] font-semibold text-white/60 group-hover:text-white">Add Workspace</div>
              </button>

              <button
                onClick={() => { navigate('/settings'); setIsOpen(false); }}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.04] transition-all text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-[#4e617d] group-hover:text-white">
                  <span className="material-symbols-outlined text-[18px]">settings</span>
                </div>
                <div className="text-[12px] font-semibold text-white/60 group-hover:text-white">Settings</div>
              </button>

              <button
                onClick={() => { logout(); setIsOpen(false); }}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-red-500/10 transition-all text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500/80 group-hover:text-red-500">
                  <span className="material-symbols-outlined text-[18px]">logout</span>
                </div>
                <div className="text-[12px] font-semibold text-red-500/80 group-hover:text-red-500">Log out</div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
