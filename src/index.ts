#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createHandlers, schemas } from "./tools.js";
import { redactSensitive } from "./client.js";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "kurerok-yandex-webmaster-mcp",
    version: "0.1.0",
  });

  const handlers = createHandlers();

  server.tool("yandex_get_user", "Get the authenticated Yandex Webmaster user id.", schemas.empty, () => handlers.getUser());
  server.tool("yandex_list_hosts", "List sites available in Yandex Webmaster.", schemas.empty, () => handlers.listHosts());
  server.tool("yandex_get_host_summary", "Get site summary metrics from Yandex Webmaster.", schemas.host, (input) => handlers.getHostSummary(input));
  server.tool("yandex_get_diagnostics", "Get Yandex Webmaster diagnostics for the site.", schemas.host, (input) => handlers.getDiagnostics(input));
  server.tool("yandex_get_sitemaps", "List sitemap files known to Yandex Webmaster.", schemas.host, (input) => handlers.getSitemaps(input));
  server.tool("yandex_add_sitemap", "Add a sitemap file to Yandex Webmaster. Requires confirmed=true.", schemas.sitemapAdd, (input) => handlers.addSitemap(input));
  server.tool("yandex_get_search_queries", "Get Yandex search query metrics for a date range.", schemas.dateRange, (input) => handlers.getSearchQueries(input));
  server.tool("yandex_get_indexing_history", "Get crawl/indexing history for a date range.", schemas.dateRange, (input) => handlers.getIndexingHistory(input));
  server.tool("yandex_get_pages_in_search_history", "Get pages-in-search count history for a date range.", schemas.dateRange, (input) => handlers.getPagesInSearchHistory(input));
  server.tool("yandex_get_search_events_samples", "Get sample pages added to or removed from Yandex search.", schemas.host, (input) => handlers.getSearchEventsSamples(input));
  server.tool("yandex_get_recrawl_quota", "Check remaining Yandex recrawl quota.", schemas.host, (input) => handlers.getRecrawlQuota(input));
  server.tool("yandex_get_recrawl_queue", "Get Yandex recrawl queue/tasks.", schemas.host, (input) => handlers.getRecrawlQueue(input));
  server.tool("yandex_submit_recrawl_urls", "Submit up to 150 URLs to Yandex recrawl queue. Requires confirmed=true.", schemas.recrawlSubmit, (input) => handlers.submitRecrawlUrls(input));
  server.tool("yandex_get_external_links", "Get external link samples known to Yandex Webmaster.", schemas.externalLinks, (input) => handlers.getExternalLinks(input));
  server.tool("yandex_get_broken_internal_links", "Get broken internal link samples.", schemas.host, (input) => handlers.getBrokenInternalLinks(input));

  return server;
}

async function main(): Promise<void> {
  try {
    const server = createServer();
    await server.connect(new StdioServerTransport());
    console.error("[kurerok-yandex-webmaster-mcp] started");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[kurerok-yandex-webmaster-mcp] startup failed: ${redactSensitive(message)}`);
    process.exit(1);
  }
}

void main();
