/**
 * Profile avatar + menu, shared by the mobile top bar and the desktop header.
 *
 * Mobile: the menu from the Vixuz mockup (workspace list expands inline).
 * Desktop: same menu; "Switch workspace" stays one collapsed row and the
 * workspace list (with "Add workspace") opens in a side panel.
 */
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useIsPlatformAdmin } from '../../contexts/AuthContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { useTheme } from '../../hooks/useTheme';

const WS_COLORS = ['#3b82f6', '#10b981', '#eab308', '#f97316', '#ec4899', '#06b6d4', '#8b5cf6', '#ef4444'];

const svg = (children: ReactNode, size = 15, width = 1.8) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const IconSettings = () => svg(<><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></>);
const IconAutomation = () => svg(<><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></>);
const IconMoon = () => svg(<path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>);
const IconSun = () => svg(<><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></>);
const IconCatalog = () => svg(<><path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4"/><path d="M3 17l9 4 9-4"/></>);
const IconPrices = () => svg(<><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></>);
const IconSignOut = () => svg(<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>);
const IconCaret = () => svg(<polyline points="15 18 9 12 15 6"/>, 12, 2.5);
const IconCheck = () => svg(<polyline points="20 6 9 17 4 12"/>, 13, 2.5);
const IconPlus = () => svg(<><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></>, 13, 2.5);

function MenuItem({ icon, label, danger, onClick }: { icon: ReactNode; label: string; danger?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-[10px] px-4 py-[10px] text-[13px] text-left hover:bg-[var(--vx-border)] transition-colors"
      style={{ color: danger ? 'var(--vx-red)' : 'var(--vx-text)' }}
    >
      {icon}
      {label}
    </button>
  );
}

export default function ProfileMenu({ variant = 'mobile' }: { variant?: 'mobile' | 'desktop' }) {
  const desktop = variant === 'desktop';
  const { user, logout } = useAuth();
  const { currentEnvironment, environments, setCurrentEnvironmentId } = useEnvironment();
  const navigate = useNavigate();
  const isAdmin = useIsPlatformAdmin();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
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
    <div className="relative">
      <button
        onClick={() => (open ? closeMenu() : setOpen(true))}
        aria-label="Profile menu"
        className="flex items-center justify-center rounded-full font-bold text-white select-none overflow-hidden"
        style={{
          width: 34,
          height: 34,
          background: avatarBg,
          border: `2px solid ${open ? 'var(--vx-accent)' : 'var(--vx-border)'}`,
          fontSize: 13,
        }}
      >
        {user?.profilePictureUrl
          ? <img src={user.profilePictureUrl} alt="" className="w-full h-full object-cover" />
          : userInitial}
      </button>
      <span
        className="absolute bottom-0 right-0 rounded-full pointer-events-none"
        style={{ width: 8, height: 8, background: activeColor, border: '2px solid var(--vx-bg)' }}
      />

      {open && (
        <>
          <div className="fixed inset-0 z-[190]" onClick={closeMenu} />
          <div
            className={`absolute right-0 z-[200] ${desktop ? '' : 'overflow-hidden'}`}
            style={{
              top: 'calc(100% + 8px)',
              width: 220,
              background: 'var(--dark-neutral-surface)',
              border: '1px solid var(--dark-neutral-border)',
              borderRadius: 12,
              boxShadow: '0 8px 32px rgba(0,0,0,.55)',
            }}
          >
            {/* User */}
            <div className="flex items-center gap-[10px] px-4 py-3 border-b border-[var(--vx-border)]">
              <div
                className="flex items-center justify-center rounded-full text-white font-bold shrink-0"
                style={{ width: 30, height: 30, background: avatarBg, fontSize: 12 }}
              >
                {userInitial}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[14px] text-[var(--vx-text)] truncate">{userName}</div>
                {user?.email && <div className="text-[11px] text-[var(--vx-muted)] truncate">{user.email}</div>}
              </div>
            </div>

{desktop ? (
<>
            {/* Workspace switcher — desktop: collapsed row, list opens in a side panel */}
            {currentEnvironment && (
              <div className="relative border-b border-[var(--vx-border)]" onMouseLeave={() => setWsOpen(false)}>
                <button
                  onClick={() => setWsOpen((v) => !v)}
                  onMouseEnter={() => setWsOpen(true)}
                  aria-expanded={wsOpen}
                  className="w-full flex items-center gap-2 px-4 py-[9px] hover:bg-[var(--vx-border)] transition-colors"
                  style={wsOpen ? { background: 'var(--vx-border)' } : undefined}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: activeColor }} />
                  <span className="flex-1 min-w-0 text-left">
                    <span className="block text-[10px] uppercase tracking-[.6px] text-[var(--vx-muted)]">Switch workspace</span>
                    <span className="block text-[13px] font-medium text-[var(--vx-text)] truncate">{currentEnvironment.name}</span>
                  </span>
                  <span className="text-[var(--vx-muted)] flex items-center" style={{ transform: 'rotate(180deg)' }}><IconCaret /></span>
                </button>
                {wsOpen && (
                  <div
                    className="absolute top-0 z-[210] overflow-hidden"
                    style={{
                      right: 'calc(100% + 6px)',
                      width: 230,
                      background: 'var(--vx-surface2)',
                      border: '1px solid var(--vx-border2)',
                      borderRadius: 12,
                      boxShadow: '0 8px 32px rgba(0,0,0,.55)',
                    }}
                  >
                    <div className="px-4 pt-3 pb-1 text-[10px] uppercase tracking-[.6px] text-[var(--vx-muted)]">Workspaces</div>
                    <div className="max-h-[260px] overflow-y-auto pb-1">
                      {environments.map((env, i) => {
                        // Same rule as the former desktop menu
                        const locked = env.type === 'PROFESSIONAL' && i > 2;
                        return (
                          <button
                            key={env.id}
                            disabled={locked}
                            title={locked ? 'Professional workspace is locked for now' : undefined}
                            onClick={() => { setCurrentEnvironmentId(env.id); closeMenu(); }}
                            className="w-full flex items-center gap-[9px] px-4 py-[8px] hover:bg-[var(--vx-border)] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <span className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: WS_COLORS[i % WS_COLORS.length] }} />
                            <span className="flex-1 min-w-0 text-left">
                              <span className="block text-[12.5px] font-medium text-[var(--vx-text)] truncate">{env.name}</span>
                              <span className="block text-[10px] text-[var(--vx-muted)] capitalize">{env.type.toLowerCase()}</span>
                            </span>
                            {env.id === currentEnvironment.id && <span className="text-[var(--vx-accent)]"><IconCheck /></span>}
                          </button>
                        );
                      })}
                    </div>
                    <div className="h-px bg-[var(--vx-border)]" />
                    <MenuItem icon={<IconPlus />} label="Add workspace" onClick={() => go('/settings?tab=Workspaces')} />
                  </div>
                )}
              </div>
            )}

</>
) : (
<>
            {/* Workspace switcher */}
            {currentEnvironment && (
              <>
                <button
                  onClick={() => setWsOpen((v) => !v)}
                  className="w-full flex items-center gap-2 px-4 py-2 border-b border-[var(--vx-border)] hover:bg-[var(--vx-border)] transition-colors"
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: activeColor }} />
                  <span className="flex-1 text-left text-[13px] font-medium text-[var(--vx-text)] truncate">{currentEnvironment.name}</span>
                  <span className="text-[var(--vx-muted)] flex items-center transition-transform" style={{ transform: wsOpen ? 'rotate(-90deg)' : 'none' }}>
                    <IconCaret />
                  </span>
                </button>
                {wsOpen && (
                  <div className="bg-[var(--vx-surface)] max-h-[180px] overflow-y-auto">
                    {environments.map((env, i) => (
                      <button
                        key={env.id}
                        onClick={() => { setCurrentEnvironmentId(env.id); closeMenu(); }}
                        className="w-full flex items-center gap-[9px] pl-6 pr-4 py-[7px] hover:bg-[var(--vx-border)] transition-colors"
                      >
                        <span className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: WS_COLORS[i % WS_COLORS.length] }} />
                        <span className="flex-1 text-left text-[12.5px] font-medium text-[var(--vx-text)] truncate">{env.name}</span>
                        {env.id === currentEnvironment.id && <span className="text-[var(--vx-accent)]"><IconCheck /></span>}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

</>
)}
            <MenuItem icon={<IconPrices />} label="Prices" onClick={() => go('/prices')} />
            <MenuItem icon={<IconSettings />} label="Settings" onClick={() => go('/settings')} />
            <MenuItem icon={<IconAutomation />} label="Automation" onClick={() => go('/automation')} />
            {isAdmin && <MenuItem icon={<IconCatalog />} label="Admin" onClick={() => go('/admin/catalog')} />}
            <button
              onClick={toggleTheme}
              role="switch"
              aria-checked={isDark}
              className="w-full flex items-center gap-[10px] px-4 py-[10px] text-[13px] text-left hover:bg-[var(--vx-border)] transition-colors"
              style={{ color: 'var(--vx-text)' }}
            >
              {isDark ? <IconMoon /> : <IconSun />}
              <span className="flex-1">{isDark ? 'Dark mode' : 'Light mode'}</span>
              <span
                className="inline-flex items-center shrink-0 rounded-full transition-colors"
                style={{ width: 34, height: 20, padding: 2, background: isDark ? 'var(--vx-accent)' : '#9ca3af' }}
              >
                <span
                  className="block rounded-full bg-white transition-transform"
                  style={{ width: 16, height: 16, transform: isDark ? 'translateX(14px)' : 'translateX(0)' }}
                />
              </span>
            </button>
            <div className="h-px bg-[var(--vx-border)] my-[2px]" />
            <MenuItem icon={<IconSignOut />} label="Sign out" danger onClick={() => { closeMenu(); logout(); }} />
          </div>
        </>
      )}
    </div>
  );
}
