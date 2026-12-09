/**
 * VixuzTopBar — global mobile header (logo · page title · add button · profile).
 *
 * Rendered by Layout on every route (mobile only). The add button only shows
 * when the current page registers an add action.
 */
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';

const WS_COLORS = ['#3b82f6', '#10b981', '#eab308', '#f97316', '#ec4899', '#06b6d4', '#8b5cf6', '#ef4444'];

interface VixuzTopBarProps {
  title: string;
  onAdd?: () => void;
  addLabel?: string;
}

const svg = (children: ReactNode, size = 15, width = 1.8) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const IconSettings = () => svg(<><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></>);
const IconAutomation = () => svg(<><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></>);
const IconSignOut = () => svg(<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>);
const IconCaret = () => svg(<polyline points="15 18 9 12 15 6"/>, 12, 2.5);
const IconCheck = () => svg(<polyline points="20 6 9 17 4 12"/>, 13, 2.5);
const IconPlus = () => svg(<><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></>, 13, 2.5);

function MenuItem({ icon, label, danger, onClick }: { icon: ReactNode; label: string; danger?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-[10px] px-4 py-[10px] text-[13px] text-left hover:bg-[#21262d] transition-colors"
      style={{ color: danger ? '#f85149' : '#e6edf3' }}
    >
      {icon}
      {label}
    </button>
  );
}

export default function VixuzTopBar({ title, onAdd, addLabel = 'Add' }: VixuzTopBarProps) {
  const { user, logout } = useAuth();
  const { currentEnvironment, environments, setCurrentEnvironmentId } = useEnvironment();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);

  const userName: string = user?.displayName || user?.email || 'User';
  const userInitial = (user?.displayName?.charAt(0) || user?.email?.charAt(0) || '?').toUpperCase();
  const activeIndex = Math.max(0, environments.findIndex((e) => e.id === currentEnvironment?.id));
  const activeColor = WS_COLORS[activeIndex % WS_COLORS.length];
  const avatarBg = `linear-gradient(135deg, ${activeColor}, #6366f1)`;

  function closeMenu() {
    setOpen(false);
    setWsOpen(false);
  }

  function go(path: string) {
    closeMenu();
    navigate(path);
  }

  return (
    <div className="relative flex items-center shrink-0 bg-[#0d1117] font-manrope" style={{ padding: '14px 10px 10px', minHeight: 56 }}>
      {/* Logo */}
      <span className="shrink-0 font-black select-none" style={{ fontSize: 20, letterSpacing: '-1px' }}>
        <span className="text-[#e6edf3]">Vix</span>
        <span style={{ color: '#3b82f6' }}>uz</span>
      </span>

      {/* Title — centred */}
      <h1
        className="absolute left-1/2 -translate-x-1/2 text-[#e6edf3] font-semibold select-none whitespace-nowrap"
        style={{ fontSize: 14, letterSpacing: '-0.2px' }}
      >
        {title}
      </h1>

      {/* Right cluster */}
      <div className="flex items-center gap-2 ml-auto">
        {onAdd && (
          <button
            onClick={onAdd}
            title={addLabel}
            aria-label={addLabel}
            className="flex items-center justify-center rounded-full shrink-0 bg-[#1c2128] border border-[#30363d] text-[#7d8590] hover:border-[#3b82f6] hover:text-[#3b82f6] transition-colors"
            style={{ width: 28, height: 28 }}
          >
            <IconPlus />
          </button>
        )}

        {/* Avatar + dropdown */}
        <div className="relative">
          <button
            onClick={() => (open ? closeMenu() : setOpen(true))}
            aria-label="Profile menu"
            className="flex items-center justify-center rounded-full font-bold text-white select-none overflow-hidden"
            style={{
              width: 34,
              height: 34,
              background: avatarBg,
              border: `2px solid ${open ? '#3b82f6' : '#21262d'}`,
              fontSize: 13,
            }}
          >
            {user?.profilePictureUrl
              ? <img src={user.profilePictureUrl} alt="" className="w-full h-full object-cover" />
              : userInitial}
          </button>
          <span
            className="absolute bottom-0 right-0 rounded-full pointer-events-none"
            style={{ width: 8, height: 8, background: activeColor, border: '2px solid #0d1117' }}
          />

          {open && (
            <>
              <div className="fixed inset-0 z-[190]" onClick={closeMenu} />
              <div
                className="absolute right-0 z-[200] overflow-hidden"
                style={{
                  top: 'calc(100% + 8px)',
                  width: 220,
                  background: '#1c2128',
                  border: '1px solid #30363d',
                  borderRadius: 12,
                  boxShadow: '0 8px 32px rgba(0,0,0,.55)',
                }}
              >
                {/* User */}
                <div className="flex items-center gap-[10px] px-4 py-3 border-b border-[#21262d]">
                  <div
                    className="flex items-center justify-center rounded-full text-white font-bold shrink-0"
                    style={{ width: 30, height: 30, background: avatarBg, fontSize: 12 }}
                  >
                    {userInitial}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[14px] text-[#e6edf3] truncate">{userName}</div>
                    {user?.email && <div className="text-[11px] text-[#7d8590] truncate">{user.email}</div>}
                  </div>
                </div>

                {/* Workspace switcher */}
                {currentEnvironment && (
                  <>
                    <button
                      onClick={() => setWsOpen((v) => !v)}
                      className="w-full flex items-center gap-2 px-4 py-2 border-b border-[#21262d] hover:bg-[#21262d] transition-colors"
                    >
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: activeColor }} />
                      <span className="flex-1 text-left text-[13px] font-medium text-[#e6edf3] truncate">{currentEnvironment.name}</span>
                      <span className="text-[#7d8590] flex items-center transition-transform" style={{ transform: wsOpen ? 'rotate(-90deg)' : 'none' }}>
                        <IconCaret />
                      </span>
                    </button>
                    {wsOpen && (
                      <div className="bg-[#161b22] max-h-[180px] overflow-y-auto">
                        {environments.map((env, i) => (
                          <button
                            key={env.id}
                            onClick={() => { setCurrentEnvironmentId(env.id); closeMenu(); }}
                            className="w-full flex items-center gap-[9px] pl-6 pr-4 py-[7px] hover:bg-[#21262d] transition-colors"
                          >
                            <span className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: WS_COLORS[i % WS_COLORS.length] }} />
                            <span className="flex-1 text-left text-[12.5px] font-medium text-[#e6edf3] truncate">{env.name}</span>
                            {env.id === currentEnvironment.id && <span className="text-[#3b82f6]"><IconCheck /></span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}

                <MenuItem icon={<IconSettings />} label="Settings" onClick={() => go('/settings')} />
                <MenuItem icon={<IconAutomation />} label="Automation" onClick={() => go('/automation')} />
                <div className="h-px bg-[#21262d] my-[2px]" />
                <MenuItem icon={<IconSignOut />} label="Sign out" danger onClick={() => { closeMenu(); logout(); }} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
