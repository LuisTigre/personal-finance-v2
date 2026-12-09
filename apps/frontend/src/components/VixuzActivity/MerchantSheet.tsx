/**
 * Edit Merchant sheet — same markup and classes as the mockup's #merchantSheet.
 *
 * DEMO ONLY: there is no merchant table or API yet. The fields start from the
 * transaction's merchant and its tile, the preview updates live, and
 * "Save changes" just closes the sheet; nothing is stored.
 *
 * Desktop: given the clicked element's rect it opens as a popover next to it
 * instead of a bottom sheet (mobile keeps the sheet).
 */
import { useEffect, useState, type CSSProperties } from 'react';

const POPOVER_WIDTH = 360;

function hex6(color: string, fallback: string) {
  const c = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  return fallback;
}

interface MerchantSheetProps {
  name: string;
  initial: string;
  bg: string;
  fg: string;
  onClose: () => void;
  /** Element that opened it; on desktop the editor is placed next to it. */
  anchor?: DOMRect | null;
}

export default function MerchantSheet({ name: initialName, initial, bg, fg, onClose, anchor }: MerchantSheetProps) {
  const popover = Boolean(anchor) && window.matchMedia('(min-width: 768px)').matches;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  let popoverStyle: CSSProperties | undefined;
  if (popover && anchor) {
    // Below the anchor, kept inside the window; above it if there is more room there.
    // Starts at the anchor's left edge when it fits, else ends at its right edge.
    const fitsRight = anchor.left + POPOVER_WIDTH <= window.innerWidth - 8;
    const left = Math.min(Math.max(8, fitsRight ? anchor.left : anchor.right - POPOVER_WIDTH), window.innerWidth - POPOVER_WIDTH - 8);
    const below = window.innerHeight - anchor.bottom - 16;
    const above = anchor.top - 16;
    popoverStyle = below >= 420 || below >= above
      ? { position: 'fixed', left, top: anchor.bottom + 8, width: POPOVER_WIDTH, maxHeight: below }
      : { position: 'fixed', left, bottom: window.innerHeight - anchor.top + 8, width: POPOVER_WIDTH, maxHeight: above };
  }
  const primaryStart = hex6(bg, '#3b82f6');
  const fgHex = hex6(fg, '#ffffff');
  const [name, setName] = useState(initialName);
  const [display, setDisplay] = useState(initial.length > 1 ? initial : '');
  const [primary, setPrimary] = useState(primaryStart);
  const [secondary, setSecondary] = useState(fgHex.toLowerCase() === '#ffffff' ? primaryStart : fgHex);

  const label = display || name.charAt(0).toUpperCase() || '?';

  return (
    <div
      className={popover ? 'merchant-popover-backdrop' : 'sheet-backdrop open'}
      style={{ zIndex: 300 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={popover ? 'sheet merchant-popover' : 'sheet'} style={popover ? popoverStyle : { maxHeight: '80dvh' }}>
        {!popover && <div className="sheet-handle" />}
        <div className="sheet-header">
          <div className="sheet-title">Edit Merchant</div>
          <div className="sheet-actions">
            <button className="sheet-action" onClick={onClose}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
        <div className="sheet-sep" />
        <div className="merchant-sheet-preview">
          <div className="merchant-preview-icon" style={{ background: `linear-gradient(135deg,${primary},${secondary})` }}>{label}</div>
          <div>
            <div className="merchant-preview-name">{name}</div>
            <div className="merchant-preview-sub">Preview</div>
          </div>
        </div>
        <div className="sheet-sep" style={{ marginBottom: 14 }} />
        <div className="merchant-field-row">
          <div className="merchant-field-label">Name <span style={{ color: 'var(--red)', fontSize: 9 }}>*</span></div>
          <input className="merchant-field-input" type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="merchant-field-row">
          <div className="merchant-field-label">Display <span style={{ color: 'var(--text-dim)', fontSize: 9, fontWeight: 400 }}>optional &middot; max 4 chars</span></div>
          <input
            className="merchant-field-input"
            type="text"
            maxLength={4}
            value={display}
            onChange={(e) => setDisplay(e.target.value)}
            placeholder="Leave blank to use 1st letter"
            style={{ fontWeight: 700, fontSize: 16, letterSpacing: '-.5px' }}
          />
        </div>
        <div style={{ padding: '0 16px', marginBottom: 8 }}><div className="merchant-field-label">Colors</div></div>
        <div className="merchant-color-row">
          <label className="merchant-color-swatch">
            <input type="color" value={primary} style={{ display: 'none' }} onChange={(e) => setPrimary(e.target.value)} />
            <div className="color-dot" style={{ background: primary }} />
            <span className="color-dot-label">Primary</span>
          </label>
          <label className="merchant-color-swatch">
            <input type="color" value={secondary} style={{ display: 'none' }} onChange={(e) => setSecondary(e.target.value)} />
            <div className="color-dot" style={{ background: secondary }} />
            <span className="color-dot-label">Secondary</span>
          </label>
        </div>
        <div style={{ padding: '0 16px', marginBottom: 8 }}><div className="merchant-field-label">Logo</div></div>
        <div className="merchant-logo-row">
          <div className="merchant-logo-btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Upload logo</div>
          <div className="merchant-logo-btn" style={{ flex: '0 0 auto', padding: '10px 16px' }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> Search</div>
        </div>
        <button className="merchant-save-btn" onClick={onClose}>Save changes</button>
        <div style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-dim)', marginTop: 8 }}>Demo — merchants are not saved yet</div>
        <div className="sheet-bottom-pad" />
      </div>
    </div>
  );
}
