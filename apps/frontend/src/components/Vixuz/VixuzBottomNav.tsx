import React from 'react';

export type NavTab = 'home' | 'activity' | 'categs' | 'accounts' | 'goals' | 'recur' | 'cashflow';

interface VixuzBottomNavProps {
  active?: NavTab;
  onChange?: (tab: NavTab) => void;
}

interface NavItem {
  id: NavTab;
  label: string;
  paths: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    paths: <>
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z"/>
      <path d="M9 21V12h6v9"/>
    </>,
  },
  {
    id: 'activity',
    label: 'Activity',
    paths: <>
      <rect x="5" y="2" width="14" height="20" rx="2"/>
      <line x1="9" y1="7" x2="15" y2="7"/>
      <line x1="9" y1="11" x2="15" y2="11"/>
      <line x1="9" y1="15" x2="12" y2="15"/>
    </>,
  },
  {
    id: 'categs',
    label: 'Categs',
    paths: <>
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/>
      <line x1="7" y1="7" x2="7.01" y2="7"/>
    </>,
  },
  {
    id: 'accounts',
    label: 'Accounts',
    paths: <>
      <rect x="2" y="5" width="20" height="14" rx="2"/>
      <line x1="2" y1="10" x2="22" y2="10"/>
    </>,
  },
  {
    id: 'goals',
    label: 'Goals',
    paths: <>
      <circle cx="12" cy="12" r="9"/>
      <polyline points="12 7 12 12 15 15"/>
    </>,
  },
  {
    id: 'recur',
    label: 'Recur',
    paths: <>
      <path d="M17 2l4 4-4 4"/>
      <path d="M3 11V9a4 4 0 014-4h14"/>
      <path d="M7 22l-4-4 4-4"/>
      <path d="M21 13v2a4 4 0 01-4 4H3"/>
    </>,
  },
  {
    id: 'cashflow',
    label: 'Cashflow',
    paths: <>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
      <polyline points="16 7 22 7 22 13"/>
    </>,
  },
];

export default function VixuzBottomNav({ active = 'activity', onChange }: VixuzBottomNavProps) {
  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        background: '#161b22',
        borderTop: '1px solid #21262d',
        zIndex: 40,
        fontFamily: 'Manrope, sans-serif',
      }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange?.(item.id)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                padding: '6px 0 8px',
                cursor: 'pointer',
                color: isActive ? '#3b82f6' : '#7d8590',
                background: 'none',
                border: 'none',
                transition: 'color .1s',
              }}
            >
              <span style={{ width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ width: 17, height: 17 }}
                >
                  {item.paths}
                </svg>
              </span>
              <span style={{ fontSize: 8.5, fontWeight: 500, whiteSpace: 'nowrap', lineHeight: 1 }}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
