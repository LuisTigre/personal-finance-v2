import React, { useState, useEffect } from 'react';

export interface MerchantData {
  name: string;
  display?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

interface VixuzMerchantEditorProps {
  open: boolean;
  initial?: MerchantData;
  onClose: () => void;
  onSave?: (data: MerchantData) => void;
  zIndex?: number;
}

export default function VixuzMerchantEditor({
  open,
  initial,
  onClose,
  onSave,
  zIndex = 300,
}: VixuzMerchantEditorProps) {
  const [name, setName]       = useState(initial?.name ?? '');
  const [display, setDisplay] = useState(initial?.display ?? '');
  const [primary, setPrimary] = useState(initial?.primaryColor ?? '#3b82f6');
  const [secondary, setSecondary] = useState(initial?.secondaryColor ?? '#6366f1');

  useEffect(() => {
    if (initial) {
      setName(initial.name ?? '');
      setDisplay(initial.display ?? '');
      setPrimary(initial.primaryColor ?? '#3b82f6');
      setSecondary(initial.secondaryColor ?? '#6366f1');
    }
  }, [initial]);

  const previewLabel = display || (name ? name.charAt(0).toUpperCase() : '?');

  const handleSave = () => {
    onSave?.({ name, display, primaryColor: primary, secondaryColor: secondary });
    onClose();
  };

  return (
    <>
      <style>{`
        @keyframes vixMerchantUp {
          from { transform: translateY(60px); opacity: .5; }
          to   { transform: translateY(0);    opacity: 1; }
        }
      `}</style>
      <div
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex,
          background: open ? 'rgba(0,0,0,.5)' : 'transparent',
          display: 'flex',
          alignItems: 'flex-end',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'background .2s',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 390,
            margin: '0 auto',
            background: '#1c2128',
            borderRadius: '20px 20px 0 0',
            borderTop: '1px solid #30363d',
            maxHeight: '80dvh',
            overflowY: 'auto',
            fontFamily: 'Manrope, sans-serif',
            color: '#e6edf3',
            animation: open ? 'vixMerchantUp .22s cubic-bezier(.22,.61,.36,1)' : 'none',
            transform: open ? 'translateY(0)' : 'translateY(100%)',
            transition: open ? 'none' : 'transform .2s ease-in',
            paddingBottom: 'calc(60px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          {/* Handle */}
          <div style={{ width: 36, height: 4, background: '#30363d', borderRadius: 2, margin: '10px auto 0' }} />

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px 10px' }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Edit Merchant</div>
            <button
              onClick={onClose}
              style={{ width: 30, height: 30, borderRadius: '50%', background: '#21262d', border: 'none', color: '#7d8590', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px' }} />

          {/* Preview */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px 14px' }}>
            <div style={{
              width: 52, height: 52, borderRadius: 14,
              background: `linear-gradient(135deg,${primary},${secondary})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: display.length > 2 ? 10 : 16,
              fontWeight: 900, color: '#fff', flexShrink: 0, letterSpacing: '-.5px',
            }}>
              {previewLabel}
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{name || 'Merchant Name'}</div>
              <div style={{ fontSize: 11, color: '#7d8590', marginTop: 2 }}>Preview</div>
            </div>
          </div>

          <div style={{ height: 1, background: '#21262d', margin: '0 16px 14px' }} />

          {/* Name field */}
          <div style={{ padding: '0 16px', marginBottom: 12 }}>
            <div style={labelStyle}>
              Name <span style={{ color: '#f85149', fontSize: 9 }}>*</span>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Display field */}
          <div style={{ padding: '0 16px', marginBottom: 12 }}>
            <div style={labelStyle}>
              Display <span style={{ color: '#7d8590', fontSize: 9, fontWeight: 400 }}>optional · max 4 chars</span>
            </div>
            <input
              type="text"
              maxLength={4}
              value={display}
              onChange={(e) => setDisplay(e.target.value)}
              placeholder="Leave blank to use 1st letter"
              style={{ ...inputStyle, fontWeight: 700, fontSize: 16, letterSpacing: '-.5px' }}
            />
          </div>

          {/* Colors */}
          <div style={{ padding: '0 16px', marginBottom: 8 }}>
            <div style={labelStyle}>Colors</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '0 16px', marginBottom: 12 }}>
            <label style={colorSwatchStyle}>
              <input
                type="color"
                value={primary}
                onChange={(e) => setPrimary(e.target.value)}
                style={{ display: 'none' }}
              />
              <div style={{ width: 20, height: 20, borderRadius: '50%', background: primary, flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: '#7d8590' }}>Primary</span>
            </label>
            <label style={colorSwatchStyle}>
              <input
                type="color"
                value={secondary}
                onChange={(e) => setSecondary(e.target.value)}
                style={{ display: 'none' }}
              />
              <div style={{ width: 20, height: 20, borderRadius: '50%', background: secondary, flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: '#7d8590' }}>Secondary</span>
            </label>
          </div>

          {/* Logo */}
          <div style={{ padding: '0 16px', marginBottom: 8 }}>
            <div style={labelStyle}>Logo</div>
          </div>
          <div style={{ display: 'flex', gap: 8, padding: '0 16px', marginBottom: 14 }}>
            <div style={logoBtnStyle}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              Upload logo
            </div>
            <div style={{ ...logoBtnStyle, flex: '0 0 auto', padding: '10px 16px' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              Search
            </div>
          </div>

          {/* Save */}
          <button
            onClick={handleSave}
            style={{
              display: 'block',
              width: 'calc(100% - 32px)',
              margin: '0 16px',
              padding: 11,
              borderRadius: 6,
              background: '#3b82f6',
              border: 'none',
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              fontFamily: 'Manrope, sans-serif',
              cursor: 'pointer',
            }}
          >
            Save changes
          </button>

          <div style={{ height: 24 }} />
        </div>
      </div>
    </>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 10, fontWeight: 600, color: '#7d8590',
  textTransform: 'uppercase', letterSpacing: '.7px',
  display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4,
};

const inputStyle: React.CSSProperties = {
  display: 'block', width: '100%',
  background: '#1c2128', border: '1px solid #30363d',
  borderRadius: 6, padding: '8px 10px',
  color: '#e6edf3', fontSize: 13,
  fontFamily: 'Manrope, sans-serif',
  outline: 'none', boxSizing: 'border-box',
};

const colorSwatchStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 8,
  background: '#1c2128', border: '1px solid #30363d',
  borderRadius: 6, padding: '9px 12px', cursor: 'pointer',
};

const logoBtnStyle: React.CSSProperties = {
  flex: 1,
  background: '#1c2128', border: '1px dashed #30363d',
  borderRadius: 6, padding: 10,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  gap: 8, color: '#7d8590', fontSize: 12, cursor: 'pointer',
};
