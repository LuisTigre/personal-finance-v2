/**
 * Account colour policy, shared by the transaction detail screens:
 * the accent comes from the bank logo's dominant saturated colour,
 * then the institution's brand colour, then the app blue.
 */
import { useEffect, useMemo, useState } from 'react';
import { findInstitution, useBankCatalog, type BankInstitution } from './bankInstitutions';

export type RgbColor = { r: number; g: number; b: number };

export const DEFAULT_ACCENT: RgbColor = { r: 91, g: 150, b: 241 };

export function rgbToCss({ r, g, b }: RgbColor): string {
  return `rgb(${r}, ${g}, ${b})`;
}

export function rgbToRgba({ r, g, b }: RgbColor, alpha: number): string {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function lerpColor(from: RgbColor, to: RgbColor, t: number): RgbColor {
  return {
    r: Math.round(from.r + (to.r - from.r) * t),
    g: Math.round(from.g + (to.g - from.g) * t),
    b: Math.round(from.b + (to.b - from.b) * t),
  };
}

function isNearWhite(r: number, g: number, b: number): boolean {
  return r > 242 && g > 242 && b > 242;
}

function isNearBlack(r: number, g: number, b: number): boolean {
  return r < 20 && g < 20 && b < 20;
}

function saturationOf(r: number, g: number, b: number): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  if (max === 0) return 0;
  return (max - min) / max;
}

export async function extractDominantAccentColor(src: string): Promise<RgbColor | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';

    image.onload = () => {
      try {
        const sampleSize = 44;
        const canvas = document.createElement('canvas');
        canvas.width = sampleSize;
        canvas.height = sampleSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.clearRect(0, 0, sampleSize, sampleSize);
        ctx.drawImage(image, 0, 0, sampleSize, sampleSize);
        const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

        const buckets = new Map<string, { color: RgbColor; weight: number }>();

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          if (a < 28) continue;
          if (isNearWhite(r, g, b) || isNearBlack(r, g, b)) continue;

          const sat = saturationOf(r, g, b);
          if (sat < 0.12) continue;

          const qR = Math.round(r / 24) * 24;
          const qG = Math.round(g / 24) * 24;
          const qB = Math.round(b / 24) * 24;
          const key = `${qR},${qG},${qB}`;

          const alphaWeight = a / 255;
          const weight = alphaWeight * (0.25 + sat * 0.75);
          const prev = buckets.get(key);

          if (prev) {
            prev.weight += weight;
          } else {
            buckets.set(key, {
              color: {
                r: Math.max(0, Math.min(255, qR)),
                g: Math.max(0, Math.min(255, qG)),
                b: Math.max(0, Math.min(255, qB)),
              },
              weight,
            });
          }
        }

        if (buckets.size === 0) {
          resolve(null);
          return;
        }

        const entries = Array.from(buckets.values());
        const best = entries.reduce<{ color: RgbColor; weight: number } | null>((acc, entry) => {
          if (!acc || entry.weight > acc.weight) return entry;
          return acc;
        }, null);

        resolve(best ? best.color : null);
      } catch {
        resolve(null);
      }
    };

    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Chip styles used for the account chip on /transactions and /transactions-v2. */
export function accountChipStyle(accent: RgbColor) {
  return {
    borderColor: rgbToRgba(accent, 0.42),
    backgroundImage: `linear-gradient(135deg, ${rgbToRgba(accent, 0.26)} 0%, rgba(10, 20, 36, 0.9) 100%)`,
    boxShadow: `0 8px 22px ${rgbToRgba(accent, 0.22)}`,
  };
}

/** Institution and accent colour for an account provider, following the policy above. */
export function useAccountAccent(provider?: string, bankId?: string): { institution?: BankInstitution; accent: RgbColor } {
  const banks = useBankCatalog();
  const institution = useMemo(() => findInstitution(banks, provider, bankId), [banks, provider, bankId]);
  const src = institution?.logoFile;
  const [fromLogo, setFromLogo] = useState<{ src: string; accent: RgbColor | null } | null>(null);
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    void extractDominantAccentColor(src).then((accent) => { if (!cancelled) setFromLogo({ src, accent }); });
    return () => { cancelled = true; };
  }, [src]);
  const logoAccent = fromLogo && fromLogo.src === src ? fromLogo.accent : null;
  return { institution, accent: logoAccent || institution?.brandRgb || DEFAULT_ACCENT };
}
