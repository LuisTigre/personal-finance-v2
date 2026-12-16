/**
 * Edit Merchant sheet — same markup and classes as the mockup's #merchantSheet.
 *
 * Saving updates the transaction merchant, its store link, and the store colors.
 *
 * Desktop: given the clicked element's rect it opens as a popover next to it
 * instead of a bottom sheet (mobile keeps the sheet).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import WebLogo from '../WebLogo';
import { textFromClipboardEvent } from '../../lib/clipboardText';
import LinkClipboardButtons from '../Shared/LinkClipboardButtons';
import ReportProblemSheet from '../Catalog/ReportProblemSheet';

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
  /** Persists the merchant name, acronym, logo, and colors on the store. */
  onSave?: (name: string, acronym: string, logoUrl: string, primaryColor: string, secondaryColor: string) => Promise<void>;
  /** Existing web image link, if the store already has one. */
  logoUrl?: string;
  /** Element that opened it; on desktop the editor is placed next to it. */
  anchor?: DOMRect | null;
  /** Merchant as the bank or receipt gave it, shown read-only. */
  original?: string;
  /** Verified store and the user is not an admin: only the name can change here. */
  locked?: boolean;
  /** The store is verified by an admin. */
  verified?: boolean;
  /** Admins only: verifies (locks) or unverifies the store for every user. */
  onVerify?: (verified: boolean) => Promise<void>;
  /** Store in the shared catalogue; with it a locked merchant can be reported to an admin. */
  storeId?: string;
}

export default function MerchantSheet({ name: initialName, initial, bg, fg, onClose, onSave, anchor, logoUrl: initialLogo = '', original, locked = false, verified = false, onVerify, storeId }: MerchantSheetProps) {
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
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [display, setDisplay] = useState(initial.length > 1 ? initial : '');
  const [logo, setLogo] = useState(initialLogo);
  const [primary, setPrimary] = useState(primaryStart);
  const [secondary, setSecondary] = useState(fgHex.toLowerCase() === '#ffffff' ? primaryStart : fgHex);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [verifying, setVerifying] = useState(false);
  const [typeLogo, setTypeLogo] = useState(false);
  const [reporting, setReporting] = useState(false);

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
          <div className="merchant-preview-icon" style={{ background: primary, color: secondary, fontSize: label.length > 3 ? 11 : label.length > 1 ? 14 : 16, overflow: 'hidden' }}>
            <WebLogo src={logo} fallback={label} />
          </div>
          <div>
            <div className="merchant-preview-name">{name}</div>
            <div className="merchant-preview-sub">{verified ? 'Verified merchant' : 'Preview'}</div>
          </div>
        </div>
        <div className="sheet-sep" style={{ marginBottom: 14 }} />
        <div className="merchant-field-row">
          <div className="merchant-field-label">Name <span style={{ color: 'var(--red)', fontSize: 9 }}>*</span></div>
          <input className="merchant-field-input" type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        {original && (
          <div className="merchant-field-row">
            <div className="merchant-field-label">Original name <span style={{ color: 'var(--text-dim)', fontSize: 9, fontWeight: 400 }}>from the bank or receipt</span></div>
            <div className="merchant-field-input" style={{ color: 'var(--text-dim)', userSelect: 'text' }}>{original}</div>
          </div>
        )}
        {locked ? (
          <div style={{ padding: '4px 16px 12px', fontSize: 12, color: 'var(--text-dim)' }}>
            This merchant is verified. Its badge, colors, and logo are set by an admin.
            {storeId && (
              <button
                type="button"
                onClick={() => setReporting(true)}
                style={{ display: 'block', marginTop: 8, color: 'var(--accent)', fontSize: 13, fontWeight: 600, background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
              >
                Report a problem
              </button>
            )}
          </div>
        ) : (<>
        <div className="merchant-field-row">
          <div className="merchant-field-label">Acronym <span style={{ color: 'var(--text-dim)', fontSize: 9, fontWeight: 400 }}>optional &middot; max 5 letters</span></div>
          <input
            className="merchant-field-input"
            type="text"
            maxLength={5}
            value={display}
            onChange={(e) => setDisplay(e.target.value.slice(0, 5))}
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
        <div className="merchant-field-row">
          <div className="merchant-field-label">Logo link</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              ref={logoInputRef}
              className="merchant-field-input"
              type="text"
              maxLength={512}
              value={logo}
              // Read-only: Paste link and Copy link do the work. It opens for typing only when
              // the clipboard can't be read, so the link can still be pasted by hand.
              readOnly={!typeLogo}
              onChange={(e) => setLogo(e.target.value.slice(0, 512))}
              onPaste={(e) => {
                const text = textFromClipboardEvent(e);
                if (!text) return;
                e.preventDefault();
                setLogo(text.slice(0, 512));
                setSaveError(null);
              }}
              onFocus={(e) => e.currentTarget.select()}
              placeholder="No logo link"
              title={logo || undefined}
              style={{ flex: 1, minWidth: 0, fontSize: 12, color: typeLogo ? undefined : 'var(--text-dim)', padding: '8px 10px' }}
            />
            <LinkClipboardButtons
              value={logo}
              buttonClassName="merchant-field-input"
              onError={(message) => {
                setTypeLogo(true);
                setSaveError(message);
                window.setTimeout(() => logoInputRef.current?.focus(), 0);
              }}
              onPaste={(next) => {
                setLogo(next);
                setSaveError(null);
                if (logoInputRef.current) logoInputRef.current.value = next;
              }}
              onRemove={() => {
                setLogo('');
                setSaveError(null);
              }}
            />
          </div>
        </div>
        </>)}
        {onVerify && (
          <div className="merchant-field-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div className="merchant-field-label" style={{ marginBottom: 0 }}>
              {verified ? 'Verified · locked for users' : 'Not verified · users can change it'}
            </div>
            <button
              type="button"
              className="merchant-field-input"
              style={{ flex: '0 0 auto', width: 'auto', cursor: 'pointer' }}
              disabled={verifying}
              onClick={() => {
                setVerifying(true);
                setSaveError(null);
                void onVerify(!verified)
                  .catch(() => setSaveError('Could not change verification.'))
                  .finally(() => setVerifying(false));
              }}
            >
              {verifying ? 'Saving...' : verified ? 'Unverify' : 'Verify'}
            </button>
          </div>
        )}
        {saveError && (
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--red)', marginBottom: 8 }}>{saveError}</div>
        )}
        <button
          className="merchant-save-btn"
          disabled={saving}
          onClick={() => {
            const next = name.trim();
            const link = logo.trim();
            if (!next) {
              setSaveError('Name is required.');
              return;
            }
            if (link.length > 512) {
              setSaveError('Logo link is too long.');
              return;
            }
            if (!onSave) {
              onClose();
              return;
            }
            setSaving(true);
            setSaveError(null);
            void onSave(next, display.trim().slice(0, 5), link, primary, secondary)
              .then(onClose)
              .catch(() => setSaveError('Could not save the merchant.'))
              .finally(() => setSaving(false));
          }}
        >
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        <div style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-dim)', marginTop: 8 }}>
          {locked ? 'Only the name can be changed here.' : 'The name, acronym, logo link, and colors are saved on the store.'}
        </div>
        <div className="sheet-bottom-pad" />
      </div>
      {reporting && storeId && (
        <ReportProblemSheet
          targetType="STORE"
          targetId={storeId}
          name={initialName}
          merchantRaw={original}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}
