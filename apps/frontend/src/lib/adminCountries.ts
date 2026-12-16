import { useEffect, useState } from 'react';
import { listAdminCountries, type AdminCountry } from '../api/catalogService';

let cache: Promise<AdminCountry[]> | null = null;
const listeners = new Set<(countries: AdminCountry[]) => void>();

/** The admin's countries, loaded once and shared by every form on the page. */
export function loadAdminCountries(): Promise<AdminCountry[]> {
  if (!cache) {
    cache = listAdminCountries().catch(() => {
      cache = null;
      return [];
    });
  }
  return cache;
}

/** Call after adding or editing a country so every picker shows it. */
export function reloadAdminCountries(): Promise<AdminCountry[]> {
  cache = null;
  return loadAdminCountries().then((countries) => {
    listeners.forEach((listener) => listener(countries));
    return countries;
  });
}

export function useAdminCountries(): AdminCountry[] {
  const [countries, setCountries] = useState<AdminCountry[]>([]);
  useEffect(() => {
    let live = true;
    loadAdminCountries().then((next) => { if (live) setCountries(next); });
    const listener = (next: AdminCountry[]) => setCountries(next);
    listeners.add(listener);
    return () => { live = false; listeners.delete(listener); };
  }, []);
  return countries;
}

/** Flag emoji from a two-letter code; a globe when there is none. */
export function countryFlag(code?: string | null): string {
  if (!code || !/^[A-Z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
