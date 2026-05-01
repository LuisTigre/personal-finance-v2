import React from 'react';
import { CategoryChipContent } from './CategoryChipContent';

interface CategoryChipProps {
  label: string;
  emoji?: string;
  chipClassName?: string;
  chipStyle?: React.CSSProperties;
  swatchClassName?: string;
  swatchStyle?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  refProp?: React.Ref<HTMLButtonElement>;
  saving?: boolean;
}

/**
 * Reusable category chip used in transaction rows and item rows.
 *
 * Width, height, and typography are fixed so all chips are visually identical.
 */
export function CategoryChip({
  label,
  emoji,
  chipClassName = '',
  chipStyle,
  swatchClassName = '',
  swatchStyle,
  onClick,
  refProp,
  saving = false,
}: CategoryChipProps) {
  const compactLabel = label.length > 6 ? label.slice(0, 6) : label;

  return (
    <button
      ref={refProp}
      type="button"
      onClick={onClick}
      style={chipStyle}
      className={`flex items-center justify-center h-5 px-1 rounded-[6px] border border-white/[0.08] shadow-sm w-[4rem] shrink-0 transition-all ${chipClassName} ${saving ? 'opacity-60' : ''}`}
    >
      <CategoryChipContent
        emoji={emoji}
        label={compactLabel}
        dotClassName={swatchClassName}
        dotStyle={swatchStyle}
        showDot={!!(swatchClassName || swatchStyle)}
      />
    </button>
  );
}
