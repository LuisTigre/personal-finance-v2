import { useEffect, useState } from 'react';
import WebLogo from '../components/WebLogo';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { formatMoney } from '../lib/currency';
import { getPrices, type ProductPrice, type StorePrice } from '../api/priceService';

const INPUT = 'h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 min-w-0';

/** Price per kilo for things sold by weight; per item otherwise. */
function perUnit(product: ProductPrice): string {
  return product.baseUnit === 'KG' ? ' /kg' : '';
}

function shortDate(iso?: string | null): string | undefined {
  if (!iso) return undefined;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function StoreTile({ store }: { store: Pick<StorePrice, 'storeName' | 'acronym' | 'logoUrl' | 'primaryColor'> }) {
  const text = (store.acronym || store.storeName.charAt(0) || '?').slice(0, 5);
  return (
    <div
      className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden text-[11px] font-bold text-white"
      style={{ background: store.logoUrl ? 'transparent' : (store.primaryColor || '#30363d') }}
    >
      <WebLogo src={store.logoUrl} fallback={text} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
    </div>
  );
}

/**
 * Where the products you buy are cheapest. Built from your receipts once their lines point at the
 * shared product list; other people's purchases only count as a typical price per store.
 */
export default function Prices() {
  const { currentEnvironmentId } = useEnvironment();
  const [products, setProducts] = useState<ProductPrice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentEnvironmentId) return;
    let live = true;
    getPrices(currentEnvironmentId)
      .then((next) => { if (live) { setProducts(next); setError(null); } })
      .catch(() => { if (live) setError('Could not load your prices.'); });
    return () => { live = false; };
  }, [currentEnvironmentId]);

  const needle = query.trim().toLowerCase();
  const shown = (products ?? []).filter((p) => !needle
    || [p.productName, p.brand, p.packageSize, ...p.stores.map((s) => s.storeName)].some((v) => (v ?? '').toLowerCase().includes(needle)));
  const cheaper = (products ?? []).filter((p) => p.saving);

  return (
    <div className="flex-1 overflow-y-auto bg-[#010810] text-white font-public-sans">
      <div className="max-w-3xl mx-auto px-4 md:px-8 py-5 pb-28 flex flex-col gap-4">
        <div className="hidden md:block">
          <h1 className="text-[22px] font-bold">Prices</h1>
          <p className="text-[13px] text-[#7d8590]">Where the products you buy are cheapest, from your receipts.</p>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
        {!products && !error && <p className="py-12 text-center text-sm text-[#7d8590]">Loading...</p>}

        {products && products.length === 0 && (
          <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
            <p className="text-[14px] font-semibold">No prices yet</p>
            <p className="mt-1 text-[12px] text-[#7d8590]">
              Keep scanning receipts. Each line shows up here once it is matched to a product.
            </p>
          </div>
        )}

        {products && products.length > 0 && (
          <>
            <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3 flex items-center gap-3">
              <span className="material-symbols-outlined text-[22px] text-[#3fb950]">savings</span>
              <p className="text-[13px] text-[#c9d1d9]">
                {cheaper.length
                  ? `${cheaper.length} of ${products.length} product${products.length === 1 ? '' : 's'} you buy ${cheaper.length === 1 ? 'is' : 'are'} cheaper at another store.`
                  : `You already buy your ${products.length} product${products.length === 1 ? '' : 's'} where they are cheapest.`}
              </p>
            </div>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-[#7d8590]">search</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a product or store" aria-label="Find a product" className={`${INPUT} w-full pl-9`} />
            </div>
            {shown.length === 0 && <p className="py-8 text-center text-sm text-[#7d8590]">No product found.</p>}
            <div className="flex flex-col gap-3">
              {shown.map((product) => (
                <ProductCard
                  key={product.itemId}
                  product={product}
                  open={openId === product.itemId}
                  onToggle={() => setOpenId(openId === product.itemId ? null : product.itemId)}
                />
              ))}
            </div>
            <p className="text-[11px] text-[#4e617d]">
              Prices are per item, or per kg for things sold by weight. “Typical” is what other people usually paid at that store
              in the last 90 days, shown only when several of them bought it there. Nobody sees your purchases.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function ProductCard({ product, open, onToggle }: { product: ProductPrice; open: boolean; onToggle: () => void }) {
  const money = (n: number) => formatMoney(n, product.currency);
  const variant = [product.brand, product.packageSize].filter(Boolean).join(' ');
  const last = [
    `${product.purchases}×`,
    product.lastStoreName ? `last ${money(product.lastUnitPrice)}${perUnit(product)} at ${product.lastStoreName}` : undefined,
    shortDate(product.lastDate),
  ].filter(Boolean).join(' · ');

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-center gap-3 text-left">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold">
            {product.productName}{variant && <span className="font-normal text-[#7d8590]"> · {variant}</span>}
          </div>
          <div className="truncate text-[12px] text-[#7d8590]">{last}</div>
          {product.saving ? (
            <div className="mt-1 text-[12px] font-semibold text-[#3fb950]">
              {money(product.saving)} cheaper at {product.cheapestStoreName}
            </div>
          ) : product.stores.length > 1 ? (
            <div className="mt-1 text-[12px] text-[#7d8590]">Cheapest where you bought it last</div>
          ) : null}
        </div>
        <span className="material-symbols-outlined text-[20px] text-[#7d8590]">{open ? 'expand_less' : 'expand_more'}</span>
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-1">
          {product.stores.map((store, index) => (
            <div key={store.storeId} className="flex items-center gap-2.5 py-1.5">
              <StoreTile store={store} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px]">{store.storeName}</div>
                <div className="truncate text-[11px] text-[#7d8590]">
                  {[
                    store.yourUnitPrice != null ? `You ${money(store.yourUnitPrice)}${store.yourLastDate ? `, ${shortDate(store.yourLastDate)}` : ''}` : undefined,
                    store.othersUnitPrice != null ? `Typical ${money(store.othersUnitPrice)}` : undefined,
                  ].filter(Boolean).join(' · ')}
                </div>
              </div>
              {index === 0 && product.stores.length > 1 && (
                <span className="shrink-0 rounded-full bg-[#3fb950]/15 px-2 py-0.5 text-[11px] font-semibold text-[#3fb950]">Cheapest</span>
              )}
              <div className="shrink-0 text-[13px] font-semibold tabular-nums">{money(store.unitPrice)}{perUnit(product)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
