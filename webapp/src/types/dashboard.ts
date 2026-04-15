export interface CategoryBudget {
  label: string;
  spent: number;
  budget: number;
  emoji: string;
  color: string;
}

export interface CashFlowData {
  netValue: number;
  changePercent: number;
  comparisonValue: number;
  comparisonPeriod: string;
  income: number;
  spend: number;
}

export interface NetWorthStat {
  label: string;
  value: number;
  changePercent: number;
  trend: 'up' | 'down';
  color: string;
}

export interface NetWorthData {
  assets: NetWorthStat;
  debt: NetWorthStat;
  assetPath: string; // SVG path d attribute
  debtPath: string;  // SVG path d attribute
}

export interface FollowTheLineData {
  title: string;
  description: string;
  statusText: string;
  benchmarkPath: string;
  actualPath: string;
}
