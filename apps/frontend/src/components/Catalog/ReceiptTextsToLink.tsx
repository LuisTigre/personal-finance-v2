import { useEffect, useState } from 'react';
import RoundAction, { RoundIcon } from '../Shared/RoundAction';
import { confirmDialog } from '../Shared/confirmDialog';
import { CancelAction, PanelHeader } from './AdminActions';
import {
  linkReceiptText,
  listAdminProducts,
  listUnlinkedReceiptTexts,
  setAsideReceiptText,
  type AdminProduct,
  type UnlinkedReceiptText,
} from '../../api/catalogService';

const INPUT = 'h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 min-w-0';

function errorText(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

function itemLabel(product: AdminProduct, item: AdminProduct['items'][number]): string {
  return [product.fullName, [item.brand, item.packageSize].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
}

/**
 * Texts that users' receipts printed and no admin linked to a product yet, most seen first.
 * Linking one points every receipt line with it, past and future, at that product.
 */
export default function ReceiptTextsToLink({ reload, onLinked }: { reload: number; onLinked: (product: AdminProduct) => void }) {
  const [texts, setTexts] = useState<UnlinkedReceiptText[] | null>(null);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState(0);

  useEffect(() => {
    let live = true;
    listUnlinkedReceiptTexts()
      .then((next) => { if (live) setTexts(next); })
      .catch(() => { if (live) setError('Could not load the receipt texts.'); });
    return () => { live = false; };
  }, [reload, mine]);

  async function link(text: UnlinkedReceiptText, product: AdminProduct, itemId: string) {
    setError(null);
    try {
      const result = await linkReceiptText(text.id, itemId);
      const item = result.product.items.find((i) => i.id === itemId);
      const earlier = result.purchasesLinked;
      setDone(`"${text.text}" is now ${item ? itemLabel(result.product, item) : product.fullName}. `
        + `${earlier} purchase${earlier === 1 ? '' : 's'} linked.`);
      setPickingId(null);
      setTexts((list) => (list ?? []).filter((t) => t.id !== text.id));
      onLinked(result.product);
    } catch (e) {
      setError(errorText(e, 'Could not link this text.'));
    }
  }

  async function setAside(text: UnlinkedReceiptText) {
    const ok = await confirmDialog({
      title: `"${text.text}" is not a product?`,
      message: 'It leaves this list, e.g. a bag or a deposit. Receipts with it stay as they are.',
      confirmLabel: 'Not a product',
    });
    if (!ok) return;
    setError(null);
    try {
      await setAsideReceiptText(text.id);
      setTexts((list) => (list ?? []).filter((t) => t.id !== text.id));
    } catch (e) {
      setError(errorText(e, 'Could not set this text aside.'));
    }
  }

  if (!texts || (texts.length === 0 && !done && !error)) return null;

  return (
    <section className="flex flex-col gap-2">
      <PanelHeader
        title="To link"
        count={texts.length}
        action={(
          <RoundAction label="Refresh" onClick={() => setMine((n) => n + 1)}>
            <RoundIcon name="refresh" />
          </RoundAction>
        )}
      />
      <p className="text-[12px] text-[#7d8590] -mt-1">Seen on receipts, not linked to a product yet. Most seen first.</p>
      {done && <p className="text-[12px] text-[#3fb950]">{done}</p>}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {texts.map((text) => (
        <div key={text.id} className="rounded-xl border border-dashed border-white/15 p-3">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-[13px] text-[#e6edf3]">{text.text}</div>
              <div className="truncate text-[12px] text-[#7d8590]">
                {[text.storeName, text.storeCountry, `seen ${text.seen} time${text.seen === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
              </div>
            </div>
            {pickingId === text.id ? (
              <CancelAction onClick={() => setPickingId(null)} />
            ) : (
              <>
                <RoundAction label={`Link ${text.text}`} onClick={() => { setDone(null); setPickingId(text.id); }}>
                  <RoundIcon name="link" />
                </RoundAction>
                <RoundAction label={`${text.text} is not a product`} danger onClick={() => { void setAside(text); }}>
                  <RoundIcon name="block" />
                </RoundAction>
              </>
            )}
          </div>
          {pickingId === text.id && <ItemPicker onPick={(product, itemId) => { void link(text, product, itemId); }} />}
        </div>
      ))}
    </section>
  );
}

/** Finds the product item (brand and size) a receipt text is. */
function ItemPicker({ onPick }: { onPick: (product: AdminProduct, itemId: string) => void }) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<AdminProduct[]>([]);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      listAdminProducts(query)
        .then((next) => { if (live) setProducts(next); })
        .catch(() => { if (live) setProducts([]); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [query]);

  const rows = products.flatMap((product) => product.items.map((item) => ({ product, item }))).slice(0, 8);
  const empty = products.filter((p) => p.items.length === 0).slice(0, 3);

  return (
    <div className="mt-2 flex flex-col gap-1">
      <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find the product or brand" aria-label="Find the product" className={`${INPUT} w-full`} />
      {rows.map(({ product, item }) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onPick(product, item.id)}
          className="flex items-center gap-2 px-1.5 py-2 rounded-lg text-left text-[13px] hover:bg-white/5"
        >
          <span className="flex-1 truncate">{itemLabel(product, item)}</span>
          <span className="shrink-0 text-[12px] text-[#7d8590]">{product.country ?? 'All'}</span>
        </button>
      ))}
      {empty.map((product) => (
        <p key={product.id} className="px-1.5 py-1 text-[12px] text-[#7d8590]">{product.fullName}: add a brand and size to it first.</p>
      ))}
      {rows.length === 0 && empty.length === 0 && (
        <p className="px-1.5 py-2 text-[12px] text-[#7d8590]">No product found. Add it below, then link this text.</p>
      )}
    </div>
  );
}
