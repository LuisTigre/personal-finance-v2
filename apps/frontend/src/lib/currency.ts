export const SUPPORTED_CURRENCIES = [
  { code: 'PLN', label: 'Polish Zloty' },
  { code: 'EUR', label: 'Euro' },
  { code: 'USD', label: 'US Dollar' },
  { code: 'AOA', label: 'Angolan Kwanza' },
] as const;

export type SupportedCurrencyCode = (typeof SUPPORTED_CURRENCIES)[number]['code'];

const SUPPORTED_CURRENCY_SET = new Set<string>(SUPPORTED_CURRENCIES.map(c => c.code));

const LOCALE_BY_CURRENCY: Record<SupportedCurrencyCode, string> = {
  PLN: 'pl-PL',
  EUR: 'de-DE',
  USD: 'en-US',
  AOA: 'pt-AO',
};

export function normalizeCurrency(code: string | null | undefined): SupportedCurrencyCode {
  const normalized = (code ?? '').trim().toUpperCase();
  return (SUPPORTED_CURRENCY_SET.has(normalized) ? normalized : 'PLN') as SupportedCurrencyCode;
}

export function formatMoney(
  amount: number,
  currency: string,
  options?: Intl.NumberFormatOptions,
): string {
  const normalizedCurrency = normalizeCurrency(currency);
  const locale = LOCALE_BY_CURRENCY[normalizedCurrency];

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: normalizedCurrency,
    ...options,
  }).format(amount);
}

export function formatMoneyParts(
  amount: number,
  currency: string,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormatPart[] {
  const normalizedCurrency = normalizeCurrency(currency);
  const locale = LOCALE_BY_CURRENCY[normalizedCurrency];

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: normalizedCurrency,
    ...options,
  }).formatToParts(amount);
}

export function getCurrencySymbol(currency: string): string {
  const parts = formatMoneyParts(0, currency, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return parts.find((part) => part.type === 'currency')?.value ?? normalizeCurrency(currency);
}
