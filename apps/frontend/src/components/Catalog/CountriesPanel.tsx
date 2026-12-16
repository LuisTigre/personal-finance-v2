import { useEffect, useState } from 'react';
import { addAdminCountry, updateAdminCountry, type AdminCountry } from '../../api/catalogService';
import { countryFlag, reloadAdminCountries } from '../../lib/adminCountries';
import { AddAction, CancelAction, EditAction, HiddenSubmit, PanelHeader, SaveAction } from './AdminActions';

const INPUT = 'h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 min-w-0';

function errorText(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

/**
 * The countries the app serves. Adding one by its code fills in its name and currency; a new
 * bank in that country then starts with that currency, and forms pick from this list.
 */
export default function CountriesPanel() {
  const [countries, setCountries] = useState<AdminCountry[] | null>(null);
  const [code, setCode] = useState('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    reloadAdminCountries().then((next) => { if (live) setCountries(next); });
    return () => { live = false; };
  }, []);

  const refresh = () => reloadAdminCountries().then(setCountries);

  async function add(target: string) {
    if (busy || target.length !== 2) return;
    setBusy(`add:${target}`);
    setError(null);
    try {
      await addAdminCountry({ code: target });
      setCode('');
      setAdding(false);
      await refresh();
    } catch (e) {
      setError(errorText(e, 'Could not add the country.'));
    } finally {
      setBusy(null);
    }
  }

  const saved = (countries ?? []).filter((c) => c.saved);
  const seen = (countries ?? []).filter((c) => !c.saved);

  return (
    <div className="flex flex-col gap-4">
      <PanelHeader title="Countries" count={saved.length} action={!adding && <AddAction label="Add country" onClick={() => setAdding(true)} />} />
      {adding && (
        <form className="rounded-xl border border-[#5b96f1]/40 bg-[#0d1117] p-3" onSubmit={(e) => { e.preventDefault(); void add(code); }}>
          <div className="flex items-center gap-3">
            <input autoFocus value={code} maxLength={2} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))} placeholder="AO" aria-label="Country code" className={`${INPUT} w-20 text-center`} />
            <p className="min-w-0 flex-1 text-[12px] text-[#7d8590]">Its two-letter code. The name and currency are filled in for you.</p>
            <SaveAction label="Add country" onClick={() => { void add(code); }} />
            <CancelAction onClick={() => { setAdding(false); setCode(''); setError(null); }} />
          </div>
          <HiddenSubmit />
        </form>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}

      {seen.length > 0 && (
        <section>
          <div className="text-[13px] font-semibold mb-1">In use, not added yet</div>
          <p className="text-[12px] text-[#7d8590] mb-2">Stores or banks already use these codes.</p>
          <div className="flex flex-col gap-2">
            {seen.map((c) => (
              <div key={c.code} className="rounded-xl border border-dashed border-white/15 p-3 flex items-center gap-3">
                <span className="text-[24px] leading-none" aria-hidden>{countryFlag(c.code)}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold truncate">{c.name} <span className="text-[#7d8590] font-normal">{c.code}</span></div>
                  <div className="text-[12px] text-[#7d8590]">{[c.currency, `${c.stores} stores`, `${c.banks} banks`].filter(Boolean).join(' · ')}</div>
                </div>
                <AddAction label={`Add ${c.name}`} onClick={() => { void add(c.code); }} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        {countries && saved.length === 0 && <p className="py-6 text-center text-sm text-[#7d8590]">No country added yet.</p>}
        <div className="flex flex-col gap-2">
          {saved.map((c) => <CountryRow key={c.code} country={c} onChanged={() => { void refresh(); }} />)}
        </div>
      </section>
    </div>
  );
}

function CountryRow({ country, onChanged }: { country: AdminCountry; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(country.name);
  const [currency, setCurrency] = useState(country.currency ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await updateAdminCountry(country.code, {
        name: name.trim() !== country.name ? name.trim() : undefined,
        currency: currency !== (country.currency ?? '') ? currency : undefined,
      });
      setEditing(false);
      onChanged();
    } catch (e) {
      setError(errorText(e, 'Could not save.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <div className="flex items-center gap-3">
        <span className="text-[24px] leading-none" aria-hidden>{countryFlag(country.code)}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold truncate">{country.name} <span className="text-[#7d8590] font-normal">{country.code}</span></div>
          <div className="text-[12px] text-[#7d8590]">{[country.currency, `${country.stores} stores`, `${country.banks} banks`].filter(Boolean).join(' · ')}</div>
        </div>
        <EditAction
          editing={editing}
          editLabel={`Edit ${country.name}`}
          saveLabel="Save country"
          onClick={() => { if (editing) void save(); else { setName(country.name); setCurrency(country.currency ?? ''); setEditing(true); } }}
        />
        {editing && <CancelAction onClick={() => setEditing(false)} />}
      </div>
      {editing && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <label className="flex flex-col gap-1 text-xs text-[#7d8590] flex-1 min-w-0">
            Name
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={INPUT} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[#7d8590] w-20">
            Currency
            <input value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))} aria-label="Country currency" className={`${INPUT} text-center`} />
          </label>
          <HiddenSubmit />
        </form>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
