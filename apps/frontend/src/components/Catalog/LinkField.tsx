import { useRef, useState } from 'react';
import LinkClipboardButtons from '../Shared/LinkClipboardButtons';
import { textFromClipboardEvent } from '../../lib/clipboardText';

/**
 * A read-only link with paste and copy icons, as in Edit Merchant. Paste replaces the link.
 * It opens for typing only when the clipboard can't be read. The bin clears it; the form's ✓ saves.
 */
export default function LinkField({ value, onChange, placeholder = 'No logo link' }: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={value}
          readOnly={!typing}
          maxLength={512}
          title={value || undefined}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value.slice(0, 512))}
          onPaste={(e) => {
            const text = textFromClipboardEvent(e);
            if (!text) return;
            e.preventDefault();
            onChange(text.slice(0, 512));
          }}
          onFocus={(e) => e.currentTarget.select()}
          className={`min-w-0 flex-1 h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-xs placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 ${typing ? 'text-white' : 'text-[#7d8590]'}`}
        />
        <LinkClipboardButtons
          value={value}
          buttonClassName="h-10 rounded-lg border border-white/10 text-white hover:border-[#5b96f1]/50"
          onPaste={(text) => { setError(null); onChange(text); }}
          onRemove={() => { setError(null); onChange(''); }}
          onError={(message) => {
            setTyping(true);
            setError(message);
            window.setTimeout(() => inputRef.current?.focus(), 0);
          }}
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
