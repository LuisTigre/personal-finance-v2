// Shared Transaction type and mock data used by both Feed and Detail components

export interface SubItem {
  id: string;
  name: string;
  qty?: string;
  category?: string;
  categoryEmoji?: string;
  amount: string;
  amountValue?: number;
  income?: boolean;
}

export interface Transaction {
  id: string;
  parentId?: string;
  recurringEventId?: string;
  recurringOccurrenceId?: string;
  merchant: string;
  /** Store badge when one is set. Empty means the tile shows the first letter. */
  merchantAcronym?: string;
  /** Web image used as the store logo. Blank falls back to the acronym or first letter. */
  merchantLogoUrl?: string;
  account: string;
  category: string;
  categoryEmoji: string;
  categoryClass: string;
  amount: string;
  amountValue?: number;
  currency?: string;
  date: string;
  dateKey?: string;
  dateLabel?: string;
  /** Purchase date: the date on the receipt or invoice. */
  transactionDate?: string;
  /** Registration time: when this transaction was saved. */
  createdAt?: string;
  income: boolean;
  type?: 'EXPENSE' | 'INCOME' | 'TRANSFER';
  tagIds?: string[];
  goalId?: string;
  isReviewed?: boolean;
  isRecurring?: boolean;
  status?: string;
  description?: string;
  categoryId?: string;
  accountId?: string;
  /** Transfers: both sides, so an account filter finds them from either end */
  fromAccountId?: string;
  toAccountId?: string;
  /** Transfers: each side's account name and bank, for the two-bank icon */
  fromAccountName?: string;
  toAccountName?: string;
  fromAccountProvider?: string;
  toAccountProvider?: string;
  accountProvider?: string;
  isItemized?: boolean;
  itemCount?: number;
  itemStoreName?: string;
  /** Vixuz bundle: row that collapses/expands sub-items */
  isBundle?: boolean;
  subItems?: SubItem[];
  merchantPrimaryColor?: string;
  merchantSecondaryColor?: string;
  merchantDisplay?: string;
  /** Merchant exactly as the bank or receipt gave it. */
  merchantRaw?: string;
  storeId?: string;
  /** The store was verified by an admin: its badge, colours and logo are locked. */
  merchantVerified?: boolean;
}

export interface TransactionGroup {
  dateLabel: string;
  items: Transaction[];
  /** Stable React key when two groups share a label. */
  key?: string;
}

export const TRANSACTIONS: TransactionGroup[] = [
  {
    dateLabel: 'WED, DEC 2',
    items: [
      {
        id: 'b1',
        merchant: 'Lidl',
        account: 'Millennium',
        category: 'Groceries',
        categoryEmoji: '🛒',
        categoryClass: '',
        amount: 'zł 112,62',
        amountValue: 112.62,
        currency: 'zł',
        date: 'Wed, Dec 2, 2026',
        income: false,
        isReviewed: true,
        isBundle: true,
        merchantPrimaryColor: '#FFCC00',
        merchantSecondaryColor: '#0050AA',
        merchantDisplay: 'LIDL',
        subItems: [
          { id: 'b1-1', name: 'Rycki Edam Cheese', qty: '1 ×', category: 'Groceries', categoryEmoji: '🛒', amount: '16,99', amountValue: 16.99 },
          { id: 'b1-2', name: 'Krakus Ham', qty: '1 ×', category: 'Groceries', categoryEmoji: '🛒', amount: '5,79', amountValue: 5.79 },
          { id: 'b1-3', name: 'Milka Chocolate 2', qty: '1 ×', category: 'Groceries', categoryEmoji: '🛒', amount: '6,99', amountValue: 6.99 },
          { id: 'b1-4', name: 'Bio Oranges 1kg', qty: '1 ×', category: 'Groceries', categoryEmoji: '🛒', amount: '9,99', amountValue: 9.99 },
          { id: 'b1-5', name: 'Loose Bananas', qty: '1 ×', category: 'Groceries', categoryEmoji: '🛒', amount: '5,61', amountValue: 5.61 },
          { id: 'b1-6', name: 'Bottle deposit', qty: '1 ×', category: 'Disposal', categoryEmoji: '♻️', amount: '1,50', amountValue: 1.50 },
        ],
      },
    ],
  },
  {
    dateLabel: 'TUE, DEC 1',
    items: [
      {
        id: 'b2',
        merchant: 'Lidl',
        account: 'Millennium',
        category: 'Groceries',
        categoryEmoji: '🛒',
        categoryClass: '',
        amount: 'zł 42,69',
        amountValue: 42.69,
        currency: 'zł',
        date: 'Tue, Dec 1, 2026',
        income: false,
        isReviewed: true,
        isBundle: true,
        merchantPrimaryColor: '#FFCC00',
        merchantSecondaryColor: '#0050AA',
        merchantDisplay: 'LIDL',
        subItems: [
          { id: 'b2-1', name: 'Bottle deposit', qty: '1 ×', category: 'Disposal', categoryEmoji: '♻️', amount: '0,50', amountValue: 0.50 },
          { id: 'b2-2', name: 'Velvet Turbo Towel', qty: '1 ×', category: 'Gym', categoryEmoji: '🏋️', amount: '12,99', amountValue: 12.99 },
          { id: 'b2-3', name: 'Pressed multi-fruit juice', qty: '1 ×', category: 'Groceries', categoryEmoji: '🛒', amount: '6,99', amountValue: 6.99 },
          { id: 'b2-4', name: 'Pressed lemon juice', qty: '1 ×', category: 'Groceries', categoryEmoji: '🛒', amount: '11,24', amountValue: 11.24 },
          { id: 'b2-5', name: 'Fairy Dishwashing Liquid', qty: '1 ×', category: 'Household', categoryEmoji: '🏠', amount: '5,98', amountValue: 5.98 },
          { id: 'b2-6', name: 'Kitchen scourers MAXI', qty: '1 ×', category: 'Household', categoryEmoji: '🏠', amount: '4,99', amountValue: 4.99 },
        ],
      },
      {
        id: 'b3',
        merchant: 'Żabka',
        account: 'Revolut',
        category: 'Groceries',
        categoryEmoji: '🛒',
        categoryClass: '',
        amount: 'zł 10,38',
        amountValue: 10.38,
        currency: 'zł',
        date: 'Tue, Dec 1, 2026',
        income: false,
        isReviewed: false,
        isBundle: true,
        merchantPrimaryColor: '#00861e',
        merchantSecondaryColor: '#005e14',
        merchantDisplay: 'Ż',
        subItems: [
          { id: 'b3-1', name: 'HIT Marktiz Chocolate', qty: '1 × 6.8', category: 'Groceries', categoryEmoji: '🛒', amount: '6,80', amountValue: 6.80 },
          { id: 'b3-2', name: 'Premium XXL Kaiser Roll', qty: '6 × 0.69', category: 'Groceries', categoryEmoji: '🛒', amount: '3,58', amountValue: 3.58 },
        ],
      },
      {
        id: 'b4',
        merchant: 'Transfer OUT',
        account: 'Millennium',
        category: 'Misc',
        categoryEmoji: '💸',
        categoryClass: '',
        amount: 'zł 999,00',
        amountValue: 999.00,
        currency: 'zł',
        date: 'Tue, Dec 1, 2026',
        income: false,
        isReviewed: true,
        merchantPrimaryColor: '#E3195A',
        merchantSecondaryColor: '#c01148',
        merchantDisplay: 'M',
      },
      {
        id: 'b5',
        merchant: 'Uber',
        account: 'Millennium',
        category: 'Transport',
        categoryEmoji: '🚗',
        categoryClass: '',
        amount: 'zł 75,92',
        amountValue: 75.92,
        currency: 'zł',
        date: 'Tue, Dec 1, 2026',
        income: false,
        isReviewed: false,
        merchantPrimaryColor: '#fff',
        merchantSecondaryColor: '#1a1a1a',
        merchantDisplay: 'U',
      },
      {
        id: 'b6',
        merchant: 'Transfer IN',
        account: 'Millennium',
        category: 'Freelance',
        categoryEmoji: '💰',
        categoryClass: '',
        amount: 'zł 4 800,00',
        amountValue: 4800.00,
        currency: 'zł',
        date: 'Tue, Dec 1, 2026',
        income: true,
        isReviewed: true,
        merchantPrimaryColor: '#22c55e',
        merchantSecondaryColor: '#16a34a',
        merchantDisplay: 'M',
      },
    ],
  },
  {
    dateLabel: 'YESTERDAY',
    items: [
      { id: '1',  merchant: 'Chipotle Mexican Grill',           account: 'Freedom Unlimi...',       category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$6.57',    date: 'Thursday, Nov 6, 2025', income: false, tagIds: ['t1'], goalId: 'target-health', isReviewed: true },
      { id: '2',  merchant: 'To Savings',                       account: 'SoFi Checking',            category: '',            categoryEmoji: '',   categoryClass: '',                                       amount: '$378.74',  date: 'Thursday, Nov 6, 2025', income: false, goalId: 'target-emergency', isReviewed: false },
      { id: '3',  merchant: 'From Checking',                    account: 'SoFi Savings',             category: '',            categoryEmoji: '',   categoryClass: '',                                       amount: '$378.74',  date: 'Thursday, Nov 6, 2025', income: true, goalId: 'target-emergency', isReviewed: true  },
    ],
  },
  {
    dateLabel: 'WED, NOVEMBER 5',
    items: [
      { id: '4',  merchant: "Raising Cane's Chicken Fingers",   account: 'Freedom Unli...',          category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$27.72',   date: 'Wednesday, Nov 5, 2025', income: false, isReviewed: true },
      { id: '5',  merchant: 'In-n-out Foothillranch',           account: 'Freedom Unlimi...',        category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$20.00',   date: 'Wednesday, Nov 5, 2025', income: false, isReviewed: true },
      { id: '6',  merchant: 'Chipotle Mexican Grill',           account: 'Freedom Unlimi...',        category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$23.87',   date: 'Wednesday, Nov 5, 2025', income: false, isReviewed: true },
      { id: '7',  merchant: 'Online Deposit',                   account: "School's First Checki...", category: '',            categoryEmoji: '',   categoryClass: '',                                       amount: '$20.00',   date: 'Wednesday, Nov 5, 2025', income: true, isReviewed: true  },
    ],
  },
  {
    dateLabel: 'TUE, NOVEMBER 4',
    items: [
      { id: '8',  merchant: 'Cru-donations',                    account: 'Freedom Unlimited®',       category: 'DONATIONS',   categoryEmoji: '🤝', categoryClass: 'bg-cat-donations/15 text-cat-donations', amount: '$50.00',   date: 'Tuesday, Nov 4, 2025',   income: false, tagIds: ['t1'], isReviewed: true },
      { id: '9',  merchant: "Py *121-wahoo's Fish Taco",        account: 'Freedom Un...',            category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$19.83',   date: 'Tuesday, Nov 4, 2025',   income: false, isReviewed: true },
      { id: '10', merchant: 'Bagel And Brew',                   account: 'Freedom Unlimited® 7...', category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$10.33',   date: 'Tuesday, Nov 4, 2025',   income: false, isReviewed: true },
      { id: '11', merchant: 'Robinhood',                        account: 'SoFi Savings',             category: '',            categoryEmoji: '',   categoryClass: '',                                       amount: '$750.00',  date: 'Tuesday, Nov 4, 2025',   income: true, isReviewed: true  },
    ],
  },
  {
    dateLabel: 'MON, NOVEMBER 3',
    items: [
      { id: '12', merchant: 'Ralphs',                           account: 'Freedom Unlimited®',       category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$23.19',   date: 'Monday, Nov 3, 2025',    income: false, isReviewed: true },
      { id: '13', merchant: 'Rockharbor Churc',                 account: 'SoFi Savings',             category: 'DONATIONS',   categoryEmoji: '🤝', categoryClass: 'bg-cat-donations/15 text-cat-donations', amount: '$176.77',  date: 'Monday, Nov 3, 2025',    income: false, isReviewed: true },
    ],
  },
  {
    dateLabel: 'SUN, NOVEMBER 2',
    items: [
      { id: '14', merchant: 'Shell',                            account: 'Freedom Unlimited®',       category: 'GAS & TOLLS', categoryEmoji: '⛽', categoryClass: 'bg-cat-gas/15 text-cat-gas',             amount: '$55.73',   date: 'Sunday, Nov 2, 2025',    income: false, isReviewed: true },
      { id: '15', merchant: 'Chipotle Mexican Grill',           account: 'Freedom Unlimi...',        category: 'FOOD',        categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$24.04',   date: 'Sunday, Nov 2, 2025',    income: false, isReviewed: true },
      { id: '16', merchant: "Dunkin' Donuts",                   account: 'AMEX Gold Card',           category: '',            categoryEmoji: '',   categoryClass: '',                                       amount: '$7.00',    date: 'Sunday, Nov 2, 2025',    income: true, isReviewed: false  },
    ],
  },
  {
    dateLabel: 'SAT, NOVEMBER 1',
    items: [
      { id: '17', merchant: 'Zelle® Payment To',                account: '',                         category: 'DATES',       categoryEmoji: '📅', categoryClass: 'bg-cat-travel/15 text-cat-travel',       amount: '$85.00',   date: 'Saturday, Nov 1, 2025',  income: false, tagIds: ['t2'], isReviewed: true },
    ],
  },
  {
    dateLabel: 'FRI, OCTOBER 31',
    items: [
      { id: '18', merchant: 'Whole Foods Market',               account: 'Freedom Unlimited®',       category: 'GROCERIES',   categoryEmoji: '🛒', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$62.40',   date: 'Friday, Oct 31, 2025',   income: false, isReviewed: true },
      { id: '19', merchant: 'Spotify Premium',                  account: 'SoFi Checking',            category: 'SUBSCRIPTIONS', categoryEmoji: '🎵', categoryClass: 'bg-cat-entertainment/15 text-cat-entertainment', amount: '$11.99', date: 'Friday, Oct 31, 2025', income: false, isReviewed: true },
      { id: '20', merchant: 'BP Gas Station',                   account: 'Freedom Unlimited®',       category: 'GAS & TOLLS', categoryEmoji: '⛽', categoryClass: 'bg-cat-gas/15 text-cat-gas',             amount: '$48.15',   date: 'Friday, Oct 31, 2025',   income: false, isReviewed: false },
      { id: '21', merchant: 'Salary — October',                 account: 'SoFi Checking',            category: '',            categoryEmoji: '',   categoryClass: '',                                       amount: '$3,240.00', date: 'Friday, Oct 31, 2025',  income: true,  isReviewed: true },
    ],
  },
  {
    dateLabel: 'THU, OCTOBER 30',
    items: [
      { id: '22', merchant: 'Netflix',                          account: 'AMEX Gold Card',           category: 'SUBSCRIPTIONS', categoryEmoji: '🎬', categoryClass: 'bg-cat-entertainment/15 text-cat-entertainment', amount: '$15.49', date: 'Thursday, Oct 30, 2025', income: false, isReviewed: true },
      { id: '23', merchant: 'CVS Pharmacy',                     account: 'Freedom Unlimited®',       category: 'HEALTH',      categoryEmoji: '💊', categoryClass: 'bg-cat-health/15 text-cat-health',       amount: '$18.76',   date: 'Thursday, Oct 30, 2025', income: false, isReviewed: false },
      { id: '24', merchant: 'Costa Coffee',                     account: 'Freedom Unlimited®',       category: 'FOOD',        categoryEmoji: '☕', categoryClass: 'bg-cat-food/15 text-cat-food',           amount: '$8.20',    date: 'Thursday, Oct 30, 2025', income: false, tagIds: ['t1'], isReviewed: true },
    ],
  },
];

