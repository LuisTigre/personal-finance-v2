import { useState, type CSSProperties } from 'react';
import { copyTextToClipboard, readClipboardLink } from '../../lib/clipboardText';

interface LinkClipboardButtonsProps {
  /** Current link, copied by the copy button. */
  value: string;
  /** Called with the clipboard text; it replaces whatever the field held. */
  onPaste: (text: string) => void;
  onError: (message: string) => void;
  /** Class and style for each square button, to match the field next to it. */
  buttonClassName?: string;
  buttonStyle?: CSSProperties;
}

/**
 * Paste and Copy as two icon buttons, small enough to sit next to a read-only link on a phone.
 * Paste replaces the field's text; it never adds to it.
 */
export default function LinkClipboardButtons({ value, onPaste, onError, buttonClassName, buttonStyle }: LinkClipboardButtonsProps) {
  const [copied, setCopied] = useState(false);
  const style: CSSProperties = {
    flex: '0 0 auto',
    width: 44,
    minWidth: 44,
    padding: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    ...buttonStyle,
  };
  return (
    <>
      <button
        type="button"
        aria-label="Paste link"
        title="Paste link (replaces the current one)"
        className={buttonClassName}
        style={style}
        onClick={() => {
          // Start the clipboard read on this call stack: an await first drops the user gesture.
          void readClipboardLink().then((result) => {
            if ('error' in result) {
              onError(result.error);
              return;
            }
            onPaste(result.text.slice(0, 512));
          });
        }}
      >
        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 20 }}>content_paste</span>
      </button>
      <button
        type="button"
        aria-label="Copy link"
        title={copied ? 'Copied' : 'Copy link'}
        className={buttonClassName}
        style={{ ...style, opacity: value.trim() ? 1 : 0.4 }}
        disabled={!value.trim()}
        onClick={() => {
          void copyTextToClipboard(value.trim()).then((ok) => {
            if (!ok) {
              onError('Couldn’t copy the link. Select it and copy it by hand.');
              return;
            }
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          });
        }}
      >
        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 20, color: copied ? '#3fb950' : undefined }}>
          {copied ? 'check' : 'content_copy'}
        </span>
      </button>
    </>
  );
}
