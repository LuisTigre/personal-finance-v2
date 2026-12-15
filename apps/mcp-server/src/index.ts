#!/usr/bin/env node
/**
 * Personal Finance V2 MCP server (stdio). Claude Desktop or Claude Code starts
 * it as a local process. Settings come from environment variables:
 *
 *   PF_API_URL              backend URL, e.g. https://backend-latest-w3m0.onrender.com
 *   PF_EMAIL, PF_PASSWORD   the app login
 *   PF_ENVIRONMENT          optional default environment name
 *   PF_TIMEZONE             optional, default Europe/Warsaw
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import { FinanceApi } from './api.js';
import { registerTools } from './tools.js';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing environment variable ${name}.`);
    process.exit(1);
  }
  return value;
}

const api = new FinanceApi({
  baseUrl: required('PF_API_URL'),
  email: required('PF_EMAIL'),
  password: required('PF_PASSWORD'),
});

const server = new McpServer({ name: 'personal-finance', version: '0.1.0' });
registerTools(server, api, {
  timeZone: process.env.PF_TIMEZONE || 'Europe/Warsaw',
  defaultEnvironment: process.env.PF_ENVIRONMENT || undefined,
});

await server.connect(new StdioServerTransport());
