/**
 * VixuzTopBar — global mobile header (logo · page title · add button · profile).
 *
 * Rendered by Layout on every route (mobile only). The add button only shows
 * when the current page registers an add action.
 */
import { useLocation } from 'react-router-dom';
import ProfileMenu from './ProfileMenu';

interface VixuzTopBarProps {
  title: string;
  onAdd?: () => void;
  addLabel?: string;
}

const IconPlus = () => (
  <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);

// Side padding matches each page's content edge, so the logo and avatar line up with it.
// Activity's content is a centred column of at most 390px with 6px inner padding, so on wider
// screens the header follows that column's edges.
const sidePadding = (path: string) =>
  path === '/transactions' || path.startsWith('/transactions/') ? 'max(6px, calc((100% - 390px) / 2 + 6px))' : '10px';

export default function VixuzTopBar({ title, onAdd, addLabel = 'Add' }: VixuzTopBarProps) {
  const { pathname } = useLocation();
  const side = sidePadding(pathname);
  return (
    <div className="relative flex items-center shrink-0 bg-[var(--vx-bg)] font-manrope" style={{ padding: `14px ${side} 10px`, minHeight: 56 }}>
      {/* Logo */}
      <span className="shrink-0 font-black select-none" style={{ fontSize: 20, letterSpacing: '-1px' }}>
        <span className="text-[var(--vx-text)]">Vix</span>
        <span style={{ color: 'var(--vx-accent)' }}>uz</span>
      </span>

      {/* Title — centred */}
      <h1
        className="absolute left-1/2 -translate-x-1/2 text-[var(--vx-text)] font-semibold select-none whitespace-nowrap"
        style={{ fontSize: 14, letterSpacing: '-0.2px' }}
      >
        {title}
      </h1>

      {/* Right cluster */}
      <div className="flex items-center gap-2 ml-auto">
        {onAdd && (
          <button
            onClick={onAdd}
            title={addLabel}
            aria-label={addLabel}
            className="flex items-center justify-center rounded-full shrink-0 bg-[var(--vx-surface2)] border border-[var(--vx-border2)] text-[var(--vx-muted)] hover:border-[var(--vx-accent)] hover:text-[var(--vx-accent)] transition-colors"
            style={{ width: 28, height: 28 }}
          >
            <IconPlus />
          </button>
        )}

        <ProfileMenu />
      </div>
    </div>
  );
}
