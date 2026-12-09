/**
 * Detail bottom sheet — same markup and classes as the mockup's #sheet.
 * Real data: title, meta, amount, date, category, account, similar transactions.
 * Still as in the mockup (API not wired yet): merchant row, tags, goal, notes,
 * download / edit buttons.
 */
import { useState } from 'react';
import { chipLabel, merchantTile, money } from './format';

export interface DetailData {
  title: string;
  meta: string;
  amount: number;
  currency: string;
  isCredit: boolean;
  date: string;
  category?: string;
  categoryEmoji?: string;
  account?: string;
  merchant: string;
  similar: Array<{ id: string; name: string; date: string; amount: number; currency: string; emoji?: string }>;
}

const MOCK_TAGS = [
  { label: 'Reimbursable', color: '#22c55e' },
  { label: 'Personal', color: '#f97316' },
  { label: 'Work', color: '#818cf8' },
  { label: 'Vacation', color: '#d29922' },
];

const icon = (children: React.ReactNode, width = 2) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const Plus = ({ w = 2 }: { w?: number }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" width="11" height="11"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
);

export default function DetailSheet({ data, onClose }: { data: DetailData | null; onClose: () => void }) {
  const [activeTags, setActiveTags] = useState<Set<string>>(new Set(['Reimbursable']));
  if (!data) return null;
  const tile = merchantTile(data.merchant, data.account);

  function toggleTag(label: string) {
    setActiveTags((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label); else next.add(label);
      return next;
    });
  }

  return (
    <div className="sheet-backdrop open" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div>
            <div className="sheet-title">{data.title}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{data.meta}</div>
          </div>
          <div className="sheet-actions">
            <button className="sheet-action">{icon(<><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></>)}</button>
            <button className="sheet-action">{icon(<><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></>)}</button>
            <button className="sheet-action" onClick={onClose}>{icon(<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>, 2.5)}</button>
          </div>
        </div>

        {/* Merchant row (merchant editor not wired yet) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 16px 8px', cursor: 'pointer' }}>
          <div style={{ width: 26, height: 26, borderRadius: 7, background: tile.bg, color: tile.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, flexShrink: 0 }}>
            {tile.initial}
          </div>
          <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 500 }}>Edit merchant</div>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent)' }}><polyline points="9 18 15 12 9 6"/></svg>
        </div>

        <div className="sheet-amount-row">
          <div className={`sheet-amount ${data.isCredit ? 'credit' : 'debit'}`}>{data.isCredit ? '+' : ''}{money(data.amount, data.currency)}</div>
          <div className="sheet-date">{data.date}</div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section">
          <div className="sheet-section-label">Tags</div>
          <div className="tags-list">
            {MOCK_TAGS.map((t) => (
              <div key={t.label} className={`tag-chip${activeTags.has(t.label) ? ' active selected-tag' : ''}`} onClick={() => toggleTag(t.label)}>
                <span className="tag-dot" style={{ background: t.color }} /> {t.label}
              </div>
            ))}
            <button className="add-tag-btn"><Plus /> Add tag</button>
          </div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section">
          <div className="sheet-section-label">Goals</div>
          <div className="goal-row"><div className="goal-emoji">🎯</div><div className="goal-label">House Rent</div><div className="goal-change">Remove</div></div>
          <div style={{ marginTop: 6 }}><button className="add-tag-btn" style={{ borderRadius: 6, padding: '5px 10px' }}><Plus w={2.5} /> Link to goal</button></div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section">
          <div className="sheet-section-label">Category</div>
          <div className="goal-row"><div className="goal-emoji">{data.categoryEmoji || '🏷️'}</div><div className="goal-label">{chipLabel(data.category)}</div><div className="goal-change">Change</div></div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section">
          <div className="sheet-section-label">Account</div>
          <div className="goal-row"><div className="goal-emoji">🏦</div><div className="goal-label">{data.account || '—'}</div><div className="goal-change">Change</div></div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section">
          <div className="sheet-section-label">Notes</div>
          <textarea className="notes-area" placeholder="Add details about this transaction…" rows={2} />
        </div>

        {data.similar.length > 0 && (
          <>
            <div className="sheet-sep" />
            <div className="sheet-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div className="sheet-section-label" style={{ marginBottom: 0 }}>Similar Transactions</div>
                <span style={{ fontSize: 11, color: 'var(--accent)', cursor: 'pointer' }}>See all</span>
              </div>
              {data.similar.map((s) => (
                <div key={s.id} className="similar-row">
                  <div className="similar-icon">{s.emoji || '🧾'}</div>
                  <div className="similar-info"><div className="similar-name">{s.name}</div><div className="similar-date">{s.date}</div></div>
                  <div className="similar-amount">{money(s.amount, s.currency)}</div>
                </div>
              ))}
            </div>
          </>
        )}
        <div className="sheet-bottom-pad" />
      </div>
    </div>
  );
}
