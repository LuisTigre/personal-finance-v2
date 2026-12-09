export default function TransactionsV2() {
  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden pb-[calc(52px+env(safe-area-inset-bottom,0px))] md:pb-0">
      <iframe
        src="/mockup.html"
        title="Transactions redesign mockup"
        className="flex-1 w-full border-0 block"
      />
    </div>
  );
}
