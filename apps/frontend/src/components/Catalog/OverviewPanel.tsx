import { useEffect, useState } from 'react';
import { getCatalogOverview, type CatalogOverview, type CatalogTaskType, type CountryOverview } from '../../api/catalogService';

/** Flag emoji from a two-letter country code; a globe when there is none. */
function flag(country?: string | null): string {
  if (!country || !/^[A-Z]{2}$/.test(country)) return '🌐';
  return String.fromCodePoint(...[...country].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function Bar({ label, done, total }: { label: string; done: number; total: number }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-[12px]">
        <span className="text-[#7d8590]">{label}</span>
        <span className="text-[#c9d1d9]">{done}/{total}</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden" role="meter" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct === 100 ? '#3fb950' : '#5b96f1' }} />
      </div>
    </div>
  );
}

const TODO: Array<{ type: CatalogTaskType; label: string; color: string }> = [
  { type: 'REPORTED', label: 'Reported', color: '#f0883e' },
  { type: 'MISSING_LOGO', label: 'Missing logo', color: '#5b96f1' },
  { type: 'REVIEW_LOGO', label: 'To review', color: '#c9d1d9' },
];

/**
 * The admin's start page: what is waiting, the whole catalogue, and each country with how
 * complete its stores and banks are, most users first.
 */
export default function OverviewPanel({ onOpenTasks, onOpenProducts, onOpenStores, onOpenBanks }: {
  onOpenTasks: (type: CatalogTaskType) => void;
  onOpenProducts: () => void;
  onOpenStores: (country: string) => void;
  onOpenBanks: (country: string) => void;
}) {
  const [data, setData] = useState<CatalogOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getCatalogOverview()
      .then((next) => { if (live) setData(next); })
      .catch(() => { if (live) setError('Could not load the overview.'); });
    return () => { live = false; };
  }, []);

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <p className="py-12 text-center text-sm text-[#7d8590]">Loading...</p>;
  const t = data.totals;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-2">
        {TODO.map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() => onOpenTasks(item.type)}
            className="rounded-xl border border-white/10 bg-[#0d1117] p-3 text-left"
          >
            <div className="text-[22px] font-bold" style={{ color: data.todo[item.type] ? item.color : '#7d8590' }}>{data.todo[item.type] ?? 0}</div>
            <div className="text-[12px] text-[#7d8590] leading-tight">{item.label}</div>
          </button>
        ))}
        <button type="button" onClick={onOpenProducts} className="rounded-xl border border-white/10 bg-[#0d1117] p-3 text-left">
          <div className="text-[22px] font-bold" style={{ color: data.receiptTextsToLink ? '#a371f7' : '#7d8590' }}>{data.receiptTextsToLink ?? 0}</div>
          <div className="text-[12px] text-[#7d8590] leading-tight">Texts to link</div>
        </button>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
        <div className="grid grid-cols-4 gap-2 text-center mb-3">
          {[['Stores', t.stores], ['Banks', t.banks], ['Rules', t.rules], ['Accounts', t.accounts]].map(([label, value]) => (
            <div key={label as string}>
              <div className="text-[18px] font-bold">{value}</div>
              <div className="text-[11px] text-[#7d8590]">{label}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <Bar label="Stores with logo" done={t.storesWithLogo} total={t.stores} />
          <Bar label="Stores verified" done={t.storesVerified} total={t.stores} />
          <Bar label="Banks with logo" done={t.banksWithLogo} total={t.banks} />
        </div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-1">Countries</div>
        <p className="text-[12px] text-[#7d8590] mb-2">Most users first. Add the best-known stores and banks of a country before its users arrive.</p>
        <div className="flex flex-col gap-3">
          {data.countries.map((row) => (
            <CountryCard key={row.country ?? 'none'} row={row} onOpenStores={onOpenStores} onOpenBanks={onOpenBanks} />
          ))}
          {data.countries.length === 0 && <p className="py-6 text-center text-sm text-[#7d8590]">No stores or banks yet.</p>}
        </div>
      </div>
    </div>
  );
}

function CountryCard({ row, onOpenStores, onOpenBanks }: {
  row: CountryOverview;
  onOpenStores: (country: string) => void;
  onOpenBanks: (country: string) => void;
}) {
  const code = row.country ?? '-';
  const meta = [
    `${row.accounts} account${row.accounts === 1 ? '' : 's'}`,
    `${row.payments} payment${row.payments === 1 ? '' : 's'}`,
    `${row.rules} rule${row.rules === 1 ? '' : 's'}`,
  ].join(' · ');
  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <div className="flex items-center gap-3 mb-3">
        <span className="text-[26px] leading-none" aria-hidden>{flag(row.country)}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold truncate">
            {row.country ? (row.name ?? row.country) : 'No country'}
            {row.country && row.name && <span className="text-[#7d8590] font-normal"> {row.country}</span>}
          </div>
          <div className="truncate text-[12px] text-[#7d8590]">{meta}</div>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Bar label={`Stores with logo · ${row.stores} stores`} done={row.storesWithLogo} total={row.stores} />
        <Bar label={`Banks with logo · ${row.banks} banks`} done={row.banksWithLogo} total={row.banks} />
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => onOpenStores(code)} className="h-8 px-3 rounded-full border border-white/10 text-[12px] text-[#c9d1d9]">
          Stores
        </button>
        {row.country && (
          <button type="button" onClick={() => onOpenBanks(code)} className="h-8 px-3 rounded-full border border-white/10 text-[12px] text-[#c9d1d9]">
            Banks
          </button>
        )}
      </div>
    </div>
  );
}
