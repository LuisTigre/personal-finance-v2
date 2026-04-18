import React, { useState, useRef, useEffect, useCallback } from 'react';

interface Props {
  initialHex?: string;
  onChange: (hex: string, dotColor: string) => void;
}

// ─── Utility Functions ────────────────────────────────────────────────────────

const hexToHsv = (hex: string) => {
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    r = parseInt(hex.substring(1, 3), 16);
    g = parseInt(hex.substring(3, 5), 16);
    b = parseInt(hex.substring(5, 7), 16);
  }

  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, v = max;

  const d = max - min;
  s = max === 0 ? 0 : d / max;

  if (max !== min) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  return { h: h * 360, s: s * 100, v: v * 100 };
};

const hsvToHex = (h: number, s: number, v: number) => {
  s /= 100; v /= 100;
  const i = Math.floor(h / 60);
  const f = h / 60 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0, g = 0, b = 0;

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  const toHex = (x: number) => {
    const hex = Math.round(x * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function AdvancedColorPicker({ initialHex = '#007aff', onChange }: Props) {
  const [hsv, setHsv] = useState(hexToHsv(initialHex));
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const isDraggingSV = useRef(false);
  const isDraggingHue = useRef(false);

  const updateColor = useCallback((h: number, s: number, v: number) => {
    const hex = hsvToHex(h, s, v);
    // For the dotColor, we use the pure hex. For the chipColor, we'll format it in TagPicker
    onChange(hex, `bg-[${hex}]`);
  }, [onChange]);

  const handleSVMousedown = (e: React.MouseEvent | React.TouchEvent) => {
    isDraggingSV.current = true;
    handleSVMove(e);
  };

  const handleHueMousedown = (e: React.MouseEvent | React.TouchEvent) => {
    isDraggingHue.current = true;
    handleHueMove(e);
  };

  const handleSVMove = useCallback((e: any) => {
    if (!svRef.current) return;
    const rect = svRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    let x = (clientX - rect.left) / rect.width;
    let y = 1 - (clientY - rect.top) / rect.height;

    x = Math.max(0, Math.min(1, x));
    y = Math.max(0, Math.min(1, y));

    setHsv(prev => {
      const next = { ...prev, s: x * 100, v: y * 100 };
      updateColor(next.h, next.s, next.v);
      return next;
    });
  }, [updateColor]);

  const handleHueMove = useCallback((e: any) => {
    if (!hueRef.current) return;
    const rect = hueRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;

    let x = (clientX - rect.left) / rect.width;
    x = Math.max(0, Math.min(1, x));

    setHsv(prev => {
      const next = { ...prev, h: x * 360 };
      updateColor(next.h, next.s, next.v);
      return next;
    });
  }, [updateColor]);

  useEffect(() => {
    const handleMove = (e: MouseEvent | TouchEvent) => {
      if (isDraggingSV.current) handleSVMove(e);
      if (isDraggingHue.current) handleHueMove(e);
    };
    const handleUp = () => {
      isDraggingSV.current = false;
      isDraggingHue.current = false;
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('touchmove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchend', handleUp);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchend', handleUp);
    };
  }, [handleSVMove, handleHueMove]);

  const hex = hsvToHex(hsv.h, hsv.s, hsv.v);

  return (
    <div className="flex flex-col gap-3 p-1.5 animate-in fade-in slide-in-from-top-1 duration-300">
      {/* SV Area */}
      <div 
        ref={svRef}
        onMouseDown={handleSVMousedown}
        onTouchStart={handleSVMousedown}
        className="relative w-full aspect-square rounded-lg cursor-crosshair overflow-hidden border border-white/5 shadow-inner"
        style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
        
        {/* Pointer */}
        <div 
          className="absolute w-3 h-3 border-2 border-white rounded-full -translate-x-1/2 translate-y-1/2 shadow-[0_0_4px_rgba(0,0,0,0.5)] pointer-events-none"
          style={{ 
            left: `${hsv.s}%`, 
            bottom: `${hsv.v}%` 
          }}
        />
      </div>

      {/* Hue Slider */}
      <div 
        ref={hueRef}
        onMouseDown={handleHueMousedown}
        onTouchStart={handleHueMousedown}
        className="relative h-3 w-full rounded-full cursor-pointer border border-white/5"
        style={{ background: 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)' }}
      >
        {/* Pointer */}
        <div 
          className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.3)] ring-1 ring-black/10 -translate-x-1/2"
          style={{ left: `${(hsv.h / 360) * 100}%` }}
        />
      </div>

      {/* Hex Input */}
      <div className="flex items-center gap-2 px-1">
        <div 
          className="w-8 h-8 rounded-lg border border-white/10 shadow-sm"
          style={{ backgroundColor: hex }}
        />
        <div className="flex-1 relative">
          <input
            type="text"
            value={hex.toUpperCase()}
            onChange={(e) => {
              const val = e.target.value;
              if (/^#[0-9A-F]{0,6}$/i.test(val)) {
                if (val.length === 7) {
                  setHsv(hexToHsv(val));
                  updateColor(hexToHsv(val).h, hexToHsv(val).s, hexToHsv(val).v);
                }
              }
            }}
            className="w-full h-8 bg-white/[0.03] border border-white/5 rounded-lg px-2 text-[11px] font-mono font-bold text-white/90 outline-none focus:border-[#5b96f1]/30 transition-all"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-[#486e9e] uppercase tracking-wider">HEX</div>
        </div>
      </div>
    </div>
  );
}
