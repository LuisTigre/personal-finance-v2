import type { SyntheticEvent } from 'react';

// The mockup has its own decorative bottom nav; the global VixuzBottomNav
// replaces it here. Hide it from this page only, so public/mockup.html
// (also used frozen by /mockup-reference) stays untouched.
function hideMockupBottomNav(e: SyntheticEvent<HTMLIFrameElement>) {
  const doc = e.currentTarget.contentDocument;
  if (!doc) return;
  const style = doc.createElement('style');
  style.textContent = '.bottom-area { display: none !important; }';
  doc.head.appendChild(style);
}

export default function TransactionsV2() {
  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden pb-[calc(52px+env(safe-area-inset-bottom,0px))] md:pb-0">
      <iframe
        src="/mockup.html"
        title="Transactions redesign mockup"
        className="flex-1 w-full border-0 block"
        onLoad={hideMockupBottomNav}
      />
    </div>
  );
}
