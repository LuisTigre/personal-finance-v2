# Personal Finance MCP server

Lets Claude read your finances and register transactions, with or without a
receipt, in Personal Finance V2.
It talks to the same backend as the web app, with your normal login.

## Tools

| Tool | What it does | Writes? |
|---|---|---|
| `list_environments` | Your workspaces and their currency | no |
| `get_accounts_overview` | Balances, total assets, total debt, debt types and monthly payments, what is owed per debt type | no |
| `search_transactions` | Transactions by period, text, account, category, type, with totals | no |
| `get_spending_by_category` | Spent / earned per category against budget or target | no |
| `get_goals` | Savings goals | no |
| `list_categories` | Category names, for a new transaction or its receipt items | no |
| `create_transaction` | Registers an expense, income or transfer, with or without a receipt | yes, only with `confirm: true` |

### How `create_transaction` works

- **Without a receipt**: type, account, amount, date, and optionally merchant,
  description and category ("I spent 12 zł at MIX with Millennium").
- **With a receipt**: Claude reads the photo (or your JSON) and also sends the
  items and discounts. It is saved as one itemized expense.
- **Transfer**: `TRANSFER` with `fromAccount` and `toAccount` (for example paying the card).

It never saves on the first call:

1. Claude calls it with `confirm: false`. The server finds the environment,
   accounts and category by name, checks that the items minus discounts equal
   the amount, and asks the backend for possible duplicates. Nothing is saved;
   Claude shows you the preview.
   Nothing is saved; Claude shows you the preview.
2. Only after you say yes does Claude call it again with `confirm: true`.
3. If the same payment already exists (for example captured by Pay Notification
   Tracker), the server refuses to save until you choose: add the receipt items to
   that transaction (`attachToTransactionId`) or create a new one (`allowDuplicate`).

## Build

```bash
cd apps/mcp-server
npm install
npm run build
npm test
```

## Connect to Claude Desktop

Add this to `claude_desktop_config.json` (Settings → Developer → Edit config),
with the full path to this folder:

```json
{
  "mcpServers": {
    "personal-finance": {
      "command": "node",
      "args": ["/full/path/to/personal-finance-v2/apps/mcp-server/dist/index.js"],
      "env": {
        "PF_API_URL": "https://backend-latest-w3m0.onrender.com",
        "PF_EMAIL": "you@example.com",
        "PF_PASSWORD": "your app password",
        "PF_ENVIRONMENT": "",
        "PF_TIMEZONE": "Europe/Warsaw"
      }
    }
  }
}
```

`PF_ENVIRONMENT` is optional: set it to a workspace name to use it by default.
The password stays on your computer, in that config file.

## Connect to Claude Code

```bash
claude mcp add personal-finance \
  -e PF_API_URL=https://backend-latest-w3m0.onrender.com \
  -e PF_EMAIL=you@example.com -e PF_PASSWORD='your app password' \
  -- node /full/path/to/apps/mcp-server/dist/index.js
```

## Not yet

Using it from claude.ai and the Claude phone app needs a public HTTPS server
with OAuth login. That is the next step; this version runs on your computer.
