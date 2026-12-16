import { useEffect, useState } from 'react';
import CountryField from './CountryField';
import { confirmDialog } from '../Shared/confirmDialog';
import { countryFlag } from '../../lib/adminCountries';
import {
  addProductItem,
  addReceiptText,
  createAdminProduct,
  deleteReceiptText,
  listAdminProducts,
  searchCatalogStores,
  updateAdminProduct,
  updateProductItem,
  type AdminProduct,
  type BaseUnit,
  type CatalogStore,
  type ProductItem,
} from '../../api/catalogService';

const INPUT = 'h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 min-w-0';
const UNITS: Array<{ value: BaseUnit; label: string }> = [
  { value: 'UNIT', label: 'Unit' },
  { value: 'KG', label: 'Kg' },
  { value: 'L', label: 'Litre' },
];

function errorText(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

/**
 * The shared product catalogue: a product (Milk), its brands and sizes (Mlekovita 1 L), and how
 * each store prints them on receipts. Prices can only be compared once receipts point here.
 */
export default function ProductsPanel() {
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      listAdminProducts(query)
        .then((next) => { if (live) { setProducts(next); setError(null); } })
        .catch(() => { if (live) setError('Could not load the products.'); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [query, reload]);

  const refresh = () => setReload((n) => n + 1);
  const replace = (next: AdminProduct) => setProducts((list) => (list ?? []).map((p) => (p.id === next.id ? next : p)));

  return (
    <div className="flex flex-col gap-4">
      {adding ? (
        <ProductForm
          onCancel={() => setAdding(false)}
          onSaved={(created) => { setAdding(false); setQuery(''); setOpenId(created.id); refresh(); }}
        />
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="h-11 rounded-xl border border-dashed border-[#5b96f1]/50 text-[13px] font-semibold text-[#5b96f1] flex items-center justify-center gap-1.5">
          <span className="material-symbols-outlined text-[18px]">add</span>
          New product
        </button>
      )}
      <div className="relative">
        <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-[#7d8590]">search</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a product, brand, barcode or receipt text" aria-label="Find a product" className={`${INPUT} w-full pl-9`} />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {products && products.length === 0 && <p className="py-8 text-center text-sm text-[#7d8590]">No product found.</p>}
      <div className="flex flex-col gap-3">
        {products?.map((product) => (
          <ProductRow
            key={product.id}
            product={product}
            open={openId === product.id}
            onToggle={() => setOpenId(openId === product.id ? null : product.id)}
            onChanged={replace}
          />
        ))}
      </div>
    </div>
  );
}

function ProductForm({ product, onCancel, onSaved }: {
  product?: AdminProduct;
  onCancel: () => void;
  onSaved: (product: AdminProduct) => void;
}) {
  const [name, setName] = useState(product?.fullName ?? '');
  const [country, setCountry] = useState(product?.country ?? '');
  const [unit, setUnit] = useState<BaseUnit>(product?.baseUnit ?? 'UNIT');
  const [essential, setEssential] = useState(product?.essential ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(product
        ? await updateAdminProduct(product.id, {
          fullName: name.trim() !== product.fullName ? name.trim() : undefined,
          country: country !== (product.country ?? '') ? country : undefined,
          baseUnit: unit !== product.baseUnit ? unit : undefined,
          essential: essential !== product.essential ? essential : undefined,
        })
        : await createAdminProduct({ fullName: name.trim(), country: country || undefined, baseUnit: unit, essential }));
    } catch (e) {
      setError(errorText(e, 'Could not save the product.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rounded-xl border border-[#5b96f1]/40 bg-[#0d1117] p-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold">{product ? `Edit ${product.fullName}` : 'New product'}</div>
          <div className="text-[12px] text-[#7d8590]">A product groups brands and sizes, e.g. Milk.</div>
        </div>
        <button type="button" aria-label="Cancel" onClick={onCancel} className="shrink-0 w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-[#7d8590] hover:text-white">
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
      <label className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Name
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Milk" aria-label="Product name" className={INPUT} />
      </label>
      <div className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Country
        <CountryField value={country} allowAll onChange={(code) => setCountry(code)} />
      </div>
      <div className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Prices compared by
        <div className="flex gap-2" role="radiogroup" aria-label="Unit">
          {UNITS.map((u) => (
            <button
              key={u.value}
              type="button"
              role="radio"
              aria-checked={unit === u.value}
              onClick={() => setUnit(u.value)}
              className={`flex-1 h-9 rounded-lg border text-[13px] ${unit === u.value ? 'border-[#5b96f1] bg-[#5b96f1]/15 text-white' : 'border-white/10 text-[#c9d1d9]'}`}
            >
              {u.label}
            </button>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-[13px] text-[#c9d1d9]">
        <input type="checkbox" checked={essential} onChange={(e) => setEssential(e.target.checked)} className="w-4 h-4 accent-[#5b96f1]" />
        Everyday need (milk, bread, water...)
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button type="submit" disabled={busy || !name.trim()} className="h-10 rounded-lg bg-[#5b96f1] text-[13px] font-semibold text-white disabled:opacity-40">
        {busy ? 'Saving...' : product ? 'Save' : 'Add product'}
      </button>
    </form>
  );
}

function ProductRow({ product, open, onToggle, onChanged }: {
  product: AdminProduct;
  open: boolean;
  onToggle: () => void;
  onChanged: (product: AdminProduct) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [barcode, setBarcode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unit = UNITS.find((u) => u.value === product.baseUnit)?.label;
  const meta = [product.country ?? 'All countries', unit, product.essential ? 'Everyday' : undefined,
    `${product.items.length} brand${product.items.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ');

  async function addItem() {
    if (!brand.trim()) return;
    setBusy(true);
    setError(null);
    try {
      onChanged(await addProductItem(product.id, { brand: brand.trim(), packageSize: size.trim() || undefined, barcode: barcode.trim() || undefined }));
      setBrand(''); setSize(''); setBarcode('');
    } catch (e) {
      setError(errorText(e, 'Could not add the brand.'));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return <ProductForm product={product} onCancel={() => setEditing(false)} onSaved={(next) => { setEditing(false); onChanged(next); }} />;
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex-1 min-w-0 flex items-center gap-3 text-left">
          <div className="shrink-0 w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center text-[20px]" aria-hidden>
            {product.country ? countryFlag(product.country) : '🛒'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold">{product.fullName}</div>
            <div className="truncate text-[12px] text-[#7d8590]">{meta}</div>
          </div>
          <span className="material-symbols-outlined text-[20px] text-[#7d8590]">{open ? 'expand_less' : 'expand_more'}</span>
        </button>
        <button type="button" aria-label={`Edit ${product.fullName}`} onClick={() => setEditing(true)} className="shrink-0 w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-[#7d8590] hover:text-white">
          <span className="material-symbols-outlined text-[18px]">edit</span>
        </button>
      </div>

      {open && (
        <div className="mt-3 flex flex-col gap-3">
          {product.items.map((item) => <ItemCard key={item.id} item={item} onChanged={onChanged} />)}
          <form className="rounded-lg border border-dashed border-white/15 p-2.5 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void addItem(); }}>
            <div className="text-[12px] font-semibold text-[#c9d1d9]">Add a brand and size</div>
            <div className="flex gap-2">
              <input value={brand} maxLength={120} onChange={(e) => setBrand(e.target.value)} placeholder="Mlekovita" aria-label="Brand" className={`${INPUT} flex-1`} />
              <input value={size} maxLength={64} onChange={(e) => setSize(e.target.value)} placeholder="1 L" aria-label="Size" className={`${INPUT} w-20`} />
            </div>
            <div className="flex gap-2">
              <input value={barcode} inputMode="numeric" maxLength={14} onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ''))} placeholder="Barcode (optional)" aria-label="Barcode" className={`${INPUT} flex-1`} />
              <button type="submit" disabled={busy || !brand.trim()} className="shrink-0 h-10 px-3 rounded-lg border border-[#5b96f1]/40 text-[13px] font-semibold text-[#5b96f1] disabled:opacity-40">
                Add
              </button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
          </form>
        </div>
      )}
    </div>
  );
}

function ItemCard({ item, onChanged }: { item: ProductItem; onChanged: (product: AdminProduct) => void }) {
  const [editing, setEditing] = useState(false);
  const [brand, setBrand] = useState(item.brand);
  const [size, setSize] = useState(item.packageSize ?? '');
  const [barcode, setBarcode] = useState(item.barcode ?? '');
  const [store, setStore] = useState<CatalogStore | null>(null);
  const [text, setText] = useState('');
  /** Receipt texts removed here, hidden until the list reloads. */
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(label: string, action: () => Promise<AdminProduct | void>) {
    setBusy(label);
    setError(null);
    try {
      const next = await action();
      if (next) onChanged(next);
      return true;
    } catch (e) {
      setError(errorText(e, 'Could not save.'));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const ok = await run('save', () => updateProductItem(item.id, {
      brand: brand.trim() !== item.brand ? brand.trim() : undefined,
      packageSize: size !== (item.packageSize ?? '') ? size : undefined,
      barcode: barcode !== (item.barcode ?? '') ? barcode : undefined,
    }));
    if (ok) setEditing(false);
  }

  async function addText() {
    if (!store || !text.trim()) return;
    const ok = await run('text', () => addReceiptText(item.id, store.id, text.trim()));
    if (ok) setText('');
  }

  async function removeText(id: string, value: string) {
    if (!(await confirmDialog({ title: `Remove "${value}"?`, message: 'Receipts with this text will no longer point at this item.', confirmLabel: 'Remove' }))) return;
    const ok = await run(`del:${id}`, () => deleteReceiptText(id));
    if (ok) setRemoved((ids) => [...ids, id]);
  }
  const texts = item.receiptTexts.filter((t) => !removed.includes(t.id));

  const meta = [item.packageSize, item.barcode, `${item.purchases} purchase${item.purchases === 1 ? '' : 's'}`].filter(Boolean).join(' · ');

  return (
    <div className="rounded-lg bg-white/[0.03] border border-white/5 p-2.5">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold">{item.brand}</div>
          <div className="truncate text-[12px] text-[#7d8590]">{meta}</div>
        </div>
        <button
          type="button"
          aria-label={editing ? 'Save' : `Edit ${item.brand}`}
          disabled={busy === 'save'}
          onClick={() => { if (editing) void save(); else setEditing(true); }}
          className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${editing ? 'bg-[#5b96f1]/15 text-[#5b96f1]' : 'bg-white/5 text-[#7d8590] hover:text-white'}`}
        >
          <span className="material-symbols-outlined text-[16px]">{editing ? 'check' : 'edit'}</span>
        </button>
        {editing && (
          <button type="button" aria-label="Cancel" onClick={() => { setEditing(false); setBrand(item.brand); setSize(item.packageSize ?? ''); setBarcode(item.barcode ?? ''); }} className="shrink-0 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-[#7d8590] hover:text-white">
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        )}
      </div>
      {editing && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex gap-2">
            <input value={brand} maxLength={120} onChange={(e) => setBrand(e.target.value)} aria-label="Edit brand" className={`${INPUT} flex-1`} />
            <input value={size} maxLength={64} onChange={(e) => setSize(e.target.value)} aria-label="Edit size" className={`${INPUT} w-20`} />
          </div>
          <input value={barcode} inputMode="numeric" maxLength={14} onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ''))} placeholder="Barcode" aria-label="Edit barcode" className={INPUT} />
        </div>
      )}

      <div className="mt-2 text-[12px] text-[#7d8590]">On receipts</div>
      {texts.length > 0 && (
        <div className="mt-1 flex flex-col gap-1">
          {texts.map((t) => (
            <div key={t.id} className="flex items-center gap-2 text-[12px]">
              <span className="shrink-0 text-[#7d8590]">{t.storeName}</span>
              <span className="flex-1 min-w-0 truncate font-mono text-[#c9d1d9]">{t.text}</span>
              <button type="button" aria-label={`Remove ${t.text}`} disabled={busy === `del:${t.id}`} onClick={() => { void removeText(t.id, t.text); }} className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[#7d8590] hover:text-white">
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          ))}
        </div>
      )}
      <form className="mt-2 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void addText(); }}>
        <StorePicker value={store} onChange={setStore} />
        <div className="flex gap-2">
          <input value={text} maxLength={512} onChange={(e) => setText(e.target.value)} placeholder="Text as printed on the receipt" aria-label="Receipt text" className={`${INPUT} flex-1 font-mono text-[13px]`} />
          <button type="submit" disabled={!store || !text.trim() || busy === 'text'} className="shrink-0 h-10 px-3 rounded-lg border border-[#5b96f1]/40 text-[13px] font-semibold text-[#5b96f1] disabled:opacity-40">
            Add
          </button>
        </div>
      </form>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}

/** Finds a store by name for a receipt text. */
function StorePicker({ value, onChange }: { value: CatalogStore | null; onChange: (store: CatalogStore | null) => void }) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<CatalogStore[]>([]);

  useEffect(() => {
    if (value || query.trim().length < 2) return;
    let live = true;
    const timer = window.setTimeout(() => {
      searchCatalogStores(query)
        .then((next) => { if (live) setFound(next.slice(0, 6).map((s) => s.store)); })
        .catch(() => { if (live) setFound([]); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [query, value]);

  if (value) {
    return (
      <div className="flex items-center gap-2 h-10 px-2.5 rounded-lg bg-white/5 border border-white/10 text-[13px]">
        <span className="material-symbols-outlined text-[16px] text-[#7d8590]">storefront</span>
        <span className="flex-1 truncate">{value.fullName}{value.country ? ` · ${value.country}` : ''}</span>
        <button type="button" aria-label="Change store" onClick={() => { onChange(null); setQuery(''); setFound([]); }} className="w-6 h-6 rounded-full flex items-center justify-center text-[#7d8590] hover:text-white">
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Store whose receipts print it" aria-label="Receipt store" className={`${INPUT} w-full`} />
      {query.trim().length >= 2 && found.length > 0 && (
        <div className="mt-1 rounded-lg border border-white/10 bg-[#161b22] overflow-hidden">
          {found.map((s) => (
            <button key={s.id} type="button" onClick={() => onChange(s)} className="w-full text-left px-2.5 py-2 text-[13px] hover:bg-white/5">
              {s.fullName}{s.country ? <span className="text-[#7d8590]"> · {s.country}</span> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
