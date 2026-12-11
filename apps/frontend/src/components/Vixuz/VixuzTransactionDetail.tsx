import React, { useState } from 'react';

export interface TransactionDetailData {
  id: string;
  title: string;
  meta?: string;
  amount: string;
  isCredit?: boolean;
  date?: string;
  merchantDisplay?: string;
  merchantPrimaryColor?: string;
  merchantSecondaryColor?: string;
  category?: string;
  categoryEmoji?: string;
  account?: string;
  accountEmoji?: string;
  tags?: string[];
  goal?: string;
  goalEmoji?: string;
  notes?: string;
  similar?: { name: string; date: string; amount: string; emoji?: string }[];
}

interface VixuzTransactionDetailProps {
  open: boolean;
  data: TransactionDetailData | null;
  onClose: () => void;
  onEditMerchant?: () => void;
  zIndex?: number;
  /** Show only stored data: hides the not-yet-wired actions (tags, goals, notes, edit). */
  readOnly?: boolean;
}

const AVAILABLE_TAGS = [
  { label: 'Reimbursable', color: '#22c55e' },
  { label: 'Personal',     color: '#f97316' },
  { label: 'Work',         color: '#818cf8' },
  { label: 'Vacation',     color: '#d29922' },
];

export default function VixuzTransactionDetail({
  open,
  data,
  onClose,
  onEditMerchant,
  zIndex = 150,
  readOnly = false,
}: VixuzTransactionDetailProps) {
  const [notes, setNotes] = useState('');
  const [activeTags, setActiveTags] = useState<Set<string>>(new Set());

  if (!data) return null;

  const toggleTag = (label: string) => {
    setActiveTags((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const prim = data.merchantPrimaryColor ?? '#3b82f6';
  const sec  = data.merchantSecondaryColor ?? '#6366f1';
  const displayText = data.merchantDisplay ?? (data.title.charAt(0).toUpperCase());

  return (
    <>
      <style>{`
        @keyframes vixSlideUp {
          from { transform: translateY(60px); opacity: .5; }
          to   { transform: translateY(0);    opacity: 1;  }
        }
      `}</style>
      {/* Backdrop */}
      <div
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex,
          background: open ? 'rgba(0,0,0,.5)' : 'transparent',
          display: 'flex',
          alignItems: 'flex-end',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'background .2s',
        }}
      >
        {/* Sheet */}
        <div
          style={{
            width: '100%',
            maxWidth: 390,
            margin: '0 auto',
            background: '#1c2128',
            borderRadius: '20px 20px 0 0',
            borderTop: '1px solid #30363d',
            maxHeight: '80dvh',
            overflowY: 'auto',
            fontFamily: 'Manrope, sans-serif',
            color: '#e6edf3',
            animation: open ? 'vixSlideUp .22s cubic-bezier(.22,.61,.36,1)' : 'none',
            transform: open ? 'translateY(0)' : 'translateY(100%)',
            transition: open ? 'none' : 'transform .2s ease-in',
            /* push above bottom nav */
            paddingBottom: 'calc(60px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          {/* Handle */}
          <div style={{ width: 36, height: 4, background: '#30363d', borderRadius: 2, margin: '10px auto 0' }} />

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px 10px' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{data.title}</div>
              {data.meta && <div style={{ fontSize: 11, color: '#7d8590', marginTop: 2 }}>{data.meta}</div>}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
{!readOnly && (<>
              {/* Download */}
              <button style={actionBtnStyle}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
              </button>
              {/* Edit */}
              <button style={actionBtnStyle}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                  <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
</>)}
              {/* Close */}
              <button style={actionBtnStyle} onClick={onClose}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>

{!readOnly && (<>
          {/* Edit merchant row */}
          <div
            onClick={onEditMerchant}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: '4px 16px 8px', padding: '6px 10px', cursor: 'pointer', background: '#1c2128', border: '1px solid #30363d', borderRadius: 8, width: 'fit-content' }}
          >
            <div style={{
              width: 26, height: 26, borderRadius: 7,
              background: `linear-gradient(135deg,${prim},${sec})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 8, fontWeight: 900, color: '#fff', letterSpacing: '-.3px', flexShrink: 0,
            }}>
              {displayText}
            </div>
            <div style={{ fontSize: 12, color: '#e6edf3', fontWeight: 600 }}>Edit merchant</div>
            <svg viewBox="0 0 24 24" fill="none" stroke="#e6edf3" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 10, height: 10 }}>
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </div>

</>)}
          {/* Amount row */}
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '0 16px 12px' }}>
            <div style={{
              fontSize: 28, fontWeight: 700,
              color: data.isCredit ? '#3fb950' : '#f85149',
              fontVariantNumeric: 'tabular-nums',
            }}>
              {data.isCredit ? '+' : ''}{data.amount}
            </div>
            {data.date && <div style={{ fontSize: 12, color: '#7d8590' }}>{data.date}</div>}
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px' }} />

{!readOnly && (<>
          {/* Tags */}
          <div style={{ padding: '12px 16px' }}>
            <div style={sectionLabelStyle}>Tags</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {AVAILABLE_TAGS.map((t) => {
                const isActive = activeTags.has(t.label);
                return (
                  <button
                    key={t.label}
                    onClick={() => toggleTag(t.label)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 4,
                      padding: '4px 10px', borderRadius: 999,
                      fontSize: 11.5, fontWeight: isActive ? 600 : 500,
                      background: isActive ? 'rgba(59,130,246,.12)' : '#161b22',
                      border: `1px solid ${isActive ? '#3b82f6' : '#30363d'}`,
                      color: '#e6edf3', cursor: 'pointer',
                    }}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: t.color, flexShrink: 0 }} />
                    {t.label}
                  </button>
                );
              })}
              <button style={addTagBtnStyle}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 11, height: 11 }}>
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Add tag
              </button>
            </div>
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px' }} />

          {/* Goals */}
          <div style={{ padding: '12px 16px' }}>
            <div style={sectionLabelStyle}>Goals</div>
            {data.goal ? (
              <div style={infoRowStyle}>
                <span style={{ fontSize: 18 }}>{data.goalEmoji ?? '🎯'}</span>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{data.goal}</span>
                <span style={{ fontSize: 11.5, color: '#3b82f6', cursor: 'pointer' }}>Remove</span>
              </div>
            ) : null}
            <div style={{ marginTop: 6 }}>
              <button style={addTagBtnStyle}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 11, height: 11 }}>
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Link to goal
              </button>
            </div>
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px' }} />

</>)}
          {/* Category */}
          <div style={{ padding: '12px 16px' }}>
            <div style={sectionLabelStyle}>Category</div>
            <div style={infoRowStyle}>
              <span style={{ fontSize: 18 }}>{data.categoryEmoji ?? '📦'}</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{data.category ?? 'Uncategorized'}</span>
              {!readOnly && <span style={{ fontSize: 11.5, color: '#3b82f6', cursor: 'pointer' }}>Change</span>}
            </div>
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px' }} />

          {/* Account */}
          <div style={{ padding: '12px 16px' }}>
            <div style={sectionLabelStyle}>Account</div>
            <div style={infoRowStyle}>
              <span style={{ fontSize: 18 }}>{data.accountEmoji ?? '🏦'}</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{data.account ?? 'Unknown'}</span>
              {!readOnly && <span style={{ fontSize: 11.5, color: '#3b82f6', cursor: 'pointer' }}>Change</span>}
            </div>
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px' }} />

{!readOnly && (<>
          {/* Notes */}
          <div style={{ padding: '12px 16px' }}>
            <div style={sectionLabelStyle}>Notes</div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add details about this transaction…"
              rows={2}
              style={{
                width: '100%',
                background: '#161b22',
                border: '1px solid #21262d',
                borderRadius: 6,
                padding: '10px 12px',
                color: '#e6edf3',
                fontSize: 13,
                fontFamily: 'Manrope, sans-serif',
                resize: 'none',
                outline: 'none',
                minHeight: 60,
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px' }} />

</>)}
          {/* Similar Transactions */}
          {data.similar && data.similar.length > 0 && (
            <div style={{ padding: '12px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={sectionLabelStyle}>Similar Transactions</div>
                <span style={{ fontSize: 11, color: '#3b82f6', cursor: 'pointer' }}>See all</span>
              </div>
              {data.similar.map((s, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 7,
                    padding: '7px 0',
                    borderBottom: i < data.similar!.length - 1 ? '1px solid #21262d' : 'none',
                  }}
                >
                  <div style={{
                    fontSize: 14, width: 26, height: 26, background: '#161b22', borderRadius: 7,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    {s.emoji ?? '🛒'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 500 }}>{s.name}</div>
                    <div style={{ fontSize: 10.5, color: '#7d8590' }}>{s.date}</div>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#f85149', fontVariantNumeric: 'tabular-nums' }}>
                    {s.amount}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ height: 24 }} />
        </div>
      </div>
    </>
  );
}

const actionBtnStyle: React.CSSProperties = {
  width: 30, height: 30, borderRadius: '50%',
  background: '#21262d', border: 'none', color: '#7d8590',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer',
};

const sectionLabelStyle: React.CSSProperties = {
  fontSize: 10, fontWeight: 600, color: '#7d8590',
  textTransform: 'uppercase', letterSpacing: '.7px', marginBottom: 8,
};

const infoRowStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 10,
  padding: '8px 10px', borderRadius: 6,
  background: '#161b22', cursor: 'pointer',
};

const addTagBtnStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 4,
  padding: '4px 10px', borderRadius: 999,
  fontSize: 11.5, color: '#7d8590',
  background: 'none', border: '1px dashed #30363d',
  cursor: 'pointer',
};
