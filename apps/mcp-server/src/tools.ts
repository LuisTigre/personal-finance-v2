import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

import { FinanceApi } from './api.js';
import { endOfDay, firstOfMonth, localDay, receiptInstant, startOfDay } from './dates.js';
import { fold, pickByName } from './resolve.js';

// ---- Backend shapes (only the fields used here) ----

interface Environment {
  id: string;
  name: string;
  type: string;
  baseCurrency: string;
}

interface Account {
  id: string;
  name: string;
  currency: string;
  balance: number;
  provider?: string;
  maskedNumber?: string;
  monthlyPayment?: number | null;
  accountType: string;
  category: string;
  debtTypeName?: string | null;
  debtTypeEmoji?: string | null;
}

interface Category {
  id: string;
  name: string;
  type: string;
  emoji?: string;
  active: boolean;
  budget?: number | null;
  subcategories?: Category[];
}

interface CategorySummary extends Category {
  spent?: number | null;
  subcategories?: CategorySummary[];
}

interface Transaction {
  id: string;
  parentId?: string | null;
  type: string;
  amount: number;
  currency: string;
  transactionDate: string;
  categoryName?: string | null;
  description?: string | null;
  merchant?: string | null;
  accountName?: string | null;
  fromAccountName?: string | null;
  toAccountName?: string | null;
  itemCount?: number;
  isReviewed?: boolean;
}

interface Goal {
  id: string;
  name: string;
  emoji?: string;
  description?: string;
  targetAmount: number;
  initialAmount?: number;
}

interface DuplicateCheck {
  duplicateFound: boolean;
  message?: string;
  candidates?: {
    transactionId: string;
    merchant?: string;
    transactionDate: string;
    amount: number;
    currency: string;
    description?: string;
  }[];
}

export interface ToolOptions {
  timeZone: string;
  defaultEnvironment?: string;
  now?: () => Date;
}

const DEBT_CATEGORIES = new Set(['CREDIT_CARDS', 'LOANS']);

const environmentParam = z
  .string()
  .optional()
  .describe('Environment (workspace) name, e.g. "Personal". Leave out when the user has only one.');

const dayParam = (what: string) => z.string().optional().describe(`${what}, as YYYY-MM-DD in the user's local time.`);

function ok(data: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

function fail(error: unknown): CallToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { isError: true, content: [{ type: 'text', text: message }] };
}

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

function flatten<T extends { subcategories?: T[] }>(items: T[]): T[] {
  return items.flatMap((item) => [item, ...flatten(item.subcategories ?? [])]);
}

export function registerTools(server: McpServer, api: FinanceApi, options: ToolOptions): void {
  const now = options.now ?? (() => new Date());
  const tz = options.timeZone;

  async function environment(name?: string): Promise<Environment> {
    const environments = await api.get<Environment[]>('/api/v1/environments');
    const wanted = name ?? options.defaultEnvironment;
    if (wanted) {
      return pickByName(environments, wanted, 'environment');
    }
    if (environments.length === 1) {
      return environments[0];
    }
    throw new Error(
      `The user has ${environments.length} environments: ${environments.map((e) => `"${e.name}"`).join(', ')}. Ask which one.`,
    );
  }

  const base = (env: Environment) => `/api/v1/environments/${env.id}`;

  function range(from?: string, to?: string) {
    const fromDay = from ?? firstOfMonth(now(), tz);
    const toDay = to ?? localDay(now(), tz);
    return { fromDay, toDay, from: startOfDay(fromDay, tz), to: endOfDay(toDay, tz) };
  }

  server.registerTool(
    'list_environments',
    {
      title: 'List environments',
      description: 'Lists the workspaces (environments) the user belongs to, with their base currency.',
      annotations: { readOnlyHint: true },
    },
    async () => {
      try {
        const environments = await api.get<Environment[]>('/api/v1/environments');
        return ok(environments.map(({ name, type, baseCurrency }) => ({ name, type, baseCurrency })));
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    'get_accounts_overview',
    {
      title: 'Accounts overview',
      description:
        'Current balance of every account, plus total assets and total debt (credit cards and personal debts). ' +
        'Debt accounts have negative balances; monthlyPayment is the planned payment of a debt, and debtType says what kind ' +
        'of debt it is (Personal, Mortgage, ...). debtByType totals what is still owed per debt type. ' +
        'Accounts in group RECEIVABLES are money people owe the user (positive balances, counted in assets); ' +
        'owedToMe totals them per currency.',
      inputSchema: { environment: environmentParam },
      annotations: { readOnlyHint: true },
    },
    async ({ environment: envName }) => {
      try {
        const env = await environment(envName);
        const accounts = await api.get<Account[]>(`${base(env)}/accounts`);
        const totals: Record<string, { assets: number; debt: number }> = {};
        for (const account of accounts) {
          const bucket = (totals[account.currency] ??= { assets: 0, debt: 0 });
          if (DEBT_CATEGORIES.has(account.category)) {
            bucket.debt += account.balance;
          } else {
            bucket.assets += account.balance;
          }
        }
        const debtByType: Record<string, number> = {};
        for (const account of accounts) {
          if (account.category === 'LOANS' && account.balance < 0) {
            const type = account.debtTypeName ?? 'No type';
            debtByType[type] = money((debtByType[type] ?? 0) - account.balance);
          }
        }
        const owedToMe: Record<string, number> = {};
        for (const account of accounts) {
          if (account.category === 'RECEIVABLES' && account.balance > 0) {
            owedToMe[account.currency] = money((owedToMe[account.currency] ?? 0) + account.balance);
          }
        }
        return ok({
          environment: env.name,
          debtByType: Object.keys(debtByType).length ? debtByType : undefined,
          owedToMe: Object.keys(owedToMe).length ? owedToMe : undefined,
          totals: Object.fromEntries(
            Object.entries(totals).map(([currency, t]) => [
              currency,
              { assets: money(t.assets), debt: money(Math.abs(Math.min(0, t.debt))) },
            ]),
          ),
          accounts: accounts.map((a) => ({
            name: a.name,
            type: a.accountType,
            group: a.category,
            balance: a.balance,
            currency: a.currency,
            bank: a.provider ?? undefined,
            card: a.maskedNumber ?? undefined,
            monthlyPayment: a.monthlyPayment ?? undefined,
            debtType: a.category === 'LOANS' ? (a.debtTypeName ?? 'No type') : undefined,
          })),
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    'search_transactions',
    {
      title: 'Search transactions',
      description:
        'Finds transactions in a date range (default: this month so far). Filter by text (merchant or description), ' +
        'account name, category name, or type. Returns income/expense totals for the whole match and the newest rows.',
      inputSchema: {
        environment: environmentParam,
        from: dayParam('First day (default: first day of this month)'),
        to: dayParam('Last day, included (default: today)'),
        text: z.string().optional().describe('Words in the merchant or description, e.g. "zabka".'),
        account: z.string().optional().describe('Account name, e.g. "Millennium".'),
        category: z.string().optional().describe('Category name, e.g. "Food".'),
        type: z.enum(['EXPENSE', 'INCOME', 'TRANSFER']).optional(),
        limit: z.number().int().min(1).max(200).optional().describe('Most rows to return (default 50).'),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const env = await environment(args.environment);
        const period = range(args.from, args.to);
        let accountId: string | undefined;
        if (args.account) {
          const accounts = await api.get<Account[]>(`${base(env)}/accounts`);
          accountId = pickByName(accounts, args.account, 'account').id;
        }
        const result = await api.get<{ items: Transaction[] }>(`${base(env)}/transactions`, {
          from: period.from,
          to: period.to,
          accountId,
          type: args.type,
          q: args.text,
        });
        let rows = result.items ?? [];
        if (args.category) {
          const wanted = fold(args.category);
          rows = rows.filter((tx) => tx.categoryName && fold(tx.categoryName).includes(wanted));
        }
        rows.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
        const sum = (type: string) => money(rows.filter((tx) => tx.type === type).reduce((s, tx) => s + Math.abs(tx.amount), 0));
        const limit = args.limit ?? 50;
        return ok({
          environment: env.name,
          from: period.fromDay,
          to: period.toDay,
          matched: rows.length,
          totals: { expense: sum('EXPENSE'), income: sum('INCOME'), transfer: sum('TRANSFER') },
          shown: Math.min(limit, rows.length),
          transactions: rows.slice(0, limit).map((tx) => ({
            id: tx.id,
            date: localDay(new Date(tx.transactionDate), tz),
            merchant: tx.merchant ?? undefined,
            description: tx.description ?? undefined,
            amount: tx.amount,
            currency: tx.currency,
            type: tx.type,
            category: tx.categoryName ?? undefined,
            account: tx.accountName ?? tx.fromAccountName ?? tx.toAccountName ?? undefined,
            items: tx.itemCount || undefined,
          })),
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    'get_spending_by_category',
    {
      title: 'Spending by category',
      description:
        'How much was spent (or earned) per category in a period, next to its monthly budget (or income target). ' +
        'Default period: this month so far. Transfers are not counted as spending.',
      inputSchema: {
        environment: environmentParam,
        from: dayParam('First day (default: first day of this month)'),
        to: dayParam('Last day, included (default: today)'),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const env = await environment(args.environment);
        const period = range(args.from, args.to);
        const summaries = await api.get<CategorySummary[]>(`${base(env)}/categories/summary`, {
          from: period.from,
          to: period.to,
        });
        const row = (c: CategorySummary) => {
          const spent = money(c.spent ?? 0);
          const budget = c.budget ?? undefined;
          return {
            name: c.name,
            emoji: c.emoji ?? undefined,
            amount: spent,
            budget,
            left: budget === undefined || budget === null ? undefined : money(budget - spent),
          };
        };
        const relevant = summaries.filter((c) => c.active !== false && ((c.spent ?? 0) !== 0 || (c.budget ?? 0) !== 0));
        const group = (type: string) =>
          relevant
            .filter((c) => c.type === type)
            .map((c) => ({
              ...row(c),
              subcategories: (c.subcategories ?? []).filter((s) => (s.spent ?? 0) !== 0).map(row),
            }))
            .sort((a, b) => b.amount - a.amount);
        const expenses = group('EXPENSE');
        const income = group('INCOME');
        return ok({
          environment: env.name,
          currency: env.baseCurrency,
          from: period.fromDay,
          to: period.toDay,
          totalSpent: money(expenses.reduce((s, c) => s + c.amount, 0)),
          totalEarned: money(income.reduce((s, c) => s + c.amount, 0)),
          expenses,
          income,
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    'get_goals',
    {
      title: 'Savings goals',
      description: 'Lists the savings goals with their target and starting amounts.',
      inputSchema: { environment: environmentParam },
      annotations: { readOnlyHint: true },
    },
    async ({ environment: envName }) => {
      try {
        const env = await environment(envName);
        const goals = await api.get<Goal[]>(`${base(env)}/goals`);
        return ok({
          environment: env.name,
          goals: goals.map((g) => ({
            name: g.name,
            emoji: g.emoji,
            description: g.description,
            target: g.targetAmount,
            startedWith: g.initialAmount ?? 0,
          })),
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    'list_categories',
    {
      title: 'List categories',
      description: 'Lists the expense and income category names, to pick a category for a new transaction or its receipt items.',
      inputSchema: { environment: environmentParam },
      annotations: { readOnlyHint: true },
    },
    async ({ environment: envName }) => {
      try {
        const env = await environment(envName);
        const categories = await api.get<Category[]>(`${base(env)}/categories`);
        const active = categories.filter((c) => c.active !== false);
        const names = (type: string) =>
          active
            .filter((c) => c.type === type)
            .map((c) => ({
              name: c.name,
              emoji: c.emoji,
              subcategories: (c.subcategories ?? []).filter((s) => s.active !== false).map((s) => s.name),
            }));
        return ok({ environment: env.name, expense: names('EXPENSE'), income: names('INCOME') });
      } catch (error) {
        return fail(error);
      }
    },
  );

  const itemSchema = z.object({
    name: z.string().min(1).describe('Product name as printed on the receipt.'),
    amount: z.number().positive().describe('Line total paid for this product (after quantity), positive.'),
    quantity: z.number().positive().optional(),
    unitPrice: z.number().positive().optional(),
    category: z.string().optional().describe('Category name from list_categories. Leave out to let the app choose.'),
    deposit: z.boolean().optional().describe('True for a bottle deposit (kaucja) line.'),
  });

  server.registerTool(
    'create_transaction',
    {
      title: 'Register a transaction',
      description:
        'Registers one transaction, with or without a receipt. ' +
        'Without a receipt: give type, account, amount, date, and optionally merchant, description and category. ' +
        'With a receipt (an expense whose photo or JSON you have read): also give items (and discounts); ' +
        'it is saved as one itemized expense whose items must add up to the amount. ' +
        'For a transfer between two of the user\'s accounts use type TRANSFER with fromAccount and toAccount. ' +
        'ALWAYS call it first with confirm=false: it finds the accounts and category by name, checks the totals and ' +
        'possible duplicates, and returns a preview without saving. Show the preview to the user and call again with ' +
        'confirm=true only after the user says yes. If the preview lists a possible duplicate (for example the same payment ' +
        'already captured from a bank notification), ask the user: with items, attachToTransactionId adds them to that ' +
        'transaction; otherwise allowDuplicate=true creates a new one.',
      inputSchema: {
        environment: environmentParam,
        type: z.enum(['EXPENSE', 'INCOME', 'TRANSFER']).optional().describe('Default EXPENSE.'),
        account: z.string().optional().describe('Account that paid or received, e.g. "Millennium". Not for transfers.'),
        fromAccount: z.string().optional().describe('Transfer only: account the money leaves.'),
        toAccount: z.string().optional().describe('Transfer only: account the money goes to (e.g. a card or a debt).'),
        amount: z.number().positive().describe('Total amount, positive (the receipt total when there are items).'),
        date: z.string().describe('Date: YYYY-MM-DD or YYYY-MM-DDTHH:mm in local time.'),
        merchant: z.string().optional().describe('Shop or payer name, e.g. "Zabka". Required with items.'),
        description: z.string().optional(),
        category: z.string().optional().describe('Category name, for a transaction without items. Leave out to let the app choose.'),
        currency: z.string().optional().describe('Defaults to the environment currency.'),
        items: z.array(itemSchema).optional().describe('Receipt lines. Leave out for a transaction without a receipt.'),
        discounts: z
          .array(z.object({ name: z.string().min(1), amount: z.number().positive().describe('Discount as a positive number.') }))
          .optional(),
        attachToTransactionId: z.string().optional().describe('With items: id of an existing transaction to add the items to.'),
        allowDuplicate: z.boolean().optional().describe('Create a new transaction even though a possible duplicate exists.'),
        confirm: z.boolean().optional().describe('false (default) = preview only. true = save, only after the user approved.'),
      },
      annotations: { destructiveHint: false, idempotentHint: false },
    },
    async (args) => {
      try {
        const type = args.type ?? 'EXPENSE';
        const hasItems = (args.items?.length ?? 0) > 0;
        if (hasItems && type !== 'EXPENSE') {
          throw new Error('Receipt items are only for an expense. Use type EXPENSE, or leave out items.');
        }
        if (hasItems && !args.merchant) {
          throw new Error('A receipt needs the merchant (shop name).');
        }
        if (!hasItems && (args.discounts?.length || args.attachToTransactionId)) {
          throw new Error('discounts and attachToTransactionId only apply with receipt items.');
        }

        const env = await environment(args.environment);
        const accounts = await api.get<Account[]>(`${base(env)}/accounts`);
        let account: Account | undefined;
        let fromAccount: Account | undefined;
        let toAccount: Account | undefined;
        if (type === 'TRANSFER') {
          if (!args.fromAccount || !args.toAccount) {
            throw new Error('A transfer needs fromAccount and toAccount.');
          }
          fromAccount = pickByName(accounts, args.fromAccount, 'account');
          toAccount = pickByName(accounts, args.toAccount, 'account');
          if (fromAccount.id === toAccount.id) {
            throw new Error('fromAccount and toAccount are the same account.');
          }
        } else {
          if (!args.account) {
            throw new Error('Say which account paid or received (account).');
          }
          account = pickByName(accounts, args.account, 'account');
        }
        const currency = (args.currency ?? env.baseCurrency ?? (account ?? fromAccount)!.currency).toUpperCase();
        const transactionDate = receiptInstant(args.date, tz);
        const total = money(args.amount);

        const wantsCategory = Boolean(args.category) || (args.items ?? []).some((item) => item.category);
        const categories = wantsCategory
          ? flatten(await api.get<Category[]>(`${base(env)}/categories`)).filter((c) => c.active !== false)
          : [];
        const categoryOfType = (name: string, categoryType: string) =>
          pickByName(categories.filter((c) => c.type === categoryType), name, `${categoryType.toLowerCase()} category`);
        if (args.category && type === 'TRANSFER') {
          throw new Error('A transfer has no category.');
        }
        const category = args.category && !hasItems ? categoryOfType(args.category, type) : undefined;

        const items = (args.items ?? []).map((item) => ({
          name: item.name,
          amount: money(item.amount),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineType: item.deposit ? 'deposit' : 'item',
          categoryId: item.category ? categoryOfType(item.category, 'EXPENSE').id : undefined,
          category: item.category,
        }));
        const discounts = (args.discounts ?? []).map((d) => ({ name: d.name, amount: money(d.amount) }));
        if (hasItems) {
          const lines = money(items.reduce((s, i) => s + i.amount, 0));
          const off = money(discounts.reduce((s, d) => s + d.amount, 0));
          const net = money(lines - off);
          if (Math.abs(net - total) > 0.01) {
            throw new Error(
              `The items (${lines}) minus discounts (${off}) make ${net}, but the amount is ${total}. ` +
                'Read the receipt again and fix the items, discounts or amount.',
            );
          }
        }

        // Transfers move money between the user's own accounts; there is nothing to match.
        const candidates =
          type === 'TRANSFER' || !args.merchant
            ? []
            : (
                (
                  await api.post<DuplicateCheck>(`${base(env)}/receipts/duplicate-check`, {
                    merchant: args.merchant,
                    receiptDate: transactionDate,
                    totalAmount: total,
                  })
                ).candidates ?? []
              ).map((c) => ({
                transactionId: c.transactionId,
                merchant: c.merchant,
                date: localDay(new Date(c.transactionDate), tz),
                amount: c.amount,
                currency: c.currency,
                description: c.description,
              }));

        const preview = {
          environment: env.name,
          type,
          account: account?.name,
          fromAccount: fromAccount?.name,
          toAccount: toAccount?.name,
          merchant: args.merchant,
          description: args.description,
          date: args.date,
          amount: total,
          currency,
          category: hasItems ? undefined : (category?.name ?? (type === 'TRANSFER' ? undefined : '(chosen by the app)')),
          items: hasItems
            ? items.map(({ name, amount, quantity, category: itemCategory, lineType }) => ({
                name,
                amount,
                quantity,
                category: itemCategory ?? '(chosen by the app)',
                deposit: lineType === 'deposit' || undefined,
              }))
            : undefined,
          discounts: discounts.length ? discounts : undefined,
          possibleDuplicates: candidates,
        };

        if (!args.confirm) {
          const duplicateChoice = hasItems
            ? 'ask whether to add the items to it (attachToTransactionId) or create a new one (allowDuplicate=true)'
            : 'ask whether it is really a new transaction (allowDuplicate=true)';
          return ok({
            status: 'PREVIEW, nothing saved yet',
            ...preview,
            next: candidates.length
              ? `Show this to the user. A similar transaction exists: ${duplicateChoice}, then call again with confirm=true.`
              : 'Show this to the user and call again with confirm=true once they approve.',
          });
        }

        if (candidates.length && !args.attachToTransactionId && !args.allowDuplicate) {
          throw new Error(
            'A similar transaction already exists, so nothing was saved. Ask the user what to do: ' +
              (hasItems ? 'add the items to it (attachToTransactionId) or ' : '') +
              'create a new one (allowDuplicate=true).',
          );
        }

        let transactionId: string;
        if (hasItems) {
          if (args.attachToTransactionId && !candidates.some((c) => c.transactionId === args.attachToTransactionId)) {
            // Not from the duplicate list: make sure it exists in this environment before itemizing it.
            await api.get(`${base(env)}/transactions/${encodeURIComponent(args.attachToTransactionId)}`);
          }
          const saved = await api.post<{ transactionId: string }>(`${base(env)}/receipts/confirm`, {
            accountId: account!.id,
            transactionDate,
            merchant: args.merchant,
            description: args.description,
            totalAmount: total,
            currency,
            existingTransactionId: args.attachToTransactionId,
            items: items.map(({ name, amount, quantity, unitPrice, lineType, categoryId }) => ({
              name,
              amount,
              quantity,
              unitPrice,
              lineType,
              categoryId,
            })),
            discounts,
          });
          transactionId = saved.transactionId;
        } else {
          const saved = await api.post<{ id: string }>(`${base(env)}/transactions`, {
            type,
            accountId: account?.id,
            fromAccountId: fromAccount?.id,
            toAccountId: toAccount?.id,
            amount: total,
            currency,
            transactionDate,
            categoryId: category?.id,
            description: args.description,
            merchant: args.merchant,
          });
          transactionId = saved.id;
        }
        return ok({
          status: args.attachToTransactionId ? 'SAVED: items added to the existing transaction' : 'SAVED: new transaction created',
          transactionId,
          ...preview,
          possibleDuplicates: undefined,
        });
      } catch (error) {
        return fail(error);
      }
    },
  );
}
