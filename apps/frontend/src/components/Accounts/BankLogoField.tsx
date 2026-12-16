import { useState } from 'react';
import WebLogo from '../WebLogo';
import { displayAcronym, markBankVerified, type BankInstitution } from '../../lib/bankInstitutions';
import { useIsPlatformAdmin } from '../../contexts/AuthContext';
import { verifyBank } from '../../api/catalogService';
import { textFromClipboardEvent } from '../../lib/clipboardText';
import LinkClipboardButtons from '../Shared/LinkClipboardButtons';
import ReportProblemSheet from '../Catalog/ReportProblemSheet';
import { confirmDialog } from '../Shared/confirmDialog';

interface BankLogoFieldProps {
  institution: BankInstitution;
  value: string;
  error: string | null;
  onValueChange: (value: string) => void;
  onApply: (raw: string) => void;
  onError: (message: string) => void;
}

export default function BankLogoField({
  institution,
  value,
  error,
  onValueChange,
  onApply,
  onError,
}: BankLogoFieldProps) {
  const isAdmin = useIsPlatformAdmin();
  const [verifiedNow, setVerifiedNow] = useState<boolean | null>(null);
  const [verifying, setVerifying] = useState(false);
  // The link is read-only; it opens for typing only when the clipboard can't be read.
  const [typeLogo, setTypeLogo] = useState(false);
  const [reporting, setReporting] = useState(false);
  const verified = verifiedNow ?? Boolean(institution.verified);
  const locked = verified && !isAdmin;
  const preview = (
    <div
      className="shrink-0 w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden"
      style={{ color: institution.brandColor }}
    >
      <WebLogo
        src={value}
        fallback={displayAcronym(institution.displayName, institution.badge)}
        style={{ height: 32, width: 'auto' }}
      />
    </div>
  );

  if (locked) {
    return (
      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-[#486e9e] font-medium">Bank logo</label>
        <div className="flex items-center gap-2">
          {preview}
          <div className="text-[11px] text-[#4e617d]">
            Verified bank. The logo is set by an admin for every {institution.displayName} account.
            <button type="button" onClick={() => setReporting(true)} className="block mt-1 text-[12px] font-semibold text-[#5b96f1]">
              Report a problem
            </button>
          </div>
        </div>
        {reporting && (
          <ReportProblemSheet
            targetType="BANK"
            targetId={institution.bankId}
            name={institution.displayName}
            onClose={() => setReporting(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs text-[#486e9e] font-medium">Bank logo</label>
        {isAdmin && (
          <button
            type="button"
            disabled={verifying}
            onClick={() => {
              setVerifying(true);
              void verifyBank(institution.bankId, !verified)
                .then(() => {
                  setVerifiedNow(!verified);
                  markBankVerified(institution.bankId, !verified);
                })
                .catch(() => onError('Could not change verification.'))
                .finally(() => setVerifying(false));
            }}
            className="rounded-md border border-white/10 px-2 py-1 text-[11px] text-white hover:border-[#5b96f1]/50"
          >
            {verifying ? 'Saving...' : verified ? 'Verified · Unverify' : 'Verify'}
          </button>
        )}
      </div>
      <p className="text-[11px] text-[#4e617d] -mt-0.5">
        Shared by every {institution.displayName} account. Copy an image address, then tap the paste button.
      </p>
      <div className="flex items-center gap-2">
        {preview}
        <input
          type="text"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          onPaste={(e) => {
            const text = textFromClipboardEvent(e);
            if (!text) return;
            e.preventDefault();
            onApply(text);
          }}
          onBlur={() => onApply(value)}
          // Select all on focus, so a paste from the keyboard menu replaces the old link.
          onFocus={(e) => e.currentTarget.select()}
          readOnly={!typeLogo}
          title={value || undefined}
          placeholder="No logo link"
          className={`min-w-0 flex-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-2.5 text-xs placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors ${typeLogo ? 'text-white' : 'text-[#7d8590]'}`}
        />
        <LinkClipboardButtons
          value={value}
          buttonClassName="h-10 rounded-lg border border-white/10 text-white hover:border-[#5b96f1]/50"
          onError={(message) => {
            setTypeLogo(true);
            onError(message);
          }}
          onPaste={onApply}
          onRemove={() => {
            void confirmDialog({
              title: `Remove the ${institution.displayName} logo?`,
              message: `Every ${institution.displayName} account shows its badge instead.`,
              confirmLabel: 'Remove',
            }).then((ok) => { if (ok) onApply(''); });
          }}
        />
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
