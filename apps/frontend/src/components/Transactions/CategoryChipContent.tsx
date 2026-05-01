import React from 'react';

interface CategoryChipContentProps {
  /** Emoji/icon to display */
  emoji?: string;
  /** Category label (max 6 chars will be enforced by parent) */
  label: string;
  /** Color dot className */
  dotClassName?: string;
  /** Color dot inline styles */
  dotStyle?: React.CSSProperties;
  /** Show or hide the color dot */
  showDot?: boolean;
}

/**
 * Reusable aligned content for category chips.
 * Ensures perfect horizontal baseline alignment of dot, emoji, and label.
 *
 * All elements (dot, emoji, text) are centered vertically and horizontally
 * within a flex container, guaranteeing consistent alignment regardless of font variations.
 */
export function CategoryChipContent({
  emoji,
  label,
  dotClassName = '',
  dotStyle,
  showDot = true,
}: CategoryChipContentProps) {
  return (
    <div className="flex items-center justify-center gap-1 w-full" style={{ height: '20px' }}>
      {showDot && dotClassName && (
        <div
          className={`w-2 h-2 rounded-full shrink-0 ${dotClassName}`}
          style={dotStyle}
        />
      )}
      {emoji && (
        <div
          style={{
            width: '10px',
            height: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'visible',
            flexShrink: 0,
            fontSize: '10px',
            lineHeight: '10px',
            transform: 'translateY(-1px)',
          }}
        >
          {emoji}
        </div>
      )}
      <span
        style={{
          fontSize: '7px',
          lineHeight: '7px',
          textTransform: 'uppercase',
          letterSpacing: '0.3px',
          fontWeight: 800,
          display: 'inline-flex',
          alignItems: 'center',
          height: '10px',
        }}
      >
        {label}
      </span>
    </div>
  );
}
