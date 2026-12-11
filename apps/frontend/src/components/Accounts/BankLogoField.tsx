import WebLogo from '../WebLogo';
import { displayAcronym, type BankInstitution } from '../../lib/bankInstitutions';
import { readClipboardLink, textFromClipboardEvent } from '../../lib/clipboardText';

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
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs text-[#486e9e] font-medium">Bank logo</label>
      <p className="text-[11px] text-[#4e617d] -mt-0.5">
        Shared by every {institution.displayName} account. Paste an image address.
      </p>
      <div className="flex items-center gap-2">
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
          placeholder="Direct image link, not a Google page"
          className="min-w-0 flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
        />
        <button
          type="button"
          onClick={() => {
            void readClipboardLink().then((result) => {
              if ('error' in result) {
                onError('Paste into the field, or type the image address.');
                return;
              }
              onApply(result.text);
            });
          }}
          className="shrink-0 rounded-lg border border-white/10 px-3 py-2.5 text-xs text-white hover:border-[#5b96f1]/50"
        >
          Paste link
        </button>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
