import { z } from "zod";
import { YandexWebmasterClient, getDefaultHostId } from "./client.js";

export type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: Record<string, unknown>;
};

const hostSchema = {
  host_id: z.string().optional().describe("Yandex Webmaster host id, for example https:kurerok.ru:443. Defaults to YANDEX_WEBMASTER_HOST_ID."),
};

export const dateRangeSchema = {
  date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Start date, YYYY-MM-DD."),
  date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("End date, YYYY-MM-DD."),
};

export const schemas = {
  empty: {},
  host: hostSchema,
  dateRange: { ...hostSchema, ...dateRangeSchema },
  recrawlSubmit: {
    ...hostSchema,
    urls: z.array(z.string().url()).min(1).max(150).describe("Absolute URLs to send to Yandex recrawl queue."),
    confirmed: z.boolean().describe("Must be true. This spends Yandex recrawl quota."),
  },
  sitemapAdd: {
    ...hostSchema,
    sitemap_url: z.string().url().describe("Absolute sitemap URL."),
    confirmed: z.boolean().describe("Must be true. This changes Yandex Webmaster state."),
  },
  externalLinks: {
    ...hostSchema,
    limit: z.number().int().min(1).max(500).default(100).optional(),
    offset: z.number().int().min(0).default(0).optional(),
  },
};

export const asText = (label: string, data: unknown): ToolResult => {
  const structuredContent =
    typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : { data };

  return {
    content: [{ type: "text", text: `${label}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent,
  };
};

export const createHandlers = (client = new YandexWebmasterClient()) => ({
  async getUser(): Promise<ToolResult> {
    const user_id = await client.getUserId();
    return asText("Yandex Webmaster user", { user_id });
  },

  async listHosts(): Promise<ToolResult> {
    const userId = await client.getUserId();
    const data = await client.request(`/user/${encodeURIComponent(userId)}/hosts/`);
    return asText("Yandex Webmaster hosts", data);
  },

  async getHostSummary(input: { host_id?: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/summary/");
    const data = await client.request(path);
    return asText("Yandex Webmaster host summary", data);
  },

  async getDiagnostics(input: { host_id?: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/diagnostics/");
    const data = await client.request(path);
    return asText("Yandex Webmaster diagnostics", data);
  },

  async getSitemaps(input: { host_id?: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/sitemaps/");
    const data = await client.request(path);
    return asText("Yandex Webmaster sitemaps", data);
  },

  async addSitemap(input: { host_id?: string; sitemap_url: string; confirmed: boolean }): Promise<ToolResult> {
    if (!input.confirmed) throw new Error("Set confirmed=true to add a sitemap in Yandex Webmaster.");
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/user-added-sitemaps/");
    const data = await client.request(path, { method: "POST", body: { sitemap_url: input.sitemap_url } });
    return asText("Yandex Webmaster add sitemap result", data);
  },

  async getSearchQueries(input: { host_id?: string; date_from: string; date_to: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/search-queries/all/history/");
    const data = await client.request(path, {
      query: {
        date_from: input.date_from,
        date_to: input.date_to,
        query_indicator: ["TOTAL_SHOWS", "TOTAL_CLICKS", "AVG_SHOW_POSITION", "AVG_CLICK_POSITION"],
      },
    });
    return asText("Yandex Webmaster search query history", data);
  },

  async getIndexingHistory(input: { host_id?: string; date_from: string; date_to: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/indexing/history/");
    const data = await client.request(path, { query: { date_from: input.date_from, date_to: input.date_to } });
    return asText("Yandex Webmaster indexing history", data);
  },

  async getPagesInSearchHistory(input: { host_id?: string; date_from: string; date_to: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/search-urls/in-search/history/");
    const data = await client.request(path, { query: { date_from: input.date_from, date_to: input.date_to } });
    return asText("Yandex Webmaster pages in search history", data);
  },

  async getSearchEventsSamples(input: { host_id?: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/search-urls/events/samples/");
    const data = await client.request(path);
    return asText("Yandex Webmaster search URL event samples", data);
  },

  async getRecrawlQuota(input: { host_id?: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/recrawl/quota/");
    const data = await client.request(path);
    return asText("Yandex Webmaster recrawl quota", data);
  },

  async getRecrawlQueue(input: { host_id?: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/recrawl/queue/");
    const data = await client.request(path);
    return asText("Yandex Webmaster recrawl queue", data);
  },

  async submitRecrawlUrls(input: { host_id?: string; urls: string[]; confirmed: boolean }): Promise<ToolResult> {
    if (!input.confirmed) throw new Error("Set confirmed=true to spend Yandex recrawl quota.");
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/recrawl/queue/");
    const results = [];
    for (const url of input.urls) {
      try {
        const response = await client.request(path, { method: "POST", body: { url } });
        results.push({ url, ok: true, response });
      } catch (error) {
        results.push({ url, ok: false, error: error instanceof Error ? error.message : String(error) });
      }
    }
    return asText("Yandex Webmaster recrawl submission results", { submitted: results.filter((r) => r.ok).length, results });
  },

  async getExternalLinks(input: { host_id?: string; limit?: number; offset?: number }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/links/external/samples/");
    const data = await client.request(path, { query: { limit: input.limit ?? 100, offset: input.offset ?? 0 } });
    return asText("Yandex Webmaster external link samples", data);
  },

  async getBrokenInternalLinks(input: { host_id?: string }): Promise<ToolResult> {
    const hostId = getDefaultHostId(input.host_id);
    const path = await client.hostPath(hostId, "/links/internal/broken/samples/");
    const data = await client.request(path);
    return asText("Yandex Webmaster broken internal link samples", data);
  },
});
