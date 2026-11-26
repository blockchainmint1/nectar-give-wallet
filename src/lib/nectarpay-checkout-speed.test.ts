import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  notify: vi.fn(() => new Promise<void>(() => {})),
  sticker: vi.fn(async () => ({ invoiceId: "00d909bd-d415-4abd-9943-d5e611bb3a99", address: "TZmuPvVQuQcAWsijcoPsVw7JtoGQQ7pEaS", tsdAmount: 1.8 })),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    handler: (handler: (args: unknown) => unknown) => handler,
    inputValidator: () => ({ handler: (handler: (args: unknown) => unknown) => handler }),
  }),
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => ({ headers: new Headers() }) }));
vi.mock("./rate-limit.server", () => ({ clientIp: () => "test-only", checkRateLimit: () => ({ allowed: true }) }));
vi.mock("./background.server", () => ({
  afterResponse: (task: () => Promise<unknown>) => { void task(); },
  afterResponseWithin: async (task: () => Promise<unknown>) => { await task(); },
}));
vi.mock("./nectarpay-progress.server", () => ({ notifyPayingProgress: mocks.notify }));
vi.mock("./nectarpay-sticker.server", () => ({ callSticker: mocks.sticker }));
import { getNectarInvoice, startNectarSticker } from "./nectarpay.functions";

async function withoutWaiting<T>(response: Promise<T>): Promise<T | "notice blocked checkout"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([response, new Promise<"notice blocked checkout">((resolve) => { timer = setTimeout(() => resolve("notice blocked checkout"), 100); })]);
  } finally { if (timer) clearTimeout(timer); }
}

afterEach(() => vi.unstubAllGlobals());
describe("scan-time progress must not delay checkout", () => {
  it("returns the invoice while its optional paying notice is still unresolved", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "00d909bd-d415-4abd-9943-d5e611bb3a99", status: "pending", chain: "txc", token_symbol: "TSD", crypto_amount: 1.8, address: "TZmuPvVQuQcAWsijcoPsVw7JtoGQQ7pEaS" }))));
    const result = await withoutWaiting(getNectarInvoice({ data: { id: "00d909bd-d415-4abd-9943-d5e611bb3a99", nonce: null } }));
    expect(result).not.toBe("notice blocked checkout");
    if (typeof result === "string") throw new Error(result);
    expect(result.invoice?.tsdAmount).toBe(1.8);
    await vi.waitFor(() => expect(mocks.notify).toHaveBeenCalled());
  });
  it("returns the sticker bill without waiting for its optional paying notice", async () => {
    const result = await withoutWaiting(startNectarSticker({ data: { code: "ABC123", amount: 1.8 } }));
    expect(result).not.toBe("notice blocked checkout");
    if (typeof result === "string" || result.error !== undefined) throw new Error("Bill did not return");
    expect(result.invoiceId).toBe("00d909bd-d415-4abd-9943-d5e611bb3a99");
  });
});
