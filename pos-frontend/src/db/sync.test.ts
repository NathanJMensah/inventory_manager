import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../api";
import type { SaleDraft } from "../types";
import { db } from "./database";
import { enqueueOfflineSale, replaySyncQueue } from "./sync";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    apiConfigured: true,
    sendSale: vi.fn(),
    fetchProducts: vi.fn().mockResolvedValue([]),
    fetchExpiryRisks: vi.fn().mockResolvedValue([]),
  };
});

const makeSale = (uuid: string, createdAt: string, productId = 1, qty = 2): SaleDraft => ({
  sync_uuid: uuid,
  offline_created_at: createdAt,
  items: [{ product_id: productId, quantity: qty, unit_price: 15.0 }],
});

describe("Dexie Offline Storage & FIFO Sync Queue", () => {
  beforeEach(async () => {
    await db.cachedProducts.clear();
    await db.cachedBatches.clear();
    await db.syncQueue.clear();
    await db.completedSales.clear();
    await db.syncMeta.clear();
    vi.clearAllMocks();
  });

  it("persists offline sales to syncQueue and deducts local product stock", async () => {
    await db.cachedProducts.put({
      id: 1,
      name: "Peak Milk",
      barcode: "123456",
      unit_price: 15.0,
      total_stock: 10,
    });

    const sale = makeSale("uuid-1", "2026-11-30T10:00:00Z", 1, 3);
    await enqueueOfflineSale(sale);

    const queued = await db.syncQueue.toArray();
    const product = await db.cachedProducts.get(1);

    expect(queued).toHaveLength(1);
    expect(queued[0].sync_uuid).toBe("uuid-1");
    expect(product?.total_stock).toBe(7);
  });

  it("replays queued sales in strict FIFO order (oldest first)", async () => {
    const sentOrder: string[] = [];
    vi.mocked(api.sendSale).mockImplementation(async (sale) => {
      sentOrder.push(sale.sync_uuid);
      return "synced";
    });

    // Insert out of chronological order
    await enqueueOfflineSale(makeSale("uuid-second", "2026-11-30T10:05:00Z"));
    await enqueueOfflineSale(makeSale("uuid-first", "2026-11-30T10:01:00Z"));

    const { stopped } = await replaySyncQueue();

    expect(stopped).toBe(false);
    expect(sentOrder).toEqual(["uuid-first", "uuid-second"]);
    expect(await db.syncQueue.count()).toBe(0);
    expect((await db.syncMeta.get("syncedCount"))?.value).toBe(2);
  });

  it("stops immediately on 'retry' to preserve queue order, but removes 'rejected' sales", async () => {
    vi.mocked(api.sendSale)
      .mockResolvedValueOnce("rejected") // 1st sale permanently rejected -> remove
      .mockResolvedValueOnce("retry")    // 2nd sale hits network/server error -> stop here
      .mockResolvedValueOnce("synced");  // 3rd sale should NOT be sent yet

    await enqueueOfflineSale(makeSale("uuid-1", "2026-11-30T10:01:00Z"));
    await enqueueOfflineSale(makeSale("uuid-2", "2026-11-30T10:02:00Z"));
    await enqueueOfflineSale(makeSale("uuid-3", "2026-11-30T10:03:00Z"));

    const { stopped } = await replaySyncQueue();

    expect(stopped).toBe(true);
    expect(api.sendSale).toHaveBeenCalledTimes(2);

    const remaining = await db.syncQueue.orderBy("offline_created_at").toArray();
    expect(remaining.map((s) => s.sync_uuid)).toEqual(["uuid-2", "uuid-3"]);
  });
});