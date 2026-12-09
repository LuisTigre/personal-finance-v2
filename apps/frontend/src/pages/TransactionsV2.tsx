import { VixuzBottomNav } from '../components/Vixuz';

export default function TransactionsV2() {
  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden" style={{ position: 'relative' }}>
      <iframe
        src="/mockup.html"
        title="Transactions redesign mockup"
        className="flex-1 w-full border-0 block"
        style={{ height: 'calc(100% - 60px)' }}
      />
      <VixuzBottomNav />
    </div>
  );
}
