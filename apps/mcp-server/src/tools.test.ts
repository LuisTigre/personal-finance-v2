import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { FinanceApi, type FetchFn } from './api.js';
import { endOfDay, receiptInstant, startOfDay } from './dates.js';
import { pickByName } from './resolve.js';
import { registerTools } from './tools.js';

const ENV = { id: 'env-1', name: 'Pessoal', type: 'PERSONAL', role: 'ADMIN', baseCurrency: 'PLN' };
const ACCOUNTS = [
  { id: 'acc-1', name: 'Millennium 360', currency: 'PLN', balance: 3800, accountType: 'CHECKING', category: 'DEPOSITORY' },
  { id: 'acc-2', name: 'Mastercard Impresja', currency: 'PLN', balance: -3028.75, accountType: 'CREDIT_CARD', category: 'CREDIT_CARDS' },
  { id: 'acc-3', name: 'Debt to Ana', currency: 'PLN', balance: -500, accountType: 'LOAN', category: 'LOANS', monthlyPayment: 100, debtTypeName: 'Personal', debtTypeEmoji: '🤝' },
  { id: 'acc-laura', name: 'Laura owes me', currency: 'PLN', balance: 200, accountType: 'RECEIVABLE', category: 'RECEIVABLES' },
  { id: 'acc-4', name: 'House', currency: 'PLN', balance: -1000, accountType: 'LOAN', category: 'LOANS', debtTypeName: null },
];
const CATEGORIES = [
  { id: 'cat-food', name: 'Food', type: 'EXPENSE', active: true, subcategories: [{ id: 'cat-snacks', name: 'Snacks', type: 'EXPENSE', active: true }] },
  { id: 'cat-salary', name: 'Salary', type: 'INCOME', active: true },
];

interface Call {
  method: string;
  path: string;
  body?: any;
}

function fakeBackend(overrides: { duplicates?: any[]; expireFirstToken?: boolean } = {}) {
  const calls: Call[] = [];
  let logins = 0;
  const fetchFn: FetchFn = async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const path = url.pathname;
    calls.push({ method, path: path + url.search, body });
    const json = (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

    if (path === '/api/auth/login') {
      logins += 1;
      return json({ token: `token-${logins}`, refreshToken: 'refresh', email: 'x', displayName: 'x' });
    }
    if (path === '/api/auth/refresh') {
      return json({ token: 'token-refreshed', refreshToken: 'refresh-2' });
    }
    const auth = (init?.headers as Record<string, string>)?.Authorization;
    if (overrides.expireFirstToken && auth === 'Bearer token-1') {
      return json({ message: 'expired' }, 401);
    }
    if (path === '/api/v1/environments') return json([ENV]);
    if (path === '/api/v1/environments/env-1/accounts') return json(ACCOUNTS);
    if (path === '/api/v1/environments/env-1/categories') return json(CATEGORIES);
    if (path === '/api/v1/environments/env-1/transactions' && method === 'POST') {
      return json({ id: 'created-tx', ...body }, 201);
    }
    if (path === '/api/v1/environments/env-1/transactions') {
      return json({
        items: [
          { id: 't1', type: 'EXPENSE', amount: 31.74, currency: 'PLN', transactionDate: '2026-12-14T20:21:00Z', merchant: 'ZABKA Z7180', categoryName: 'Food', accountName: 'Millennium 360' },
          { id: 't2', type: 'EXPENSE', amount: 77.99, currency: 'PLN', transactionDate: '2026-12-14T19:23:00Z', merchant: 'MEDIA MARKT', categoryName: 'Electronics', accountName: 'Mastercard Impresja' },
          { id: 't3', type: 'INCOME', amount: 3865.05, currency: 'PLN', transactionDate: '2026-12-14T15:37:00Z', merchant: 'Bank Millennium', categoryName: 'Salary', accountName: 'Millennium 360' },
        ],
      });
    }
    if (path === '/api/v1/environments/env-1/categories/summary') {
      return json([
        { id: 'cat-food', name: 'Food', type: 'EXPENSE', active: true, budget: 600, spent: 133.7, subcategories: [] },
        { id: 'cat-fun', name: 'Fun', type: 'EXPENSE', active: true, budget: null, spent: 0, subcategories: [] },
        { id: 'cat-salary', name: 'Salary', type: 'INCOME', active: true, budget: 3000, spent: 3865.05, subcategories: [] },
      ]);
    }
    if (path === '/api/v1/environments/env-1/receipts/duplicate-check') {
      const candidates = overrides.duplicates ?? [];
      return json({ duplicateFound: candidates.length > 0, candidates });
    }
    if (path === '/api/v1/environments/env-1/receipts/confirm') {
      return json({ transactionId: body.existingTransactionId ?? 'new-tx' });
    }
    return json({ message: 'not found' }, 404);
  };
  return { fetchFn, calls };
}

async function connect(backend: ReturnType<typeof fakeBackend>) {
  const api = new FinanceApi({ baseUrl: 'https://backend.test/', email: 'me@test', password: 'pw', fetchFn: backend.fetchFn });
  const server = new McpServer({ name: 'test', version: '0' });
  registerTools(server, api, { timeZone: 'Europe/Warsaw', now: () => new Date('2026-12-15T10:00:00Z') });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: 'test-client', version: '0' });
  await client.connect(clientSide);
  return async (name: string, args: Record<string, unknown> = {}) => {
    const result: any = await client.callTool({ name, arguments: args });
    const text = result.content[0].text as string;
    return { isError: Boolean(result.isError), text, data: result.isError ? undefined : JSON.parse(text) };
  };
}

const RECEIPT = {
  account: 'millennium',
  merchant: 'MIX',
  date: '2026-12-15T06:01',
  amount: 6,
  items: [
    { name: 'Bulka', amount: 2.5, category: 'snacks' },
    { name: 'Woda', amount: 3.5 },
  ],
};

test('dates use the local day in Warsaw', () => {
  assert.equal(startOfDay('2026-12-15', 'Europe/Warsaw'), '2026-12-14T23:00:00.000Z');
  assert.equal(endOfDay('2026-12-15', 'Europe/Warsaw'), '2026-12-15T23:00:00.000Z');
  assert.equal(startOfDay('2026-07-01', 'Europe/Warsaw'), '2026-06-30T22:00:00.000Z');
  assert.equal(receiptInstant('2026-12-15T06:01', 'Europe/Warsaw'), '2026-12-15T05:01:00.000Z');
  assert.equal(receiptInstant('2026-12-15T05:01:00Z', 'Europe/Warsaw'), '2026-12-15T05:01:00.000Z');
  assert.throws(() => receiptInstant('15/12/2026', 'Europe/Warsaw'));
});

test('names match without case or accents, and ambiguity is an error', () => {
  const items = [{ name: 'Millennium 360' }, { name: 'Mastercard Impresja' }, { name: 'Poupança' }];
  assert.equal(pickByName(items, 'MILLENNIUM', 'account').name, 'Millennium 360');
  assert.equal(pickByName(items, 'poupanca', 'account').name, 'Poupança');
  assert.throws(() => pickByName(items, 'm', 'account'), /More than one account/);
  assert.throws(() => pickByName(items, 'revolut', 'account'), /No account matches "revolut"/);
});

test('accounts overview sums assets and debt', async () => {
  const call = await connect(fakeBackend());
  const { data } = await call('get_accounts_overview');
  assert.deepEqual(data.totals, { PLN: { assets: 4000, debt: 4528.75 } });
  assert.deepEqual(data.owedToMe, { PLN: 200 });
  assert.equal(data.accounts.find((a: any) => a.name === 'Debt to Ana').monthlyPayment, 100);
  assert.equal(data.accounts.find((a: any) => a.name === 'Debt to Ana').debtType, 'Personal');
  assert.equal(data.accounts.find((a: any) => a.name === 'Mastercard Impresja').debtType, undefined);
  assert.deepEqual(data.debtByType, { Personal: 500, 'No type': 1000 });
});

test('search sends the local-day range and filters by category', async () => {
  const backend = fakeBackend();
  const call = await connect(backend);
  const { data } = await call('search_transactions', { from: '2026-12-01', to: '2026-12-14', category: 'food', account: 'millennium' });
  const request = backend.calls.find((c) => c.path.startsWith('/api/v1/environments/env-1/transactions'))!;
  const query = new URL('https://x' + request.path).searchParams;
  assert.equal(query.get('from'), '2026-11-30T23:00:00.000Z');
  assert.equal(query.get('to'), '2026-12-14T23:00:00.000Z');
  assert.equal(query.get('accountId'), 'acc-1');
  assert.equal(data.matched, 1);
  assert.equal(data.totals.expense, 31.74);
  assert.equal(data.transactions[0].date, '2026-12-14');
});

test('spending by category hides empty categories and shows what is left', async () => {
  const call = await connect(fakeBackend());
  const { data } = await call('get_spending_by_category');
  assert.equal(data.from, '2026-12-01');
  assert.equal(data.to, '2026-12-15');
  assert.deepEqual(data.expenses.map((c: any) => c.name), ['Food']);
  assert.equal(data.expenses[0].left, 466.3);
  assert.equal(data.totalEarned, 3865.05);
});

test('create_transaction previews without saving', async () => {
  const backend = fakeBackend();
  const call = await connect(backend);
  const { data } = await call('create_transaction', RECEIPT);
  assert.match(data.status, /PREVIEW/);
  assert.equal(data.account, 'Millennium 360');
  assert.equal(data.items[0].category, 'snacks');
  assert.ok(!backend.calls.some((c) => c.path.endsWith('/receipts/confirm')));
});

test('create_transaction rejects totals that do not add up', async () => {
  const backend = fakeBackend();
  const call = await connect(backend);
  const result = await call('create_transaction', { ...RECEIPT, amount: 7, confirm: true });
  assert.ok(result.isError);
  assert.match(result.text, /make 6, but the amount is 7/);
  assert.ok(!backend.calls.some((c) => c.path.endsWith('/receipts/confirm')));
});

test('create_transaction saves after confirmation with resolved ids', async () => {
  const backend = fakeBackend();
  const call = await connect(backend);
  const { data } = await call('create_transaction', { ...RECEIPT, discounts: [{ name: 'Promo', amount: 1 }], amount: 5, confirm: true });
  assert.match(data.status, /SAVED/);
  const confirm = backend.calls.find((c) => c.path.endsWith('/receipts/confirm'))!;
  assert.equal(confirm.body.accountId, 'acc-1');
  assert.equal(confirm.body.transactionDate, '2026-12-15T05:01:00.000Z');
  assert.equal(confirm.body.totalAmount, 5);
  assert.equal(confirm.body.currency, 'PLN');
  assert.equal(confirm.body.items[0].categoryId, 'cat-snacks');
  assert.equal(confirm.body.items[1].categoryId, undefined);
  assert.deepEqual(confirm.body.discounts, [{ name: 'Promo', amount: 1 }]);
});

test('create_transaction will not save over a possible duplicate without a choice', async () => {
  const duplicates = [{ transactionId: 'bank-tx', merchant: 'MIX', transactionDate: '2026-12-15T05:01:00Z', amount: 6, currency: 'PLN' }];
  const backend = fakeBackend({ duplicates });
  const call = await connect(backend);

  const preview = await call('create_transaction', RECEIPT);
  assert.equal(preview.data.possibleDuplicates[0].transactionId, 'bank-tx');

  const blocked = await call('create_transaction', { ...RECEIPT, confirm: true });
  assert.ok(blocked.isError);
  assert.ok(!backend.calls.some((c) => c.path.endsWith('/receipts/confirm')));

  const attached = await call('create_transaction', { ...RECEIPT, confirm: true, attachToTransactionId: 'bank-tx' });
  assert.match(attached.data.status, /added to the existing transaction/);
  const confirm = backend.calls.find((c) => c.path.endsWith('/receipts/confirm'))!;
  assert.equal(confirm.body.existingTransactionId, 'bank-tx');
});

test('an expired token is refreshed once', async () => {
  const backend = fakeBackend({ expireFirstToken: true });
  const call = await connect(backend);
  const { data } = await call('list_environments');
  assert.equal(data[0].name, 'Pessoal');
  assert.ok(backend.calls.some((c) => c.path === '/api/auth/refresh'));
});

const posted = (backend: ReturnType<typeof fakeBackend>) =>
  backend.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/environments/env-1/transactions');

test('an expense without a receipt is created as a plain transaction after confirmation', async () => {
  const backend = fakeBackend();
  const call = await connect(backend);
  const args = { account: 'millennium', amount: 6, date: '2026-12-15T06:01', merchant: 'MIX', category: 'food' };

  const preview = await call('create_transaction', args);
  assert.match(preview.data.status, /PREVIEW/);
  assert.equal(preview.data.category, 'Food');
  assert.equal(posted(backend).length, 0);

  const saved = await call('create_transaction', { ...args, confirm: true });
  assert.equal(saved.data.transactionId, 'created-tx');
  const body = posted(backend)[0].body;
  assert.deepEqual(
    { type: body.type, accountId: body.accountId, amount: body.amount, categoryId: body.categoryId, transactionDate: body.transactionDate },
    { type: 'EXPENSE', accountId: 'acc-1', amount: 6, categoryId: 'cat-food', transactionDate: '2026-12-15T05:01:00.000Z' },
  );
  assert.ok(!backend.calls.some((c) => c.path.endsWith('/receipts/confirm')));
});

test('income uses an income category', async () => {
  const backend = fakeBackend();
  const call = await connect(backend);
  await call('create_transaction', { type: 'INCOME', account: 'millennium', amount: 3865.05, date: '2026-12-14', merchant: 'Employer', category: 'salary', confirm: true });
  assert.equal(posted(backend)[0].body.categoryId, 'cat-salary');
  const wrong = await call('create_transaction', { type: 'INCOME', account: 'millennium', amount: 10, date: '2026-12-14', category: 'food' });
  assert.ok(wrong.isError);
  assert.match(wrong.text, /No income category matches "food"/);
});

test('a transfer pays a card from checking, with no duplicate check', async () => {
  const backend = fakeBackend();
  const call = await connect(backend);
  const { data } = await call('create_transaction', { type: 'TRANSFER', fromAccount: 'millennium', toAccount: 'impresja', amount: 500, date: '2026-12-15', confirm: true });
  assert.match(data.status, /SAVED/);
  const body = posted(backend)[0].body;
  assert.equal(body.fromAccountId, 'acc-1');
  assert.equal(body.toAccountId, 'acc-2');
  assert.equal(body.accountId, undefined);
  assert.ok(!backend.calls.some((c) => c.path.endsWith('/duplicate-check')));
});

test('a plain transaction over a possible duplicate needs allowDuplicate', async () => {
  const duplicates = [{ transactionId: 'bank-tx', merchant: 'MIX', transactionDate: '2026-12-15T05:01:00Z', amount: 6, currency: 'PLN' }];
  const backend = fakeBackend({ duplicates });
  const call = await connect(backend);
  const args = { account: 'millennium', amount: 6, date: '2026-12-15T06:01', merchant: 'MIX' };
  const blocked = await call('create_transaction', { ...args, confirm: true });
  assert.ok(blocked.isError);
  assert.equal(posted(backend).length, 0);
  await call('create_transaction', { ...args, confirm: true, allowDuplicate: true });
  assert.equal(posted(backend).length, 1);
});

test('receipt items are only for expenses and need a merchant', async () => {
  const call = await connect(fakeBackend());
  const income = await call('create_transaction', { ...RECEIPT, type: 'INCOME' });
  assert.match(income.text, /only for an expense/);
  const { merchant: _omit, ...noMerchant } = RECEIPT;
  const missing = await call('create_transaction', noMerchant);
  assert.match(missing.text, /needs the merchant/);
});
