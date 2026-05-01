import type { CSSProperties } from 'react';

interface CategoryVisual {
  chipClassName: string;
  chipStyle?: CSSProperties;
  swatchClassName: string;
  swatchStyle?: CSSProperties;
}

const DEFAULT_CHIP_CLASS = 'bg-white/[0.05] text-white/80';
const DEFAULT_SWATCH_CLASS = 'bg-white/30';

function isCssColorValue(value: string): boolean {
  return /^(#([\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})|rgb\(|rgba\(|hsl\(|hsla\(|oklab\(|oklch\(|lab\(|lch\(|color\(|var\(--)/i.test(value.trim());
}

function getBackgroundToken(classNames: string): string | null {
  const tokens = classNames.split(/\s+/).filter(Boolean);
  return tokens.find((token) => token.startsWith('bg-')) || null;
}

export function resolveCategoryVisual(colorClass?: string | null): CategoryVisual {
  const normalized = (colorClass || '').trim();
  if (!normalized) {
    return {
      chipClassName: DEFAULT_CHIP_CLASS,
      swatchClassName: DEFAULT_SWATCH_CLASS,
    };
  }

  if (isCssColorValue(normalized)) {
    return {
      chipClassName: 'text-white',
      chipStyle: {
        backgroundColor: `color-mix(in srgb, ${normalized} 20%, transparent)`,
        borderColor: `color-mix(in srgb, ${normalized} 42%, transparent)`,
      },
      swatchClassName: '',
      swatchStyle: { backgroundColor: normalized },
    };
  }

  const backgroundToken = getBackgroundToken(normalized);
  return {
    chipClassName: normalized,
    swatchClassName: backgroundToken || DEFAULT_SWATCH_CLASS,
  };
}
