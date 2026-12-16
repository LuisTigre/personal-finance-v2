import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { reportCatalogProblem, type CatalogReportReason, type CatalogTargetType } from '../../api/catalogService';
import LinkField from './LinkField';

const REASONS: Array<{ value: CatalogReportReason; label: string }> = [
  { value: 'WRONG_LOGO', label: 'Wrong logo' },
  { value: 'WRONG_NAME', label: 'Wrong name' },
  { value: 'WRONG_MERCHANT', label: 'Wrong store' },
];

/**
 * Tells an admin that a verified bank or store looks wrong. The user cannot change a verified
 * entry, so this is how a wrong logo or name gets fixed for everyone.
 */
export default function ReportProblemSheet({ targetType, targetId, name, merchantRaw, onClose }: {
  targetType: CatalogTargetType;
  targetId: string;
  name: string;
  /** Merchant as the bank sent it on this payment; helps the admin match the store. */
  merchantRaw?: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<CatalogReportReason>('WRONG_LOGO');
  const [comment, setComment] = useState('');
  const [logo, setLogo] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Rendered on the page body: inside another sheet, that sheet's styles would reset this one.
  return createPortal(
    <div
      className="fixed inset-0 z-[320] flex items-end md:items-center justify-center bg-black/60"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full md:max-w-md bg-[#161b22] border-t md:border border-white/10 rounded-t-2xl md:rounded-2xl p-5 pb-[max(env(safe-area-inset-bottom),24px)] shadow-2xl text-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[15px] font-semibold">Report a problem</p>
            <p className="text-xs text-[#7d8590]">{name}{merchantRaw && merchantRaw !== name ? ` · ${merchantRaw}` : ''}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-[#7d8590] hover:text-white">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {sent ? (
          <div className="py-6 text-center">
            <span className="material-symbols-outlined text-[32px] text-[#3fb950]">check_circle</span>
            <p className="mt-2 text-sm">Thanks. An admin will check it.</p>
            <button type="button" onClick={onClose} className="mt-5 w-full h-11 rounded-lg bg-[#5b96f1] text-sm font-medium">Done</button>
          </div>
        ) : (
          <>
            <p className="text-xs text-[#7d8590] mb-2">What is wrong?</p>
            <div className="flex flex-wrap gap-2 mb-4">
              {REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={reason === r.value}
                  onClick={() => setReason(r.value)}
                  className={`h-9 px-3 rounded-full border text-[13px] ${reason === r.value ? 'border-[#5b96f1] bg-[#5b96f1]/15 text-white' : 'border-white/10 text-[#c9d1d9]'}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <label className="block text-xs text-[#7d8590] mb-2" htmlFor="report-comment">Details <span className="text-[#4e617d]">optional</span></label>
            <textarea
              id="report-comment"
              value={comment}
              maxLength={500}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder={targetType === 'BANK' ? 'e.g. This is the old logo' : 'e.g. This is a Żabka, not a Lidl'}
              className="w-full mb-4 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50"
            />
            {reason === 'WRONG_LOGO' && (
              <div className="mb-4">
                <p className="text-xs text-[#7d8590] mb-2">Right logo link <span className="text-[#4e617d]">optional</span></p>
                <LinkField value={logo} onChange={setLogo} />
              </div>
            )}
            {error && <p className="text-xs text-red-400 mb-3">{error}</p>}
            <button
              type="button"
              disabled={sending}
              onClick={() => {
                setSending(true);
                setError(null);
                void reportCatalogProblem({
                  targetType,
                  targetId,
                  reason,
                  comment: comment.trim() || undefined,
                  suggestedLogoUrl: reason === 'WRONG_LOGO' && logo.trim() ? logo.trim() : undefined,
                  merchantRaw,
                })
                  .then(() => setSent(true))
                  .catch(() => setError('Could not send the report. Try again.'))
                  .finally(() => setSending(false));
              }}
              className="w-full h-11 rounded-lg bg-[#5b96f1] hover:bg-[#4a7fd8] text-sm font-medium disabled:opacity-60"
            >
              {sending ? 'Sending...' : 'Send report'}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
