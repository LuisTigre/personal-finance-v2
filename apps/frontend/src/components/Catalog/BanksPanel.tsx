import { useEffect, useMemo, useState } from 'react';
import WebLogo from '../WebLogo';
import LinkField from './LinkField';
import CountryField from './CountryField';
import { reloadBankCatalog } from '../../lib/bankInstitutions';
import { createAdminBank, listAdminBanks, updateAdminBank, verifyBank, type AdminBank, type AdminBankInput } from '../../api/catalogService';

const INPUT = 'h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 min-w-0';
const DEFAULT_COLOR = '#30363d';

function errorText(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

function BankTile({ bank, size = 44 }: { bank: { fullName: string; acronym?: string | null; logoUrl?: string | null; primaryColor?: string | null; secondaryColor?: string | null }; size?: number }) {
  const text = (bank.acronym || bank.fullName.charAt(0) || '?').slice(0, 5);
  return (
    <div
      className="shrink-0 rounded-xl flex items-center justify-center overflow-hidden text-[13px] font-bold"
      style={{ width: size, height: size, background: bank.logoUrl ? 'transparent' : (bank.primaryColor || DEFAULT_COLOR), color: bank.secondaryColor || '#fff' }}
    >
      <WebLogo src={bank.logoUrl} fallback={text} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
    </div>
  );
}

/**
 * Admins keep the shared bank list: add the banks of a country ahead of its users, fix a
 * bank's name, country, currency or SWIFT, and verify it. Changes apply to every user.
 */
export default function BanksPanel({ initialCountry = '' }: { initialCountry?: string }) {
  const [banks, setBanks] = useState<AdminBank[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [country, setCountry] = useState(initialCountry);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    listAdminBanks()
      .then((next) => { if (live) { setBanks(next); setError(null); } })
      .catch(() => { if (live) setError('Could not load the banks.'); });
    return () => { live = false; };
  }, [reload]);

  const refresh = () => { setReload((n) => n + 1); void reloadBankCatalog(); };

  const countries = useMemo(() => {
    const counts = new Map<string, number>();
    (banks ?? []).forEach((b) => counts.set(b.bank.country, (counts.get(b.bank.country) ?? 0) + 1));
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [banks]);

  const shown = (banks ?? []).filter((b) => {
    if (country && b.bank.country !== country) return false;
    const q = query.trim().toLowerCase();
    return !q || b.bank.fullName.toLowerCase().includes(q) || (b.bank.acronym ?? '').toLowerCase().includes(q) || (b.bank.swiftBic ?? '').toLowerCase().includes(q);
  });

  return (
    <div className="flex flex-col gap-4">
      {adding ? (
        <BankForm
          creating
          title="New bank"
          hint="Starts verified. Users can pick it when they add an account."
          initial={{ country: country || '' }}
          submitLabel="Add bank"
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            const created = await createAdminBank(input);
            setAdding(false);
            setQuery('');
            setCountry(created.bank.country);
            refresh();
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="h-11 rounded-xl border border-dashed border-[#5b96f1]/50 text-[13px] font-semibold text-[#5b96f1] flex items-center justify-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          New bank
        </button>
      )}
      {countries.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto -mx-1 px-1">
          {[['', 'All', banks?.length ?? 0] as const, ...countries.map(([code, n]) => [code, code, n] as const)].map(([code, label, n]) => (
            <button
              key={code || 'all'}
              type="button"
              aria-pressed={country === code}
              onClick={() => setCountry(code)}
              className={`shrink-0 h-8 px-3 rounded-full border text-[12px] ${country === code ? 'border-[#5b96f1] bg-[#5b96f1]/15 text-white' : 'border-white/10 text-[#c9d1d9]'}`}
            >
              {label} <span className="text-[#7d8590]">{n}</span>
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-[#7d8590]">search</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a bank, badge or SWIFT" aria-label="Find a bank" className={`${INPUT} w-full pl-9`} />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {banks && shown.length === 0 && <p className="py-8 text-center text-sm text-[#7d8590]">No bank found.</p>}
      <div className="flex flex-col gap-3">
        {shown.map((item) => <BankRow key={item.bank.id} item={item} onChanged={refresh} />)}
      </div>
    </div>
  );
}

interface FormValues {
  fullName?: string;
  acronym?: string;
  country?: string;
  defaultCurrency?: string;
  swiftBic?: string;
  logoUrl?: string;
  primaryColor?: string;
}

function BankForm({ creating = false, title, hint, initial, submitLabel, onCancel, onSubmit }: {
  /** A new bank sends every filled field; an edit sends only what changed. */
  creating?: boolean;
  title: string;
  hint: string;
  initial: FormValues;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (input: AdminBankInput) => Promise<void>;
}) {
  const [name, setName] = useState(initial.fullName ?? '');
  const [acronym, setAcronym] = useState(initial.acronym ?? '');
  const [country, setCountry] = useState(initial.country ?? '');
  const [currency, setCurrency] = useState(initial.defaultCurrency ?? '');
  const [swift, setSwift] = useState(initial.swiftBic ?? '');
  const [logo, setLogo] = useState(initial.logoUrl ?? '');
  const [color, setColor] = useState(initial.primaryColor || DEFAULT_COLOR);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = (value: string, before?: string) => {
    if (creating) return value || undefined;
    return value !== (before ?? '') ? value : undefined;
  };

  async function save() {
    if (!name.trim() || country.length !== 2) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        fullName: changed(name.trim(), initial.fullName),
        acronym: changed(acronym.trim(), initial.acronym),
        country: changed(country, initial.country),
        defaultCurrency: changed(currency, initial.defaultCurrency),
        swiftBic: changed(swift.trim(), initial.swiftBic),
        logoUrl: changed(logo.trim(), initial.logoUrl),
        primaryColor: color !== (initial.primaryColor || DEFAULT_COLOR) ? color : undefined,
      });
    } catch (e) {
      setError(errorText(e, 'Could not save the bank.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rounded-xl border border-[#5b96f1]/40 bg-[#0d1117] p-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="flex items-center gap-3">
        <BankTile bank={{ fullName: name || '?', acronym: acronym || undefined, logoUrl: logo || undefined, primaryColor: color }} />
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold">{title}</div>
          <div className="text-[12px] text-[#7d8590]">{hint}</div>
        </div>
        <button type="button" aria-label="Cancel" onClick={onCancel} className="shrink-0 w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-[#7d8590] hover:text-white">
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
      <label className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Name
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Banco BAI" aria-label="Bank name" className={INPUT} />
      </label>
      <div className="flex flex-col gap-1 text-xs text-[#7d8590]">
        Country
        <CountryField
          value={country}
          label="Bank country"
          onChange={(code, countryCurrency) => {
            setCountry(code);
            // A bank usually keeps its country's money: fill it in unless already typed.
            if (countryCurrency && !currency) setCurrency(countryCurrency);
          }}
        />
      </div>
      <div className="flex gap-2">
        <label className="flex flex-col gap-1 text-xs text-[#7d8590] flex-1 min-w-0">
          Acronym
          <input value={acronym} maxLength={5} onChange={(e) => setAcronym(e.target.value.slice(0, 5))} placeholder="From name" className={INPUT} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#7d8590] w-20">
          Currency
          <input value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))} placeholder="AOA" aria-label="Currency" className={`${INPUT} text-center`} />
        </label>
      </div>
      <div className="flex gap-2">
        <label className="flex flex-col gap-1 text-xs text-[#7d8590] flex-1 min-w-0">
          SWIFT (optional)
          <input value={swift} maxLength={11} onChange={(e) => setSwift(e.target.value.toUpperCase().slice(0, 11))} placeholder="BAIPAOLU" className={INPUT} />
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
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button type="submit" disabled={busy || !name.trim() || country.length !== 2} className="h-10 rounded-lg bg-[#5b96f1] text-[13px] font-semibold text-white disabled:opacity-40">
        {busy ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}

function BankRow({ item, onChanged }: { item: AdminBank; onChanged: () => void }) {
  const { bank } = item;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = [bank.country, bank.defaultCurrency, bank.swiftBic, `${item.accounts} account${item.accounts === 1 ? '' : 's'}`]
    .filter(Boolean).join(' · ');

  async function toggleVerified() {
    setBusy(true);
    setError(null);
    try {
      await verifyBank(bank.id, !bank.verified);
      onChanged();
    } catch (e) {
      setError(errorText(e, 'Could not save.'));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <BankForm
        title={`Edit ${bank.fullName}`}
        hint="Changes apply to every user."
        initial={{
          fullName: bank.fullName,
          acronym: bank.acronym ?? '',
          country: bank.country,
          defaultCurrency: bank.defaultCurrency ?? '',
          swiftBic: bank.swiftBic ?? '',
          logoUrl: bank.logoUrl ?? '',
          primaryColor: bank.primaryColor ?? '',
        }}
        submitLabel="Save"
        onCancel={() => setEditing(false)}
        onSubmit={async (input) => {
          await updateAdminBank(bank.id, input);
          setEditing(false);
          onChanged();
        }}
      />
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <div className="flex items-center gap-3">
        <BankTile bank={bank} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[14px] font-semibold">{bank.fullName}</span>
            {bank.verified && <span className="material-symbols-outlined text-[16px] text-[#3fb950]" title="Verified">verified</span>}
          </div>
          <div className="truncate text-[12px] text-[#7d8590]">{meta}</div>
        </div>
        <button
          type="button"
          aria-label={`Edit ${bank.fullName}`}
          title="Edit"
          onClick={() => setEditing(true)}
          className="shrink-0 w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-[#7d8590] hover:text-white"
        >
          <span className="material-symbols-outlined text-[18px]">edit</span>
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => { void toggleVerified(); }}
          className={`h-8 px-3 rounded-full border text-[12px] ${bank.verified ? 'border-white/10 text-[#c9d1d9]' : 'border-[#3fb950]/40 text-[#3fb950]'}`}
        >
          {busy ? 'Saving...' : bank.verified ? 'Unverify' : 'Verify'}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
