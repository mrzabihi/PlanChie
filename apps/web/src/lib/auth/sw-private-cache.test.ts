/**
 * SE04 — service worker never caches private app navigations.
 *
 * Loads the real `apps/web/public/sw.js` in a sandbox with a fake Cache API
 * and fetch, then drives the fetch/message handlers directly.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const SW_PATH = resolve(__dirname, "../../../public/sw.js");
const SW_SOURCE = readFileSync(SW_PATH, "utf8");

type FakeRequest = { url: string; method: string; mode: string };

function makeSandbox(opts: { online?: boolean } = {}) {
  const store = new Map<string, Map<string, { res: Response; mode: string }>>();
  const listeners = new Map<string, (event: unknown) => void>();
  let online = opts.online ?? true;

  const caches = {
    async open(name: string) {
      if (!store.has(name)) store.set(name, new Map());
      const bucket = store.get(name)!;
      return {
        async match(req: FakeRequest | string) {
          const key = typeof req === "string" ? req : req.url;
          return bucket.get(key)?.res.clone();
        },
        async put(req: FakeRequest | string, res: Response) {
          const key = typeof req === "string" ? req : req.url;
          const mode = typeof req === "string" ? "navigate" : req.mode;
          bucket.set(key, { res, mode });
        },
        async delete(req: FakeRequest | string) {
          const key = typeof req === "string" ? req : req.url;
          return bucket.delete(key);
        },
        async keys() {
          return [...bucket.entries()].map(([url, v]) => ({ url, mode: v.mode }));
        },
        async addAll(urls: string[]) {
          for (const u of urls) bucket.set(u, { res: new Response("precached", { status: 200 }), mode: "navigate" });
        },
      };
    },
    async keys() {
      return [...store.keys()];
    },
    async delete(name: string) {
      return store.delete(name);
    },
  };

  const fetchMock = async (req: FakeRequest | string) => {
    if (!online) throw new Error("offline");
    const url = typeof req === "string" ? req : req.url;
    return new Response(`network:${url}`, { status: 200 });
  };

  const self = {
    location: { href: "https://planchie.test/sw.js?v=test", origin: "https://planchie.test" },
    addEventListener(type: string, fn: (event: unknown) => void) {
      listeners.set(type, fn);
    },
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
  };

  const sandbox = {
    self,
    caches,
    fetch: fetchMock,
    URL,
    Response,
    AbortController,
    setTimeout,
    clearTimeout,
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(SW_SOURCE, sandbox);

  function dispatchFetch(request: FakeRequest): Promise<Response> | undefined {
    let responded: Promise<Response> | undefined;
    const event = {
      request,
      respondWith(p: Promise<Response>) {
        responded = p;
      },
    };
    listeners.get("fetch")?.(event);
    return responded;
  }

  async function dispatchMessage(data: unknown): Promise<void> {
    const waits: Promise<unknown>[] = [];
    listeners.get("message")?.({
      data,
      waitUntil(p: Promise<unknown>) {
        waits.push(p);
      },
    });
    await Promise.all(waits);
  }

  return {
    store,
    caches,
    dispatchFetch,
    dispatchMessage,
    setOnline(v: boolean) {
      online = v;
    },
  };
}

function nav(url: string): FakeRequest {
  return { url, method: "GET", mode: "navigate" };
}

describe("SE04 — service worker private navigation isolation", () => {
  it("does not cache a private navigation (passport) and never replays it", async () => {
    const sb = makeSandbox();
    const res = await sb.dispatchFetch(nav("https://planchie.test/passport"));
    expect(await res!.text()).toBe("network:https://planchie.test/passport");

    // Nothing was written to any cache for the private navigation.
    for (const bucket of sb.store.values()) {
      expect(bucket.has("https://planchie.test/passport")).toBe(false);
    }

    // Offline: the private route must NOT replay cached HTML — it falls back
    // to the offline page (or 503), never the previous account's page.
    sb.setOnline(false);
    const offline = await sb.dispatchFetch(nav("https://planchie.test/passport"));
    const body = await offline!.text();
    expect(body).not.toContain("network:https://planchie.test/passport");
  });

  it("still caches public navigations (landing) network-first", async () => {
    const sb = makeSandbox();
    await sb.dispatchFetch(nav("https://planchie.test/"));
    const cached = [...sb.store.values()].some((b) => b.has("https://planchie.test/"));
    expect(cached).toBe(true);
  });

  it("CLEAR_PRIVATE_CACHES drops cached navigations on logout but keeps static assets", async () => {
    const sb = makeSandbox();
    // Seed a cache with a private navigation and a static asset (simulating an
    // older worker that cached navigations).
    const cache = await sb.caches.open("planchie-test");
    await cache.put(nav("https://planchie.test/passport"), new Response("A's passport"));
    await cache.put(nav("https://planchie.test/"), new Response("public landing"));
    await cache.put(
      { url: "https://planchie.test/_next/static/chunk.js", method: "GET", mode: "cors" },
      new Response("chunk"),
    );

    await sb.dispatchMessage({ type: "CLEAR_PRIVATE_CACHES" });

    const bucket = sb.store.get("planchie-test")!;
    expect(bucket.has("https://planchie.test/passport")).toBe(false);
    expect(bucket.has("https://planchie.test/")).toBe(false);
    expect(bucket.has("https://planchie.test/_next/static/chunk.js")).toBe(true);
  });
});
