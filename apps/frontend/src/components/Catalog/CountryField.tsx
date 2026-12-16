import { useAdminCountries, countryFlag } from '../../lib/adminCountries';

const SELECT = 'h-10 bg-white/5 border border-white/10 rounded-lg px-2 text-sm text-white focus:outline-none focus:border-[#5b96f1]/50 min-w-0 w-full';

/**
 * Picks a country from the admin's list. Codes used on stores or banks but not added yet are
 * offered too. With no list yet, a two-letter box is shown instead.
 */
export default function CountryField({ value, onChange, allowAll = false, label = 'Country' }: {
  value: string;
  onChange: (code: string, currency?: string | null) => void;
  /** Offers "All countries" (empty value), e.g. for a store or rule meant for every country. */
  allowAll?: boolean;
  label?: string;
}) {
  const countries = useAdminCountries();
  if (countries.length === 0) {
    return (
      <input
        value={value}
        maxLength={2}
        aria-label={label}
        placeholder={allowAll ? 'All' : 'PL'}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))}
        className={`${SELECT} text-center px-2.5`}
      />
    );
  }
  const known = countries.some((c) => c.code === value);
  return (
    <select
      value={value}
      aria-label={label}
      onChange={(e) => {
        const picked = countries.find((c) => c.code === e.target.value);
        onChange(e.target.value, picked?.currency);
      }}
      className={SELECT}
    >
      {allowAll ? <option value="">🌐 All countries</option> : <option value="" disabled>Pick a country</option>}
      {value && !known && <option value={value}>{countryFlag(value)} {value}</option>}
      {countries.map((c) => (
        <option key={c.code} value={c.code}>{countryFlag(c.code)} {c.name}{c.saved ? '' : ' (not added)'}</option>
      ))}
    </select>
  );
}
