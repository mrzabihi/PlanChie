/**
 * ST03 — service worker push handlers.
 *
 * Loads the real `apps/web/public/sw.js` in a sandbox and drives the `push`,
 * `notificationclick` and `pushsubscriptionchange` handlers directly.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const SW_PATH = resolve(__dirname, "../../../public/sw.js");
const SW_SOURCE = readFileSync(SW_PATH, "utf8");

function makeSandbox() {
  const listeners = new Map<string, (event: unknown) => void>();
  const shown: Array<{ title: string; options: Record<string, unknown> }> = [];
  const opened: string[] = [];
  const focused: string[] = [];
  const fetchCalls: Array<{ url: string; init: RequestInit | undefined }> = [];
  let clientsList: Array<{ url: string; focus?: () => void; navigate?: (u: string) => void }> = [];

  const self = {
    location: { href: "https://planchie.test/sw.js?v=test", origin: "https://planchie.test" },
    addEventListener(type: string, fn: (event: unknown) => void) {
      listeners.set(type, fn);
    },
    skipWaiting: async () => undefined,
    registration: {
      showNotification: async (title: string, options: Record<string, unknown>) => {
        shown.push({ title, options });
      },
      pushManager: {
        subscribe: async () => ({
          toJSON: () => ({
            endpoint: "https://push.example.com/new",
            keys: { p256dh: "new-p256dh", auth: "new-auth" },
          }),
        }),
      },
    },
    clients: {
      claim: async () => undefined,
      matchAll: async () => clientsList,
      openWindow: async (url: string) => {
        opened.push(url);
      },
    },
  };

  const sandbox = {
    self,
    caches: {
      open: async () => ({
        match: async () => undefined,
        put: async () => undefined,
        delete: async () => false,
        keys: async () => [],
        addAll: async () => undefined,
      }),
      keys: async () => [],
      delete: async () => false,
    },
    fetch: async (url: string, init?: RequestInit) => {
      fetchCalls.push({ url, init });
      return new Response(null, { status: 200 });
    },
    URL,
    Response,
    AbortController,
    setTimeout,
    clearTimeout,
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(SW_SOURCE, sandbox);

  async function dispatch(type: string, event: Record<string, unknown>): Promise<void> {
    const waits: Promise<unknown>[] = [];
    listeners.get(type)?.({
      ...event,
      waitUntil(p: Promise<unknown>) {
        waits.push(p);
      },
    });
    await Promise.all(waits);
  }

  return {
    shown,
    opened,
    focused,
    fetchCalls,
    setClients(list: typeof clientsList) {
      clientsList = list;
    },
    dispatch,
  };
}

describe("ST03 — service worker push handlers", () => {
  it("push shows a notification with the payload title/body and a safe href", async () => {
    const sb = makeSandbox();
    await sb.dispatch("push", {
      data: {
        json: () => ({ title: "یادآوری", body: "پلن تو شروع شد", href: "/plans/1" }),
      },
    });
    expect(sb.shown).toHaveLength(1);
    expect(sb.shown[0]?.title).toBe("یادآوری");
    expect(sb.shown[0]?.options.body).toBe("پلن تو شروع شد");
    expect((sb.shown[0]?.options.data as { href: string }).href).toBe("/plans/1");
  });

  it("push rejects an off-origin href and falls back to /notifications", async () => {
    const sb = makeSandbox();
    await sb.dispatch("push", {
      data: {
        json: () => ({ title: "x", body: "y", href: "https://evil.example/phish" }),
      },
    });
    expect((sb.shown[0]?.options.data as { href: string }).href).toBe("/notifications");
  });

  it("push tolerates a non-JSON payload", async () => {
    const sb = makeSandbox();
    await sb.dispatch("push", {
      data: {
        json: () => {
          throw new Error("not json");
        },
        text: () => "متن ساده",
      },
    });
    expect(sb.shown).toHaveLength(1);
    expect(sb.shown[0]?.options.body).toBe("متن ساده");
  });

  it("notificationclick focuses an existing same-origin tab", async () => {
    const sb = makeSandbox();
    sb.setClients([
      {
        url: "https://planchie.test/home",
        focus: () => {
          sb.focused.push("https://planchie.test/home");
        },
      },
    ]);
    await sb.dispatch("notificationclick", {
      notification: { close: () => undefined, data: { href: "/plans/1" } },
    });
    expect(sb.focused).toEqual(["https://planchie.test/home"]);
    expect(sb.opened).toEqual([]);
  });

  it("notificationclick opens a new window when no tab is open", async () => {
    const sb = makeSandbox();
    await sb.dispatch("notificationclick", {
      notification: { close: () => undefined, data: { href: "/plans/1" } },
    });
    expect(sb.opened).toEqual(["/plans/1"]);
  });

  it("pushsubscriptionchange re-subscribes and re-registers the new endpoint", async () => {
    const sb = makeSandbox();
    await sb.dispatch("pushsubscriptionchange", {
      oldSubscription: { options: { applicationServerKey: new Uint8Array([1, 2, 3]) } },
    });
    expect(sb.fetchCalls).toHaveLength(1);
    expect(sb.fetchCalls[0]?.url).toBe("/api/notifications/subscription");
    expect(sb.fetchCalls[0]?.init?.method).toBe("POST");
    const body = JSON.parse(String(sb.fetchCalls[0]?.init?.body));
    expect(body.endpoint).toBe("https://push.example.com/new");
    expect(body.p256dh).toBe("new-p256dh");
    expect(body.auth).toBe("new-auth");
  });
});
