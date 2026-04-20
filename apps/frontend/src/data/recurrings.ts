export interface RecurringItem {
  id: string;
  merchant: string;
  icon: string;
  category: string;
  categoryEmoji: string;
  categoryClass: string;
  amount: number;
  frequency: string;
  date: string;
  isPaid: boolean;
  nextPaymentDate: string;
}

export interface Metric {
  year: string;
  spentPerYear: number;
  avgTransaction: number;
}

export interface HistoryEntry {
  month: string;
  amount: number;
}

export interface RecurringDetailData extends RecurringItem {
  rules: {
    minAmount: number;
    maxAmount: number;
    frequencyWeeks: number;
  };
  metrics: Metric[];
  history: HistoryEntry[];
  lastTransactionAmount: number;
  recentTransactions: RecurringHistoryItem[];
}

export interface RecurringHistoryItem {
  id: string;
  date: string;
  merchant: string;
  icon: string;
  amount: number;
  category: string;
  categoryEmoji: string;
}

export const RECURRING_ITEMS: RecurringItem[] = [
  {
    id: 'r1',
    merchant: 'Rockharbor Churc',
    icon: '⛪',
    category: 'Donations',
    categoryEmoji: '🤝',
    categoryClass: 'bg-orange-500/10 text-orange-500',
    amount: 176.77,
    frequency: 'Bi-Weekly',
    date: 'Nov 3rd',
    isPaid: true,
    nextPaymentDate: 'Nov 17th'
  },
  {
    id: 'r2',
    merchant: 'Paramount+',
    icon: '🎬',
    category: 'Subscriptions',
    categoryEmoji: '💳',
    categoryClass: 'bg-pink-500/10 text-pink-500',
    amount: 5.99,
    frequency: 'Monthly',
    date: 'Nov 17th',
    isPaid: false,
    nextPaymentDate: 'Nov 17th'
  },
  {
    id: 'r3',
    merchant: 'Peacock C0778 Premium',
    icon: '🦚',
    category: 'Subscriptions',
    categoryEmoji: '💳',
    categoryClass: 'bg-pink-500/10 text-pink-500',
    amount: 10.99,
    frequency: 'Monthly',
    date: 'Nov 19th',
    isPaid: false,
    nextPaymentDate: 'Nov 19th'
  },
  {
    id: 'r4',
    merchant: 'Gympass Us Llc',
    icon: '👟',
    category: 'Gym',
    categoryEmoji: '👟',
    categoryClass: 'bg-blue-500/10 text-blue-500',
    amount: 13.00,
    frequency: 'Monthly',
    date: 'Nov 23rd',
    isPaid: false,
    nextPaymentDate: 'Nov 23rd'
  },
  {
    id: 'r5',
    merchant: 'Ark Fit',
    icon: '🏋️',
    category: 'Gym',
    categoryEmoji: '👟',
    categoryClass: 'bg-blue-500/10 text-blue-500',
    amount: 139.00,
    frequency: 'Monthly',
    date: 'Nov 27th',
    isPaid: false,
    nextPaymentDate: 'Nov 27th'
  },
  {
    id: 'r6',
    merchant: 'Seats.aero',
    icon: '✈️',
    category: 'Subscriptions',
    categoryEmoji: '💳',
    categoryClass: 'bg-pink-500/10 text-pink-500',
    amount: 9.99,
    frequency: 'Monthly',
    date: 'Nov 27th',
    isPaid: false,
    nextPaymentDate: 'Nov 27th'
  }
];

export const MOCK_RECURRING_DETAIL: RecurringDetailData = {
  ...RECURRING_ITEMS[0],
  rules: {
    minAmount: 147,
    maxAmount: 213,
    frequencyWeeks: 2
  },
  metrics: [
    { year: '2025', spentPerYear: 3888.94, avgTransaction: 176.77 },
    { year: '2024', spentPerYear: 757.58, avgTransaction: 189.40 }
  ],
  history: [
    { month: 'JAN', amount: 170 },
    { month: 'FEB', amount: 175 },
    { month: 'MAR', amount: 165 },
    { month: 'APR', amount: 176 },
    { month: 'MAY', amount: 180 },
    { month: 'JUN', amount: 213 },
    { month: 'JUL', amount: 176 },
    { month: 'AUG', amount: 178 },
    { month: 'SEP', amount: 176 },
    { month: 'OCT', amount: 176 },
    { month: 'NOV', amount: 150 },
    { month: 'NOV', amount: 176 }
  ],
  lastTransactionAmount: 3361.79,
  recentTransactions: [
    { id: 'rt1', date: 'Nov 3', merchant: 'Rockharbor Churc', icon: '⛪', amount: 176.77, category: 'Donations', categoryEmoji: '🤝' },
    { id: 'rt2', date: 'Oct 20', merchant: 'Rockharbor Churc', icon: '⛪', amount: 176.77, category: 'Donations', categoryEmoji: '🤝' },
    { id: 'rt3', date: 'Oct 6', merchant: 'Rockharbor Churc', icon: '⛪', amount: 176.77, category: 'Donations', categoryEmoji: '🤝' },
    { id: 'rt4', date: 'Sep 22', merchant: 'Rockharbor Churc', icon: '⛪', amount: 176.77, category: 'Donations', categoryEmoji: '🤝' },
    { id: 'rt5', date: 'Sep 8', merchant: 'Rockharbor Churc', icon: '⛪', amount: 176.77, category: 'Donations', categoryEmoji: '🤝' }
  ]
};
