/**
 * TransactionsV2 — Vixuz redesign preview.
 *
 * Route: /transactions-v2
 *
 * Renders the static HTML mockup (public/mockup.html) in an iframe that
 * fills all the space Layout gives this page.
 */

export default function TransactionsV2() {
  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden">
      <iframe
        src="/mockup.html"
        title="Transactions redesign mockup"
        className="flex-1 w-full h-full border-0 block"
      />
    </div>
  );
}
