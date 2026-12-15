/**
 * Small client for the Personal Finance V2 backend. It logs in with the
 * user's email and password, keeps the JWT in memory, and refreshes it
 * once when the backend answers 401.
 */

export type FetchFn = typeof fetch;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface AuthResponse {
  token: string;
  refreshToken: string;
}

export interface ApiOptions {
  baseUrl: string;
  email: string;
  password: string;
  fetchFn?: FetchFn;
}

export class FinanceApi {
  private token: string | null = null;
  private refreshToken: string | null = null;
  private readonly baseUrl: string;
  private readonly fetchFn: FetchFn;

  constructor(private readonly options: ApiOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.fetchFn = options.fetchFn ?? fetch;
  }

  get<T>(path: string, query?: Record<string, string | undefined>): Promise<T> {
    return this.request<T>('GET', withQuery(path, query));
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('POST', path, body);
  }

  private async request<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
    if (!this.token) {
      await this.login();
    }
    const response = await this.fetchFn(this.baseUrl + path, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 401 && !retried) {
      await this.renew();
      return this.request<T>(method, path, body, true);
    }
    if (!response.ok) {
      throw new ApiError(response.status, await errorMessage(response));
    }
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private async login(): Promise<void> {
    const auth = await this.auth('/api/auth/login', {
      email: this.options.email,
      password: this.options.password,
    });
    this.token = auth.token;
    this.refreshToken = auth.refreshToken;
  }

  private async renew(): Promise<void> {
    if (this.refreshToken) {
      try {
        const auth = await this.auth('/api/auth/refresh', { refreshToken: this.refreshToken });
        this.token = auth.token;
        this.refreshToken = auth.refreshToken ?? this.refreshToken;
        return;
      } catch {
        // Fall back to a fresh login below.
      }
    }
    this.token = null;
    await this.login();
  }

  private async auth(path: string, body: unknown): Promise<AuthResponse> {
    const response = await this.fetchFn(this.baseUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new ApiError(response.status, `Login failed: ${await errorMessage(response)}`);
    }
    return (await response.json()) as AuthResponse;
  }
}

function withQuery(path: string, query?: Record<string, string | undefined>): string {
  if (!query) {
    return path;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      params.set(key, value);
    }
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

async function errorMessage(response: Response): Promise<string> {
  const text = await response.text().catch(() => '');
  try {
    const json = JSON.parse(text) as { message?: string; detail?: string; error?: string };
    return json.message || json.detail || json.error || `HTTP ${response.status}`;
  } catch {
    return text || `HTTP ${response.status}`;
  }
}
