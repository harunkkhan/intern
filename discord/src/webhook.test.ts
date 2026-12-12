import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { RateLimitedError, createPoster } from "./webhook.ts";

const URL_ =
  "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-abcdefghij";
const realFetch = globalThis.fetch;

function capture(): { allowed: unknown[] } {
  const seen = { allowed: [] as unknown[] };
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    seen.allowed.push(JSON.parse(String(init?.body)).allowed_mentions);
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  return seen;
}

describe("allowed_mentions", () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("stays locked down by default", async () => {
    const seen = capture();
    await createPoster().post(URL_, "hi @everyone");
    assert.deepEqual(seen.allowed, [{ parse: [], roles: [] }]);
  });

  it("permits everyone only when asked", async () => {
    const seen = capture();
    await createPoster().post(URL_, "@everyone hi", {
      mentionRoleIds: ["123456789012345678"],
      mentionEveryone: true,
    });
    assert.deepEqual(seen.allowed, [
      { parse: ["everyone"], roles: ["123456789012345678"] },
    ]);
  });
});

function rateLimited(retryAfter: number): Response {
  return new Response(JSON.stringify({ retry_after: retryAfter }), {
    status: 429,
    headers: { "Content-Type": "application/json" },
  });
}

function respondWith(responses: (() => Response)[]): { calls: number } {
  const seen = { calls: 0 };
  globalThis.fetch = (async () => responses[seen.calls++]!()) as typeof fetch;
  return seen;
}

function recordSleeps(): { waits: number[]; sleep: (ms: number) => Promise<void> } {
  const waits: number[] = [];
  return { waits, sleep: async (ms) => void waits.push(ms) };
}

describe("rate limits", () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("waits out retry_after and resends the same message", async () => {
    const seen = respondWith([
      () => rateLimited(1.5),
      () => new Response(null, { status: 204 }),
    ]);
    const { waits, sleep } = recordSleeps();
    await createPoster(sleep).post(URL_, "hi");
    assert.equal(seen.calls, 2);
    assert.equal(waits[0], 1750);
  });

  it("reads the Retry-After header when the body has none", async () => {
    respondWith([
      () => new Response("", { status: 429, headers: { "Retry-After": "2" } }),
      () => new Response(null, { status: 204 }),
    ]);
    const { waits, sleep } = recordSleeps();
    await createPoster(sleep).post(URL_, "hi");
    assert.equal(waits[0], 2250);
  });

  it("gives up after 3 retries with a RateLimitedError", async () => {
    const seen = respondWith(Array(10).fill(() => rateLimited(0.5)));
    const { sleep } = recordSleeps();
    await assert.rejects(createPoster(sleep).post(URL_, "hi"), RateLimitedError);
    assert.equal(seen.calls, 4);
  });

  it("does not count 429s against other retries", async () => {
    const seen = respondWith([
      () => rateLimited(0.1),
      () => new Response(null, { status: 502 }),
      () => rateLimited(0.1),
      () => new Response(null, { status: 502 }),
      () => rateLimited(0.1),
      () => new Response(null, { status: 502 }),
      () => new Response(null, { status: 204 }),
    ]);
    const { sleep } = recordSleeps();
    await createPoster(sleep).post(URL_, "hi");
    assert.equal(seen.calls, 7);
  });

  it("gives up at once when retry_after is too long to wait", async () => {
    const seen = respondWith([() => rateLimited(30)]);
    const { waits, sleep } = recordSleeps();
    await assert.rejects(createPoster(sleep).post(URL_, "hi"), RateLimitedError);
    assert.equal(seen.calls, 1);
    assert.deepEqual(waits, []);
  });

  it("stops waiting once the run's budget is spent", async () => {
    const seen = respondWith(Array(20).fill(() => rateLimited(14)));
    const { sleep } = recordSleeps();
    const poster = createPoster(sleep);
    await assert.rejects(poster.post(URL_, "a"), RateLimitedError);
    assert.equal(seen.calls, 4);
    await assert.rejects(poster.post(URL_, "b"), RateLimitedError);
    assert.equal(seen.calls, 6);
    await assert.rejects(poster.post(URL_, "c"), RateLimitedError);
    assert.equal(seen.calls, 7);
  });
});
