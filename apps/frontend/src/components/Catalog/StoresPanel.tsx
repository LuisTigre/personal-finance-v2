import { useEffect, useState } from 'react';
import WebLogo from '../WebLogo';
import LinkField from './LinkField';
import CountryField from './CountryField';
import RoundAction, { RoundIcon } from '../Shared/RoundAction';
import { AddAction, CancelAction, HiddenSubmit, PanelHeader, SaveAction } from './AdminActions';
import { confirmDialog } from '../Shared/confirmDialog';
import {
  addMerchantPattern,
  createCatalogStore,
  getStoreCountries,
  importCatalogStores,
  linkOldPaymentsToStores,
  deleteMerchantPattern,
  mergeCatalogStore,
  searchCatalogStores,
  testMerchantText,
  type CatalogStore,
  type MerchantPreview,
  type StoreCountry,
  type StoreAdmin,
  type StoreImportResult,
  type StoreImportStatus,
} from '../../api/catalogService';

const INPUT = 'h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 min-w-0';

function errorText(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function StoreTile({ store, size = 44 }: { store: CatalogStore; size?: number }) {
  const text = (store.acronym || store.fullName.charAt(0) || '?').slice(0, 5);
  return (
    <div
      className="shrink-0 rounded-xl flex items-center justify-center overflow-hidden text-[13px] font-bold"
      style={{ width: size, height: size, background: store.logoUrl ? 'transparent' : (store.primaryColor || '#30363d'), color: store.secondaryColor || '#fff' }}
    >
      <WebLogo src={store.logoUrl} fallback={text} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
    </div>
  );
}

/**
 * Admins find a store, see the bank spellings that point at it, add rules that send bank text to
 * it (e.g. "ZABKA" in PL), test a bank text, and fold a duplicate store into the right one.
 */
export default function StoresPanel({ initialCountry = '' }: { initialCountry?: string }) {
  const [query, setQuery] = useState('');
  const [stores, setStores] = useState<StoreAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [country, setCountry] = useState(initialCountry);
  const [countries, setCountries] = useState<StoreCountry[]>([]);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      searchCatalogStores(query, country)
        .then((found) => { if (live) { setStores(found); setError(null); } })
        .catch(() => { if (live) setError('Could not load the stores.'); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [query, country, reload]);

  useEffect(() => {
    let live = true;
    getStoreCountries().then((next) => { if (live) setCountries(next); }).catch(() => undefined);
    return () => { live = false; };
  }, [reload]);

  const refresh = () => setReload((n) => n + 1);

  const [linking, setLinking] = useState(false);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);

  /** Payments that came in before their store had a rule or was verified get linked now. */
  async function linkOld() {
    if (linking) return;
    const ok = await confirmDialog({
      title: 'Link old payments to stores?',
      message: 'Payments with no store yet whose bank text matches a rule or a verified store are linked to it and show its name, like new payments. The bank text is kept. Payments that already have a store are not changed.',
      confirmLabel: 'Link',
      danger: false,
    });
    if (!ok) return;
    setLinking(true);
    setLinkNotice(null);
    try {
      const result = await linkOldPaymentsToStores();
      setLinkNotice(result.linked === 0
        ? `No old payments to link (${result.checked} without a store checked).`
        : `Linked ${result.linked} old payment${result.linked === 1 ? '' : 's'} to ${result.stores} store${result.stores === 1 ? '' : 's'}. ${result.checked - result.linked} still have no store.`);
      refresh();
    } catch {
      setLinkNotice('Could not link old payments.');
    } finally {
      setLinking(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <TestBox />
      <PanelHeader
        title="Stores"
        action={!adding && !importing && (
          <div className="flex items-center gap-2">
            <RoundAction label="Import stores" onClick={() => setImporting(true)}>
              <RoundIcon name="upload_file" />
            </RoundAction>
            <RoundAction label="Link old payments" onClick={() => { void linkOld(); }}>
              <RoundIcon name={linking ? 'progress_activity' : 'link'} />
            </RoundAction>
            <AddAction label="Add store" onClick={() => setAdding(true)} />
          </div>
        )}
      />
      {linkNotice && <p className="-mt-2 text-[12px] text-[#7d8590]" role="status">{linkNotice}</p>}
      {importing && (
        <ImportStoresForm
          onClose={() => setImporting(false)}
          onImported={() => { setQuery(''); refresh(); }}
        />
      )}
      {adding && (
        <NewStoreForm
          defaultCountry={country && country !== '-' ? country : ''}
          onCancel={() => setAdding(false)}
          onCreated={(created) => { setAdding(false); setQuery(''); setCountry(created.store.country ?? '-'); setOpenId(created.store.id); refresh(); }}
        />
      )}
      {countries.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto -mx-1 px-1" aria-label="Country">
          {[{ country: '', label: 'All' }, ...countries.map((c) => ({ country: c.country ?? '-', label: c.country ?? 'No country', stores: c.stores }))].map((chip) => (
            <button
              key={chip.country || 'all'}
              type="button"
              aria-pressed={country === chip.country}
              onClick={() => setCountry(chip.country)}
              className={`shrink-0 h-8 px-3 rounded-full border text-[12px] ${country === chip.country ? 'border-[#5b96f1] bg-[#5b96f1]/15 text-white' : 'border-white/10 text-[#c9d1d9]'}`}
            >
              {chip.label}{'stores' in chip && <span className="text-[#7d8590]"> {chip.stores}</span>}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-[#7d8590]">search</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a store, bank text or rule"
          aria-label="Find a store"
          className={`${INPUT} w-full pl-9`}
        />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {stores && stores.length === 0 && <p className="py-8 text-center text-sm text-[#7d8590]">No store found.</p>}
      <div className="flex flex-col gap-3">
        {stores?.map((item) => (
          <StoreRow
            key={item.store.id}
            item={item}
            open={openId === item.store.id}
            onToggle={() => setOpenId(openId === item.store.id ? null : item.store.id)}
            onChanged={refresh}
            onMerged={() => { setOpenId(null); refresh(); }}
          />
        ))}
      </div>
    </div>
  );
}

function NewStoreForm({ defaultCountry, onCancel, onCreated }: {
  defaultCountry: string;
  onCancel: () => void;
  onCreated: (created: StoreAdmin) => void;
}) {
  const [name, setName] = useState('');
  const [acronym, setAcronym] = useState('');
  const [country, setCountry] = useState(defaultCountry);
  const [color, setColor] = useState('#30363d');
  const [logo, setLogo] = useState('');
  const [rule, setRule] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    if (!name.trim()) { setError('Type the store name.'); return; }
    setBusy(true);
    setError(null);
    try {
      onCreated(await createCatalogStore({
        fullName: name.trim(),
        acronym: acronym.trim() || undefined,
        country: country.trim() || undefined,
        logoUrl: logo.trim() || undefined,
        primaryColor: color !== '#30363d' ? color : undefined,
        patterns: rule.trim() ? [rule.trim()] : undefined,
      }));
    } catch (e) {
      setError(errorText(e, 'Could not add the store.'));
    } finally {
      setBusy(false);
    }
  }

  const preview: CatalogStore = { id: 'new', fullName: name || '?', acronym: acronym || undefined, primaryColor: color, logoUrl: logo || undefined, verified: true };

  return (
    <form className="rounded-xl border border-[#5b96f1]/40 bg-[#0d1117] p-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="flex items-center gap-3">
        <StoreTile store={preview} />
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold">New store</div>
          <div className="text-[12px] text-[#7d8590]">Starts verified. Payments that match it arrive with its name and logo.</div>
        </div>
        <SaveAction label="Add store" onClick={() => { void save(); }} />
        <CancelAction onClick={onCancel} />
      </div>
      <label className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Name
        <input autoFocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Pingo Doce" className={INPUT} />
      </label>
      <div className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Country
        <CountryField value={country} allowAll onChange={(code) => setCountry(code)} />
      </div>
      <div className="flex gap-2">
        <label className="flex flex-col gap-1 text-xs text-[#7d8590] flex-1 min-w-0">
          Acronym
          <input value={acronym} maxLength={5} onChange={(e) => setAcronym(e.target.value.slice(0, 5))} placeholder="From name" className={INPUT} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#7d8590] w-14">
          Colour
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour" className="h-10 w-full rounded-lg bg-white/5 border border-white/10 p-1" />
        </label>
      </div>
      <div className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Logo link
        <LinkField value={logo} onChange={setLogo} />
      </div>
      <label className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Rule (optional)
        <input value={rule} maxLength={120} onChange={(e) => setRule(e.target.value)} placeholder="Bank text, e.g. PINGO DOCE" className={INPUT} />
        <span className="text-[11px]">Bank text with these words goes to this store{country ? ` in ${country}` : ''}.</span>
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <HiddenSubmit />
    </form>
  );
}

const IMPORT_EXAMPLE = `name; country; rules; badge; colour; logo
Pingo Doce; PT; PINGO DOCE|PD LISBOA; PD; #1b8a3a
Kero; AO; KERO|HIPER KERO`;

const STATUS_LOOK: Record<StoreImportStatus, { label: string; icon: string; color: string }> = {
  READY: { label: 'New', icon: 'add_circle', color: '#5b96f1' },
  CREATED: { label: 'Added', icon: 'check_circle', color: '#3fb950' },
  EXISTS: { label: 'Already there', icon: 'remove_circle', color: '#7d8590' },
  DUPLICATE: { label: 'Repeated', icon: 'content_copy', color: '#7d8590' },
  INVALID: { label: 'Fix', icon: 'error', color: '#f85149' },
};

/**
 * Admins paste or pick a list of stores (one per line), check it first, then add every new store
 * in one go. Lines that are already in the catalog or have a mistake are shown and skipped.
 */
function ImportStoresForm({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<StoreImportResult | null>(null);
  const [done, setDone] = useState<StoreImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const result = done ?? checked;

  function changeText(next: string) {
    setText(next);
    setChecked(null);
    setDone(null);
    setError(null);
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 512 * 1024) { setError('This file is too big. Keep it under 500 stores.'); return; }
    changeText(await file.text());
  }

  async function save() {
    if (busy) return;
    if (done) { onClose(); return; }
    if (!text.trim()) { setError('Paste a list of stores or pick a file.'); return; }
    setBusy(true);
    setError(null);
    try {
      if (!checked) {
        setChecked(await importCatalogStores(text, true));
        return;
      }
      if (checked.ready === 0) { setError('Nothing new to add. Fix the lines marked Fix, or close.'); return; }
      const ok = await confirmDialog({
        title: `Add ${plural(checked.ready, 'store')}?`,
        message: 'They start verified, with their rules. Lines that are already there, repeated or need a fix are skipped.',
        confirmLabel: 'Add',
        danger: false,
      });
      if (!ok) return;
      const imported = await importCatalogStores(text, false);
      setDone(imported);
      if (imported.ready > 0) onImported();
    } catch (e) {
      setError(errorText(e, 'Could not read this list.'));
    } finally {
      setBusy(false);
    }
  }

  const step = done ? 'Done' : checked ? `Add ${plural(checked.ready, 'store')}` : 'Check list';
  const summary = result && (done
    ? `Added ${plural(result.ready, 'store')}.`
    : `${plural(result.ready, 'new store')} ready to add.`)
    + (result && result.skipped ? ` ${result.skipped} already there or repeated.` : '')
    + (result && result.invalid ? ` ${result.invalid} to fix.` : '');

  return (
    <form className="rounded-xl border border-[#5b96f1]/40 bg-[#0d1117] p-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="flex items-center gap-3">
        <div className="shrink-0 w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center">
          <span className="material-symbols-outlined text-[22px] text-[#5b96f1]">upload_file</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold">Import stores</div>
          <div className="text-[12px] text-[#7d8590]">{busy ? 'Working…' : step}</div>
        </div>
        <SaveAction label={step} onClick={() => { void save(); }} />
        {!done && <CancelAction onClick={onClose} />}
      </div>
      {!done && (
        <>
          <p className="text-[12px] text-[#7d8590]">
            One store per line: name; country; rules (split with |); badge; colour; logo link. Only the name is needed.
            A first line starting with “name” and lines starting with # are skipped.
          </p>
          <textarea
            autoFocus
            value={text}
            onChange={(e) => changeText(e.target.value)}
            placeholder={IMPORT_EXAMPLE}
            aria-label="Stores to import"
            rows={6}
            spellCheck={false}
            className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-2 text-[13px] font-mono text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 resize-y"
          />
          <label className="self-start inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-white/10 text-[12px] text-[#c9d1d9] cursor-pointer">
            <span className="material-symbols-outlined text-[16px]">attach_file</span>
            Pick a CSV file
            <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {result && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-[#c9d1d9]" role="status">{summary}</p>
          <ul className="flex flex-col divide-y divide-white/5 rounded-lg border border-white/10 max-h-80 overflow-y-auto">
            {result.rows.map((row) => {
              const look = STATUS_LOOK[row.status];
              return (
                <li key={row.line} className="flex items-start gap-2 px-2.5 py-2">
                  <span className="material-symbols-outlined text-[18px] mt-0.5" style={{ color: look.color }}>{look.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <span className="truncate text-[13px] font-semibold">{row.name || '(no name)'}</span>
                      {row.country && <span className="text-[12px] text-[#7d8590]">{row.country}</span>}
                    </div>
                    {row.rules.length > 0 && <div className="truncate text-[12px] text-[#7d8590]">Rules: {row.rules.join(', ')}</div>}
                    {row.message && <div className="text-[12px]" style={{ color: row.status === 'INVALID' ? '#f85149' : '#7d8590' }}>{row.message}</div>}
                  </div>
                  <span className="shrink-0 text-[11px] text-[#7d8590]">Line {row.line} · <span style={{ color: look.color }}>{look.label}</span></span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <HiddenSubmit />
    </form>
  );
}

function TestBox() {
  const [text, setText] = useState('');
  const [country, setCountry] = useState('');
  const [result, setResult] = useState<MerchantPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function test() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await testMerchantText(text, country));
    } catch (e) {
      setError(errorText(e, 'Could not test this text.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <div className="text-[13px] font-semibold mb-0.5">Test a bank text</div>
      <p className="text-[12px] text-[#7d8590] mb-2">See which store a payment with this text goes to.</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void test(); }}>
        <input value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} placeholder="ZABKA Z7180 K.1" aria-label="Bank text" className={`${INPUT} flex-1`} />
        <input value={country} maxLength={2} onChange={(e) => { setCountry(e.target.value.toUpperCase().slice(0, 2)); setResult(null); }} placeholder="PL" aria-label="Country" className={`${INPUT} w-14 text-center`} />
        <div className="self-center">
          <RoundAction label="Test" onClick={() => { void test(); }}>
            <RoundIcon name="arrow_forward" />
          </RoundAction>
        </div>
        <HiddenSubmit />
      </form>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      {result && (
        <div className="mt-3 flex items-center gap-2 text-[13px]">
          <span className="material-symbols-outlined text-[18px] text-[#7d8590]">arrow_forward</span>
          {result.store ? (
            <>
              <StoreTile store={result.store} size={28} />
              <span className="font-semibold truncate">{result.store.fullName}</span>
              {result.store.country && <span className="text-[#7d8590]">{result.store.country}</span>}
            </>
          ) : (
            <span className="text-[#c9d1d9] min-w-0">
              New store <span className="font-semibold text-white">{result.newStoreName}</span>
              <span className="block text-[12px] text-[#7d8590]">No store or rule matches. Add a rule to a store below to send it there.</span>
            </span>
          )}
        </div>
      )}
      {result && result.cleaned && result.cleaned !== result.text && (
        <p className="mt-1 text-[12px] text-[#7d8590]">Read as: {result.cleaned}</p>
      )}
    </div>
  );
}

function StoreRow({ item, open, onToggle, onChanged, onMerged }: {
  item: StoreAdmin;
  open: boolean;
  onToggle: () => void;
  onChanged: () => void;
  onMerged: () => void;
}) {
  const { store } = item;
  const [pattern, setPattern] = useState('');
  const [country, setCountry] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);

  const meta = [
    store.country || undefined,
    plural(item.payments, 'payment'),
    item.patterns.length ? plural(item.patterns.length, 'rule') : undefined,
  ].filter(Boolean).join(' · ');

  async function run(label: string, action: () => Promise<unknown>, after: () => void = onChanged) {
    setBusy(label);
    setError(null);
    try {
      await action();
      after();
      return true;
    } catch (e) {
      setError(errorText(e, 'Could not save.'));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function addRule() {
    if (busy || pattern.trim().length < 2) return;
    const ok = await run('add', () => addMerchantPattern(store.id, pattern.trim(), country));
    if (ok) { setPattern(''); setCountry(''); }
  }

  async function removeRule(id: string, text: string) {
    if (!(await confirmDialog({ title: `Remove the rule "${text}"?`, message: 'Payments already linked keep their store.', confirmLabel: 'Remove' }))) return;
    await run(`del:${id}`, () => deleteMerchantPattern(id));
  }

  async function mergeInto(target: CatalogStore) {
    const ok = await confirmDialog({
      title: `Merge "${store.fullName}" into "${target.fullName}"?`,
      message: `Its ${plural(item.payments, 'payment')}, bank spellings, rules and prices move to ${target.fullName}, and ${store.fullName} is removed. This can't be undone.`,
      confirmLabel: 'Merge',
    });
    if (!ok) return;
    await run('merge', () => mergeCatalogStore(store.id, target.id), onMerged);
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-center gap-3 text-left">
        <StoreTile store={store} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[14px] font-semibold">{store.fullName}</span>
            {store.verified && <span className="material-symbols-outlined text-[16px] text-[#3fb950]" title="Verified">verified</span>}
          </div>
          <div className="truncate text-[12px] text-[#7d8590]">{meta}</div>
        </div>
        <span className="material-symbols-outlined text-[20px] text-[#7d8590]">{open ? 'expand_less' : 'expand_more'}</span>
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-4">
          <section>
            <div className="text-[12px] font-semibold text-[#c9d1d9] mb-1">Rules</div>
            <p className="text-[12px] text-[#7d8590] mb-2">Bank text that starts with or contains these words goes to this store.</p>
            {item.patterns.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {item.patterns.map((rule) => (
                  <span key={rule.id} className="inline-flex items-center gap-1 h-8 pl-3 pr-1 rounded-full bg-white/5 border border-white/10 text-[12px]">
                    {rule.pattern}
                    <span className="text-[#7d8590]">{rule.country || 'All'}</span>
                    <button
                      type="button"
                      aria-label={`Remove rule ${rule.pattern}`}
                      disabled={busy === `del:${rule.id}`}
                      onClick={() => { void removeRule(rule.id, rule.pattern); }}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7d8590] hover:text-white"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </span>
                ))}
              </div>
            )}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void addRule(); }}>
              <input value={pattern} maxLength={120} onChange={(e) => setPattern(e.target.value)} placeholder="e.g. ZABKA" aria-label="New rule" className={`${INPUT} flex-1`} />
              <input value={country} maxLength={2} onChange={(e) => setCountry(e.target.value.toUpperCase().slice(0, 2))} placeholder="All" aria-label="Rule country" className={`${INPUT} w-14 text-center`} />
              <div className="self-center"><AddAction label="Add rule" onClick={() => { void addRule(); }} /></div>
              <HiddenSubmit />
            </form>
          </section>

          {item.aliases.length > 0 && (
            <section>
              <div className="text-[12px] font-semibold text-[#c9d1d9] mb-1">Bank spellings</div>
              <div className="flex flex-wrap gap-1.5">
                {item.aliases.map((alias) => (
                  <span key={alias} className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/5 text-[12px] text-[#c9d1d9] break-all">{alias}</span>
                ))}
              </div>
            </section>
          )}

          <section>
            {merging ? (
              <MergePicker exclude={store.id} busy={busy === 'merge'} onPick={(target) => { void mergeInto(target); }} onCancel={() => setMerging(false)} />
            ) : (
              <button type="button" onClick={() => setMerging(true)} className="h-8 px-3 rounded-full border border-white/10 text-[12px] text-[#c9d1d9]">
                Merge into another store
              </button>
            )}
          </section>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}

function MergePicker({ exclude, busy, onPick, onCancel }: {
  exclude: string;
  busy: boolean;
  onPick: (store: CatalogStore) => void;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<StoreAdmin[]>([]);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      searchCatalogStores(query)
        .then((next) => { if (live) setFound(next.filter((s) => s.store.id !== exclude).slice(0, 8)); })
        .catch(() => { if (live) setFound([]); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [query, exclude]);

  return (
    <div className="rounded-lg border border-white/10 p-2">
      <div className="flex items-center gap-2 mb-2">
        <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="The store that stays" aria-label="Store to merge into" className={`${INPUT} flex-1`} />
        <CancelAction label="Cancel merge" onClick={onCancel} />
      </div>
      <div className="flex flex-col">
        {found.map(({ store, payments }) => (
          <button
            key={store.id}
            type="button"
            disabled={busy}
            onClick={() => onPick(store)}
            className="flex items-center gap-2 px-1.5 py-1.5 rounded-lg text-left hover:bg-white/5 disabled:opacity-40"
          >
            <StoreTile store={store} size={28} />
            <span className="truncate text-[13px] flex-1">{store.fullName}</span>
            <span className="text-[12px] text-[#7d8590] shrink-0">{[store.country, plural(payments, 'payment')].filter(Boolean).join(' · ')}</span>
          </button>
        ))}
        {found.length === 0 && <p className="px-1.5 py-2 text-[12px] text-[#7d8590]">No other store found.</p>}
      </div>
    </div>
  );
}
