import { useEffect, useRef } from 'react';
import { useTheme } from '../hooks/useTheme';

// The mockup has its own decorative header and bottom nav; the global
// VixuzTopBar / VixuzBottomNav replace them here. Hide them from this page only,
// so public/mockup.html (also used frozen by /mockup-reference) stays untouched.
// The mockup's own light theme (:root.light) follows the app's theme switch.
export default function TransactionsV2() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const { theme } = useTheme();

  function syncTheme() {
    frameRef.current?.contentDocument?.documentElement.classList.toggle('light', theme === 'light');
  }

  function handleLoad() {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    const style = doc.createElement('style');
    style.textContent = '.topbar, .bottom-area { display: none !important; }';
    doc.head.appendChild(style);
    syncTheme();
  }

  useEffect(syncTheme);

  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden bg-[var(--vx-bg)] pb-[calc(52px+env(safe-area-inset-bottom,0px))] md:pb-0">
      <iframe
        ref={frameRef}
        src="/mockup.html"
        title="Transactions redesign mockup"
        className="flex-1 w-full border-0 block"
        onLoad={handleLoad}
      />
    </div>
  );
}
