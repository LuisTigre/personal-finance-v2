/**
 * How a category is doing against its monthly budget, shown as the colour of
 * its progress bar (the category's own colour stays on its icon tile):
 * - over:     already spent more than the budget (red);
 * - atRisk:   at this pace it will pass the budget by the end of the month (amber);
 * - onTrack:  at this pace it stays within the budget (green).
 * A recurring category (a bill paid once a month) is not judged by pace: paying
 * it early in the month is normal, so it is only red once it goes over.
 */
export type BudgetStatus = 'onTrack' | 'atRisk' | 'over';

export const BUDGET_STATUS_COLOR: Record<BudgetStatus, string> = {
  onTrack: '#22c55e',
  atRisk: '#f59e0b',
  over: '#ef4444',
};

export function budgetStatus(spent: number, budget: number, recurring = false, now: Date = new Date()): BudgetStatus {
  if (spent > budget) return 'over';
  if (recurring || spent <= 0) return 'onTrack';
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const elapsed = now.getDate() / daysInMonth;
  return spent / elapsed > budget ? 'atRisk' : 'onTrack';
}

export function budgetStatusColor(spent: number, budget: number, recurring = false): string {
  return BUDGET_STATUS_COLOR[budgetStatus(spent, budget, recurring)];
}

/**
 * Income is the other way round: earning more than the target is good news.
 * The bar is green once the target is reached (or passed) and blue while the
 * money is still on its way; income has no "too much".
 */
export const INCOME_PROGRESS_COLOR = { reached: '#22c55e', pending: '#5b96f1' } as const;

export function incomeProgressColor(earned: number, target: number): string {
  return target > 0 && earned >= target ? INCOME_PROGRESS_COLOR.reached : INCOME_PROGRESS_COLOR.pending;
}

/** Progress colour for a spending budget or an income target. */
export function progressColor(amount: number, limit: number, options: { recurring?: boolean; income?: boolean } = {}): string {
  return options.income ? incomeProgressColor(amount, limit) : budgetStatusColor(amount, limit, options.recurring);
}
