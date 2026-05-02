// Shared Transaction type and mock data used by both Feed and Detail components

export interface Transaction {
  id: string;
  parentId?: string;
  recurringEventId?: string;
  recurringOccurrenceId?: string;
  merchant: string;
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
  transactionDate?: string;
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
  accountProvider?: string;
  isItemized?: boolean;
  itemCount?: number;
  itemStoreName?: string;
}

export interface TransactionGroup {
  dateLabel: string;
  items: Transaction[];
}

export const TRANSACTIONS: TransactionGroup[] = [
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

