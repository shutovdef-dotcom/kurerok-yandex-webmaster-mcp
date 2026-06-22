const DEFAULT_BASE_URL = "https://api.webmaster.yandex.net/v4";
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_RETRIES = 2;

export type HttpMethod = "GET" | "POST" | "DELETE";

export interface RequestOptions {
  method?: HttpMethod;
  query?: Record<string, string | number | boolean | Array<string | number | boolean> | undefined>;
  body?: unknown;
}

export interface WebmasterClientOptions {
  token?: string;
  authScheme?: string;
  baseUrl?: string;
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
}

export class YandexWebmasterError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly responseBody?: string,
  ) {
    super(message);
    this.name = "YandexWebmasterError";
  }
}

export class YandexWebmasterClient {
  private userId?: string;
  private readonly token: string;
  private readonly authScheme: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly retries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: WebmasterClientOptions = {}) {
    const token = options.token ?? process.env.YANDEX_WEBMASTER_TOKEN;
    if (!token) {
      throw new YandexWebmasterError("YANDEX_WEBMASTER_TOKEN is required");
    }

    this.token = token;
    this.authScheme = options.authScheme ?? process.env.YANDEX_WEBMASTER_AUTH_SCHEME ?? "OAuth";
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.retries = options.retries ?? DEFAULT_RETRIES;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async getUserId(): Promise<string> {
    if (!this.userId) {
      const data = await this.request<{ user_id: string }>("/user");
      this.userId = data.user_id;
    }
    return this.userId;
  }

  async hostPath(hostId: string, suffix = ""): Promise<string> {
    const userId = await this.getUserId();
    return `/user/${encodeURIComponent(userId)}/hosts/${encodeURIComponent(hostId)}${suffix}`;
  }

  async request<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(path, this.baseUrl);

    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined) continue;
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        url.searchParams.append(key, String(item));
      }
    }

    let lastError: unknown;
    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const response = await this.fetchImpl(url, {
          method: options.method ?? "GET",
          signal: controller.signal,
          headers: {
            Authorization: `${this.authScheme} ${this.token}`,
            "Content-Type": "application/json",
          },
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
        });

        clearTimeout(timer);

        if (response.ok) {
          if (response.status === 204) return {} as T;
          return (await response.json()) as T;
        }

        const body = await response.text().catch(() => "");
        if (response.status >= 500 && attempt < this.retries) {
          await sleep(backoffMs(attempt));
          continue;
        }
        throw new YandexWebmasterError(`Yandex Webmaster API returned HTTP ${response.status}`, response.status, body);
      } catch (error) {
        clearTimeout(timer);
        lastError = error;
        if (error instanceof YandexWebmasterError) throw error;
        if (attempt < this.retries) {
          await sleep(backoffMs(attempt));
          continue;
        }
      }
    }

    throw lastError instanceof Error ? lastError : new YandexWebmasterError("Unknown Yandex Webmaster API error");
  }
}

export const getDefaultHostId = (hostId?: string): string => {
  const resolved = hostId ?? process.env.YANDEX_WEBMASTER_HOST_ID;
  if (!resolved) {
    throw new YandexWebmasterError("host_id is required or YANDEX_WEBMASTER_HOST_ID must be set");
  }
  return resolved;
};

export const redactSensitive = (value: string): string =>
  value.replace(/(OAuth|Bearer)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]");

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const backoffMs = (attempt: number): number => Math.min(500 * 2 ** attempt, 4_000);
