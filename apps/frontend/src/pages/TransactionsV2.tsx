import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../hooks/useTheme';

// public/mockup.html has its own decorative header and bottom nav; on this page
// the global VixuzTopBar / VixuzBottomNav replace them. The mockup is fetched and
// the hiding CSS (plus the saved theme) is put in its <head> before it is shown,
// so its own header never appears, not even for a moment while loading.
// mockup.html itself stays untouched (it is also used frozen by /mockup-reference).
const EMBED_HEAD = `
<style>.topbar, .bottom-area { display: none !important; }</style>
<script>try { if (localStorage.getItem('vx_theme') === 'light') document.documentElement.classList.add('light'); } catch (e) {}</script>
`;

export default function TransactionsV2() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [srcDoc, setSrcDoc] = useState<string | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    let cancelled = false;
    fetch('/mockup.html')
      .then((res) => res.text())
      .then((html) => {
        if (!cancelled) setSrcDoc(html.replace('</head>', `${EMBED_HEAD}</head>`));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Follow the theme switch while the page is open
  useEffect(() => {
    frameRef.current?.contentDocument?.documentElement.classList.toggle('light', theme === 'light');
  }, [theme, srcDoc]);

  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden bg-[var(--vx-bg)] pb-[calc(52px+env(safe-area-inset-bottom,0px))] md:pb-0">
      {srcDoc && (
        <iframe
          ref={frameRef}
          srcDoc={srcDoc}
          title="Transactions redesign mockup"
          className="flex-1 w-full border-0 block"
        />
      )}
    </div>
  );
}
