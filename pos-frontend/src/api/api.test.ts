import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchProducts, sendSale } from "./index";
import type { SaleDraft } from "../types";

const sale: SaleDraft = {
  sync_uuid: "7b93f8a1-4c2e-4d91-9a10-3e8f12c4a2d1",
  offline_created_at: "2026-11-24T14:38:00Z",
  items: [{ product_id: 12, quantity: 2, unit_price: 12 }],
};

const reply = (status: number, body: unknown = {}) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("fetchProducts", () => {
  it("turns Django's string prices into numbers", async () => {
    vi.stubGlobal("fetch", reply(200, [{ id: 1, name: "Milk", barcode: "6001", unit_price: "18.50", total_stock: 5 }]));
    expect((await fetchProducts())[0].unit_price).toBe(18.5);
  });

  it("accepts a paginated { results } response", async () => {
    vi.stubGlobal("fetch", reply(200, { results: [{ id: 1, name: "Milk", barcode: "6001", unit_price: "18.50", total_stock: 5 }] }));
    expect(await fetchProducts()).toHaveLength(1);
  });
});

describe("sendSale", () => {
  it("is synced on 200, including a duplicate the server already has (FR-07)", async () => {
    vi.stubGlobal("fetch", reply(200));
    expect(await sendSale(sale)).toBe("synced");
  });

  it("sends the sync_uuid and a 2-decimal price string", async () => {
    const fetchMock = reply(200);
    vi.stubGlobal("fetch", fetchMock);
    await sendSale(sale);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.sync_uuid).toBe(sale.sync_uuid);
    expect(body.items[0].unit_price).toBe("12.00");
  });

  it("keeps the sale queued when the network fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    expect(await sendSale(sale)).toBe("retry");
  });

  it("keeps the sale queued on a server error or an auth problem", async () => {
    vi.stubGlobal("fetch", reply(500));
    expect(await sendSale(sale)).toBe("retry");
    vi.stubGlobal("fetch", reply(401));
    expect(await sendSale(sale)).toBe("retry");
  });

  it("marks a sale rejected on a validation error so it cannot block the queue", async () => {
    vi.stubGlobal("fetch", reply(400));
    expect(await sendSale(sale)).toBe("rejected");
  });
});
