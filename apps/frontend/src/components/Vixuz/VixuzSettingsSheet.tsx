import React, { useState } from 'react';

type SettingsTab = 'account' | 'notifications' | 'automation';

interface VixuzSettingsSheetProps {
  open: boolean;
  onClose: () => void;
  initialTab?: SettingsTab;
  zIndex?: number;
  userName?: string;
  userEmail?: string;
  userInitial?: string;
}

export default function VixuzSettingsSheet({
  open,
  onClose,
  initialTab = 'account',
  zIndex = 160,
  userName = 'Luís',
  userEmail = 'luis@email.com',
  userInitial = 'L',
}: VixuzSettingsSheetProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [storeName, setStoreName] = useState('Vixuz');

  return (
    <>
      <style>{`
        @keyframes vixSettingsUp {
          from { transform: translateY(60px); opacity: .5; }
          to   { transform: translateY(0);    opacity: 1; }
        }
      `}</style>
      <div
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        style={{
          position: 'fixed', inset: 0, zIndex,
          background: open ? 'rgba(0,0,0,.5)' : 'transparent',
          display: 'flex', alignItems: 'flex-end',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'background .2s',
        }}
      >
        <div
          style={{
            width: '100%', maxWidth: 390, margin: '0 auto',
            background: '#1c2128',
            borderRadius: '20px 20px 0 0',
            borderTop: '1px solid #30363d',
            maxHeight: '88dvh', overflowY: 'auto',
            fontFamily: 'Manrope, sans-serif', color: '#e6edf3',
            animation: open ? 'vixSettingsUp .22s cubic-bezier(.22,.61,.36,1)' : 'none',
            transform: open ? 'translateY(0)' : 'translateY(100%)',
            transition: open ? 'none' : 'transform .2s ease-in',
            paddingBottom: 'calc(60px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div style={{ width: 36, height: 4, background: '#30363d', borderRadius: 2, margin: '10px auto 0' }} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px 10px' }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Settings</div>
            <button onClick={onClose} style={closeBtn}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 4, padding: '0 16px 12px', overflowX: 'auto' }}>
            {(['account', 'notifications', 'automation'] as SettingsTab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  flexShrink: 0, padding: '6px 14px', borderRadius: 999,
                  fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  background: tab === t ? '#3b82f6' : '#161b22',
                  border: `1px solid ${tab === t ? '#3b82f6' : '#30363d'}`,
                  color: tab === t ? '#fff' : '#7d8590',
                  textTransform: 'capitalize',
                }}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          {/* Account tab */}
          {tab === 'account' && (
            <div style={{ padding: '0 16px' }}>
              {/* Profile */}
              <div style={sectionLabel}>Profile</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#161b22', border: '1px solid #21262d', borderRadius: 10, padding: 14, marginBottom: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg,#3b82f6,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                  {userInitial}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{userName}</div>
                  <div style={{ fontSize: 11.5, color: '#7d8590', marginTop: 2 }}>{userEmail}</div>
                </div>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: '#1c2128', border: '1px solid #30363d', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7d8590', cursor: 'pointer' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </div>
              </div>
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, color: '#7d8590', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '.5px' }}>Store name</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#1c2128', border: '1px solid #30363d', borderRadius: 6, padding: '8px 10px' }}>
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: '#e6edf3', fontSize: 13, fontFamily: 'Manrope, sans-serif' }}
                    placeholder="Your store name…"
                  />
                </div>
              </div>

              {/* Workspaces */}
              <div style={{ ...sectionLabel, paddingTop: 14 }}>Workspaces</div>
              {/* Personal — active */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#161b22', border: '1px solid #3b82f6', borderRadius: 10, padding: '12px 14px', marginBottom: 8 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#3b82f6,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, color: '#fff', flexShrink: 0 }}>L</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>Personal</div>
                  <div style={{ fontSize: 10.5, color: '#7d8590', marginTop: 2 }}>Personal · Owner</div>
                </div>
                <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: 'rgba(59,130,246,.12)', color: '#3b82f6', textTransform: 'uppercase', letterSpacing: '.4px', flexShrink: 0 }}>Active</span>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {[editIcon, membersIcon].map((icon, i) => (
                    <div key={i} style={{ width: 28, height: 28, borderRadius: 8, background: '#1c2128', border: '1px solid #21262d', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7d8590', cursor: 'pointer' }}>
                      {icon}
                    </div>
                  ))}
                </div>
              </div>
              {/* Negócio */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#161b22', border: '1px solid #21262d', borderRadius: 10, padding: '12px 14px', marginBottom: 8 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#10b981,#059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, color: '#fff', flexShrink: 0 }}>N</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Negócio</div>
                  <div style={{ fontSize: 10.5, color: '#7d8590', marginTop: 2 }}>Shared · Admin</div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {[editIcon, membersIcon].map((icon, i) => (
                    <div key={i} style={{ width: 28, height: 28, borderRadius: 8, background: '#1c2128', border: '1px solid #21262d', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7d8590', cursor: 'pointer' }}>
                      {icon}
                    </div>
                  ))}
                  <div style={{ width: 28, height: 28, borderRadius: 8, background: '#1c2128', border: '1px solid #21262d', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f85149', cursor: 'pointer' }}>
                    {trashIcon}
                  </div>
                </div>
              </div>
              <button style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', padding: 11, background: 'none', border: '1px dashed #30363d', borderRadius: 10, color: '#3b82f6', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 4 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Add workspace
              </button>

              {/* Subscription */}
              <div style={{ ...sectionLabel, paddingTop: 16 }}>Subscription</div>
              <div style={{ background: '#161b22', border: '1px solid #21262d', borderRadius: 10, padding: 16, marginBottom: 12 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10, fontWeight: 700, color: '#7d8590', textTransform: 'uppercase', letterSpacing: '.6px', background: '#1c2128', border: '1px solid #30363d', padding: '3px 10px', borderRadius: 999, marginBottom: 10 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3fb950', display: 'inline-block' }} />
                  Current plan
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-.5px', marginBottom: 6 }}>Free Explorer</div>
                <div style={{ fontSize: 13, color: '#7d8590', lineHeight: 1.5, marginBottom: 16 }}>
                  You're on the free plan. Upgrade to <strong style={{ color: '#e6edf3' }}>Pro</strong> for unlimited shared workspaces and advanced AI insights.
                </div>
                <button style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: 13, borderRadius: 8, background: '#3b82f6', border: 'none', color: '#fff', fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.4px', cursor: 'pointer', marginBottom: 8 }}>
                  Upgrade to Pro
                </button>
                <button style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: 13, borderRadius: 8, background: '#1c2128', border: '1px solid #30363d', color: '#7d8590', fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.4px', cursor: 'pointer' }}>
                  Manage Billing
                </button>
              </div>

              {/* Danger zone */}
              <div style={{ background: 'rgba(248,81,73,.07)', border: '1px solid rgba(248,81,73,.25)', borderRadius: 10, padding: 14, marginBottom: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, fontWeight: 700, color: '#f85149', textTransform: 'uppercase', letterSpacing: '.6px', marginBottom: 10 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                  Danger zone
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px', borderRadius: 8, background: 'rgba(248,81,73,.10)', border: '1px solid rgba(248,81,73,.3)', color: '#f85149', fontSize: 13, fontWeight: 500, cursor: 'pointer', width: 'fit-content' }}>
                  {trashIcon}
                  Delete my account
                </div>
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div style={{ padding: '8px 16px', color: '#7d8590', fontSize: 13 }}>
              Notification settings coming soon.
            </div>
          )}

          {tab === 'automation' && (
            <div style={{ padding: '8px 16px', color: '#7d8590', fontSize: 13 }}>
              Automation settings coming soon.
            </div>
          )}

          <div style={{ height: 24 }} />
        </div>
      </div>
    </>
  );
}

const sectionLabel: React.CSSProperties = {
  fontSize: 10, fontWeight: 600, color: '#7d8590',
  textTransform: 'uppercase', letterSpacing: '.7px',
  paddingBottom: 8,
};

const closeBtn: React.CSSProperties = {
  width: 30, height: 30, borderRadius: '50%',
  background: '#21262d', border: 'none', color: '#7d8590',
  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
};

const editIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
);

const membersIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
    <circle cx="8.5" cy="7" r="4"/>
    <line x1="20" y1="8" x2="20" y2="14"/>
    <line x1="23" y1="11" x2="17" y2="11"/>
  </svg>
);

const trashIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/>
    <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
    <path d="M10 11v6M14 11v6"/>
  </svg>
);
