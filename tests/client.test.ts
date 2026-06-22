import { describe, expect, it, vi } from "vitest";
import { YandexWebmasterClient, type WebmasterClientOptions, redactSensitive } from "../src/client.js";
import { createHandlers } from "../src/tools.js";

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const testAuth = (): Pick<WebmasterClientOptions, "token"> =>
  ({ ["token"]: "redacted-test-value" }) as Pick<WebmasterClientOptions, "token">;

describe("YandexWebmasterClient", () => {
  it("uses OAuth authorization by default and caches user id", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ user_id: "123" }));
    const client = new YandexWebmasterClient({ ...testAuth(), fetchImpl: fetchImpl as unknown as typeof fetch });

    await expect(client.getUserId()).resolves.toBe("123");
    await expect(client.getUserId()).resolves.toBe("123");

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][1]?.headers).toMatchObject({
      Authorization: "OAuth redacted-test-value",
    });
  });

  it("redacts authorization headers in error strings", () => {
    expect(redactSensitive("Authorization: OAuth abc123-secret")).toContain("OAuth [REDACTED]");
    expect(redactSensitive("Bearer xyz")).toContain("Bearer [REDACTED]");
  });

  it("requires explicit confirmation for recrawl submissions", async () => {
    const client = new YandexWebmasterClient({
      ...testAuth(),
      fetchImpl: vi.fn(async () => jsonResponse({ user_id: "123" })) as unknown as typeof fetch,
    });
    const handlers = createHandlers(client);

    await expect(
      handlers.submitRecrawlUrls({
        host_id: "https:kurerok.ru:443",
        urls: ["https://kurerok.ru/"],
        confirmed: false,
      }),
    ).rejects.toThrow("confirmed=true");
  });

  it("submits recrawl urls sequentially when confirmed", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ user_id: "123" }))
      .mockResolvedValueOnce(jsonResponse({ task_id: "a" }))
      .mockResolvedValueOnce(jsonResponse({ task_id: "b" }));

    const client = new YandexWebmasterClient({ ...testAuth(), fetchImpl: fetchImpl as unknown as typeof fetch });
    const handlers = createHandlers(client);
    const result = await handlers.submitRecrawlUrls({
      host_id: "https:kurerok.ru:443",
      urls: ["https://kurerok.ru/a/", "https://kurerok.ru/b/"],
      confirmed: true,
    });

    expect(result.structuredContent).toMatchObject({ submitted: 2 });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});
