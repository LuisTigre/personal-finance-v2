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
        'Debt accounts have negative balances; monthlyPayment is the planned payment of a personal debt.',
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
        return ok({
          environment: env.name,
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
      description: 'Lists the expense and income category names, to pick a category for receipt items.',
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
    'register_receipt',
    {
      title: 'Register a receipt',
      description:
        'Registers an expense from a receipt that you have read (from a photo or JSON) as one itemized transaction. ' +
        'ALWAYS call it first with confirm=false: it checks the account, the totals and possible duplicates, and returns a preview. ' +
        'Show the preview to the user and call again with confirm=true only after the user says yes. ' +
        'If the preview lists a possible duplicate (for example the same payment already captured from a bank notification), ' +
        'ask the user: pass attachToTransactionId to add the items to that transaction, or allowDuplicate=true to create a new one.',
      inputSchema: {
        environment: environmentParam,
        account: z.string().describe('Account that paid, e.g. "Millennium" or "Impresja".'),
        merchant: z.string().min(1).describe('Shop name, e.g. "Zabka".'),
        date: z.string().describe('Receipt date: YYYY-MM-DD or YYYY-MM-DDTHH:mm in local time.'),
        total: z.number().positive().describe('Total paid, as printed on the receipt.'),
        currency: z.string().optional().describe('Defaults to the environment currency.'),
        description: z.string().optional(),
        items: z.array(itemSchema).min(1),
        discounts: z
          .array(z.object({ name: z.string().min(1), amount: z.number().positive().describe('Discount as a positive number.') }))
          .optional(),
        attachToTransactionId: z.string().optional().describe('Id of an existing transaction to add the items to.'),
        allowDuplicate: z.boolean().optional().describe('Create a new transaction even though a possible duplicate exists.'),
        confirm: z.boolean().optional().describe('false (default) = preview only. true = save, only after the user approved.'),
      },
      annotations: { destructiveHint: false, idempotentHint: false },
    },
    async (args) => {
      try {
        const env = await environment(args.environment);
        const accounts = await api.get<Account[]>(`${base(env)}/accounts`);
        const account = pickByName(accounts, args.account, 'account');
        const currency = (args.currency ?? env.baseCurrency ?? account.currency).toUpperCase();
        const transactionDate = receiptInstant(args.date, tz);

        const needsCategories = args.items.some((item) => item.category);
        const categories = needsCategories
          ? flatten(await api.get<Category[]>(`${base(env)}/categories`)).filter((c) => c.type === 'EXPENSE' && c.active !== false)
          : [];
        const items = args.items.map((item) => ({
          name: item.name,
          amount: money(item.amount),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineType: item.deposit ? 'deposit' : 'item',
          categoryId: item.category ? pickByName(categories, item.category, 'category').id : undefined,
          category: item.category,
        }));
        const discounts = (args.discounts ?? []).map((d) => ({ name: d.name, amount: money(d.amount) }));

        const lines = money(items.reduce((s, i) => s + i.amount, 0));
        const off = money(discounts.reduce((s, d) => s + d.amount, 0));
        const net = money(lines - off);
        const total = money(args.total);
        if (Math.abs(net - total) > 0.01) {
          throw new Error(
            `The items (${lines}) minus discounts (${off}) make ${net}, but the total is ${total}. ` +
              'Read the receipt again and fix the items, discounts or total.',
          );
        }

        const duplicates = await api.post<DuplicateCheck>(`${base(env)}/receipts/duplicate-check`, {
          merchant: args.merchant,
          receiptDate: transactionDate,
          totalAmount: total,
        });
        const candidates = (duplicates.candidates ?? []).map((c) => ({
          transactionId: c.transactionId,
          merchant: c.merchant,
          date: localDay(new Date(c.transactionDate), tz),
          amount: c.amount,
          currency: c.currency,
          description: c.description,
        }));

        const preview = {
          environment: env.name,
          account: account.name,
          merchant: args.merchant,
          date: args.date,
          total,
          currency,
          items: items.map(({ name, amount, quantity, category, lineType }) => ({
            name,
            amount,
            quantity,
            category: category ?? '(chosen by the app)',
            deposit: lineType === 'deposit' || undefined,
          })),
          discounts: discounts.length ? discounts : undefined,
          possibleDuplicates: candidates,
        };

        if (!args.confirm) {
          return ok({
            status: 'PREVIEW, nothing saved yet',
            ...preview,
            next: candidates.length
              ? 'Show this to the user. A similar transaction exists: ask whether to add the items to it (attachToTransactionId) or create a new one (allowDuplicate=true), then call again with confirm=true.'
              : 'Show this to the user and call again with confirm=true once they approve.',
          });
        }

        if (args.attachToTransactionId && !candidates.some((c) => c.transactionId === args.attachToTransactionId)) {
          // Not from the duplicate list: make sure it exists in this environment before itemizing it.
          await api.get(`${base(env)}/transactions/${encodeURIComponent(args.attachToTransactionId)}`);
        }
        if (candidates.length && !args.attachToTransactionId && !args.allowDuplicate) {
          throw new Error(
            'A similar transaction already exists, so nothing was saved. Ask the user whether to add the items to it ' +
              '(attachToTransactionId) or to create a new one (allowDuplicate=true).',
          );
        }

        const saved = await api.post<{ transactionId: string }>(`${base(env)}/receipts/confirm`, {
          accountId: account.id,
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
        return ok({
          status: args.attachToTransactionId ? 'SAVED: items added to the existing transaction' : 'SAVED: new transaction created',
          transactionId: saved.transactionId,
          ...preview,
          possibleDuplicates: undefined,
        });
      } catch (error) {
        return fail(error);
      }
    },
  );
}
