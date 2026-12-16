import { useCallback, useEffect, useState } from 'react';
import WebLogo from '../components/WebLogo';
import LinkField from '../components/Catalog/LinkField';
import StoresPanel from '../components/Catalog/StoresPanel';
import BanksPanel from '../components/Catalog/BanksPanel';
import OverviewPanel from '../components/Catalog/OverviewPanel';
import ProductsPanel from '../components/Catalog/ProductsPanel';
import CountriesPanel from '../components/Catalog/CountriesPanel';
import { useIsPlatformAdmin } from '../contexts/AuthContext';
import { updateBankAcronym, updateBankLogo, reloadBankCatalog } from '../lib/bankInstitutions';
import {
  closeCatalogReport,
  getCatalogTasks,
  updateCatalogStore,
  verifyBank,
  verifyStore,
  type CatalogReport,
  type CatalogTask,
  type CatalogTaskType,
  type CatalogTasks,
} from '../api/catalogService';

const FILTERS: Array<{ value: CatalogTaskType; label: string }> = [
  { value: 'REPORTED', label: 'Reported' },
  { value: 'MISSING_LOGO', label: 'Missing logo' },
  { value: 'REVIEW_LOGO', label: 'To review' },
];

const REASON_LABEL: Record<CatalogReport['reason'], string> = {
  WRONG_LOGO: 'Wrong logo',
  WRONG_NAME: 'Wrong name',
  WRONG_MERCHANT: 'Wrong store',
};

function ago(iso?: string | null): string | undefined {
  if (!iso) return undefined;
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'changed today';
  if (days === 1) return 'changed yesterday';
  return `changed ${days} days ago`;
}

/**
 * Platform admins' to-do list for the shared bank and store catalogue: reports from users,
 * entries without a logo, and logos nobody checked yet. Fixing and verifying here applies to
 * every user.
 */
export default function CatalogAdmin() {
  const isAdmin = useIsPlatformAdmin();
  const [data, setData] = useState<CatalogTasks | null>(null);
  const [filter, setFilter] = useState<CatalogTaskType>('REPORTED');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<'overview' | 'tasks' | 'stores' | 'banks' | 'products' | 'countries'>('overview');
  const [panelCountry, setPanelCountry] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    return getCatalogTasks()
      .then((next) => {
        setData(next);
        return next;
      })
      .catch(() => {
        setError('Could not load the catalogue tasks.');
        return null;
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let live = true;
    getCatalogTasks()
      .then((next) => {
        if (!live) return;
        setData(next);
        // Open on the first list that has work in it.
        if (!next.counts.REPORTED) {
          setFilter(next.counts.MISSING_LOGO ? 'MISSING_LOGO' : next.counts.REVIEW_LOGO ? 'REVIEW_LOGO' : 'REPORTED');
        }
      })
      .catch(() => { if (live) setError('Could not load the catalogue tasks.'); });
    return () => { live = false; };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center text-[#7d8590] text-sm bg-[#010810]">
        Only platform admins can open the catalogue.
      </div>
    );
  }

  const tasks = (data?.tasks ?? []).filter((t) => t.type === filter);

  return (
    <div className="flex-1 overflow-y-auto bg-[#010810] text-white font-public-sans">
      <div className="max-w-3xl mx-auto px-4 md:px-8 py-5 pb-28">
        <div className="hidden md:block mb-5">
          <h1 className="text-[22px] font-bold">Admin</h1>
          <p className="text-[13px] text-[#7d8590]">Stores, banks, products and countries shared by every user. What you add, change or verify here applies to everyone.</p>
        </div>
        <div role="tablist" className="flex mb-4 rounded-xl bg-white/5 p-1 overflow-x-auto">
          {([['overview', 'Overview'], ['tasks', 'To do'], ['stores', 'Stores'], ['banks', 'Banks'], ['products', 'Products'], ['countries', 'Countries']] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => { setPanelCountry(''); setView(value); }}
              className={`flex-1 shrink-0 h-9 px-3 rounded-lg text-[13px] font-semibold whitespace-nowrap ${view === value ? 'bg-[#5b96f1]/20 text-white' : 'text-[#7d8590]'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {view === 'overview' ? (
          <OverviewPanel
            onOpenTasks={(type) => { setFilter(type); setView('tasks'); }}
            onOpenStores={(code) => { setPanelCountry(code); setView('stores'); }}
            onOpenBanks={(code) => { setPanelCountry(code); setView('banks'); }}
          />
        ) : view === 'stores' ? <StoresPanel initialCountry={panelCountry} /> : view === 'banks' ? <BanksPanel initialCountry={panelCountry} />
          : view === 'products' ? <ProductsPanel /> : view === 'countries' ? <CountriesPanel /> : (
        <>
        <div className="flex items-center gap-2 mb-4 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={`shrink-0 h-9 px-3 rounded-full border text-[13px] ${filter === f.value ? 'border-[#5b96f1] bg-[#5b96f1]/15 text-white' : 'border-white/10 text-[#c9d1d9]'}`}
            >
              {f.label} <span className="text-[#7d8590]">{data?.counts?.[f.value] ?? 0}</span>
            </button>
          ))}
          <button
            type="button"
            aria-label="Refresh"
            title="Refresh"
            onClick={() => { void load(); }}
            className="ml-auto shrink-0 w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-[#7d8590] hover:text-white"
          >
            <span className={`material-symbols-outlined text-[18px] ${loading ? 'animate-spin' : ''}`}>refresh</span>
          </button>
        </div>
        {error && <p className="text-sm text-red-400 mb-3">{error}</p>}
        {data && tasks.length === 0 && (
          <p className="py-12 text-center text-sm text-[#7d8590]">Nothing here. All done.</p>
        )}
        <div className="flex flex-col gap-3">
          {tasks.map((task) => (
            <TaskRow key={`${task.type}:${task.targetType}:${task.targetId}`} task={task} onChanged={() => { void load(); }} />
          ))}
        </div>
        </>
        )}
      </div>
    </div>
  );
}

function TaskRow({ task, onChanged }: { task: CatalogTask; onChanged: () => void }) {
  const isStore = task.targetType === 'STORE';
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(task.name);
  const [acronym, setAcronym] = useState(task.acronym ?? '');
  const [country, setCountry] = useState(task.country ?? '');
  const [logo, setLogo] = useState(task.logoUrl ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startEdit = () => {
    setName(task.name);
    setAcronym(task.acronym ?? '');
    setCountry(task.country ?? '');
    setLogo(task.logoUrl ?? '');
    setError(null);
    setEditing(true);
  };

  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(label);
    setError(null);
    try {
      await action();
      onChanged();
      return true;
    } catch (e) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(message || 'Could not save.');
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const ok = await run('save', async () => {
      if (isStore) {
        await updateCatalogStore(task.targetId, {
          fullName: name.trim() !== task.name ? name.trim() : undefined,
          acronym: acronym !== (task.acronym ?? '') ? acronym : undefined,
          country: country !== (task.country ?? '') ? country : undefined,
          logoUrl: logo !== (task.logoUrl ?? '') ? logo : undefined,
        });
      } else {
        if (logo !== (task.logoUrl ?? '')) await updateBankLogo(task.targetId, logo);
        if (acronym !== (task.acronym ?? '')) await updateBankAcronym(task.targetId, acronym);
        void reloadBankCatalog();
      }
    });
    if (ok) setEditing(false);
  }

  const verify = () => run('verify', async () => {
    if (isStore) await verifyStore(task.targetId, !task.verified);
    else {
      await verifyBank(task.targetId, !task.verified);
      void reloadBankCatalog();
    }
  });

  const tileText = (task.acronym || task.name.charAt(0) || '?').slice(0, 5);
  const shownLogo = editing ? logo : task.logoUrl;
  const meta = [
    isStore ? 'Store' : 'Bank',
    task.country || undefined,
    isStore && task.usage != null ? `${task.usage} payment${task.usage === 1 ? '' : 's'}` : undefined,
    ago(task.updatedAt),
  ].filter(Boolean).join(' · ');

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <div className="flex items-center gap-3">
        <div
          className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center overflow-hidden text-[13px] font-bold"
          style={{ background: shownLogo ? 'transparent' : (task.primaryColor || '#30363d'), color: task.secondaryColor || '#fff' }}
        >
          <WebLogo src={shownLogo} fallback={tileText} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[14px] font-semibold">{task.name}</span>
            {task.verified && (
              <span className="material-symbols-outlined text-[16px] text-[#3fb950]" title="Verified">verified</span>
            )}
          </div>
          <div className="truncate text-[12px] text-[#7d8590]">{meta}</div>
        </div>
        <button
          type="button"
          aria-label={editing ? 'Save' : 'Edit'}
          title={editing ? 'Save' : 'Edit'}
          disabled={busy === 'save'}
          onClick={() => { if (editing) void save(); else startEdit(); }}
          className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${editing ? 'bg-[#5b96f1]/15 text-[#5b96f1]' : 'bg-white/5 text-[#7d8590] hover:text-white'}`}
        >
          <span className="material-symbols-outlined text-[18px]">{editing ? 'check' : 'edit'}</span>
        </button>
        {editing && (
          <button
            type="button"
            aria-label="Cancel"
            title="Cancel"
            onClick={() => setEditing(false)}
            className="shrink-0 w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-[#7d8590] hover:text-white"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        )}
      </div>

      {task.reports.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {task.reports.map((report) => (
            <div key={report.id} className="rounded-lg bg-white/[0.03] border border-white/5 px-3 py-2 text-[12px]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#f0883e]">{REASON_LABEL[report.reason]}</span>
                <span className="text-[#7d8590]">{new Date(report.createdAt).toLocaleDateString()}</span>
              </div>
              {report.merchantRaw && <div className="text-[#7d8590]">Bank text: {report.merchantRaw}</div>}
              {report.comment && <div className="text-[#c9d1d9] mt-0.5">{report.comment}</div>}
              {report.suggestedLogoUrl && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-white/5 overflow-hidden flex items-center justify-center">
                    <WebLogo src={report.suggestedLogoUrl} fallback="?" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!editing) startEdit();
                      setLogo(report.suggestedLogoUrl || '');
                    }}
                    className="text-[12px] font-semibold text-[#5b96f1]"
                  >
                    Use this logo
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="mt-3 flex flex-col gap-3">
          {isStore && (
            <label className="flex flex-col gap-1 text-xs text-[#7d8590]">
              Name
              <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white focus:outline-none focus:border-[#5b96f1]/50" />
            </label>
          )}
          <div className="flex gap-2">
            <label className="flex flex-col gap-1 text-xs text-[#7d8590] flex-1">
              Acronym
              <input value={acronym} maxLength={5} placeholder="1st letter" onChange={(e) => setAcronym(e.target.value.slice(0, 5))} className="h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50" />
            </label>
            {isStore && (
              <label className="flex flex-col gap-1 text-xs text-[#7d8590] w-24">
                Country
                <input value={country} maxLength={2} placeholder="PL" onChange={(e) => setCountry(e.target.value.toUpperCase().slice(0, 2))} className="h-10 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50" />
              </label>
            )}
          </div>
          <div className="flex flex-col gap-1 text-xs text-[#7d8590]">
            Logo link
            <LinkField value={logo} onChange={setLogo} />
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy === 'verify'}
          onClick={() => { void verify(); }}
          className={`h-8 px-3 rounded-full border text-[12px] ${task.verified ? 'border-white/10 text-[#c9d1d9]' : 'border-[#3fb950]/40 text-[#3fb950]'}`}
        >
          {busy === 'verify' ? 'Saving...' : task.verified ? 'Unverify' : 'Verify'}
        </button>
        {task.reports.length > 0 && (
          <>
            <button
              type="button"
              disabled={busy === 'resolve'}
              onClick={() => { void run('resolve', () => closeCatalogReport(task.reports[0].id, 'RESOLVED')); }}
              className="h-8 px-3 rounded-full border border-[#5b96f1]/40 text-[12px] text-[#5b96f1]"
            >
              Mark fixed
            </button>
            <button
              type="button"
              disabled={busy === 'reject'}
              onClick={() => { void run('reject', () => closeCatalogReport(task.reports[0].id, 'REJECTED')); }}
              className="h-8 px-3 rounded-full border border-white/10 text-[12px] text-[#c9d1d9]"
            >
              Nothing wrong
            </button>
          </>
        )}
      </div>
    </div>
  );
}
