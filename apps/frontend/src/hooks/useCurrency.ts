import { useEnvironment } from '../contexts/EnvironmentContext';
import { formatCurrency } from '../lib/transactions';

/**
 * Returns the current environment's base currency code and a formatter function.
 * Components should use this instead of hardcoding 'USD' or '$'.
 */
export function useCurrency() {
  const { currentEnvironment } = useEnvironment();
  const currencyCode = currentEnvironment?.baseCurrency || 'PLN';
  const fmt = (n: number) => formatCurrency(n, currencyCode);
  return { currencyCode, fmt };
}
