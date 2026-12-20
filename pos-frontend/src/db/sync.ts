import { apiConfigured, fetchExpiryRisks, fetchProducts, sendSale } from "../api";
import { mockBatches, mockProducts } from "../data/mock";
import type { SaleDraft } from "../types";
import { db } from "./database";

const SYNCED_COUNT_KEY = "syncedCount";

/** Seeds mock data on first boot when VITE_API_URL is not configured (demo mode). */
export async function initializeLocalStore(): Promise<void> {
  if (apiConfigured) return;

  const productCount = await db.cachedProducts.count();
  if (productCount === 0) {
    await db.cachedProducts.bulkPut(mockProducts);
  }

  const batchCount = await db.cachedBatches.count();
  if (batchCount === 0) {
    await db.cachedBatches.bulkPut(mockBatches);
  }
}

/** Pulls fresh catalog & expiry batches from Django and mirrors them into Dexie (FR-02). */
export async function refreshCatalogFromServer(): Promise<void> {
  if (!apiConfigured) return;

  const [products, batches] = await Promise.all([
    fetchProducts(),
    fetchExpiryRisks(),
  ]);

  await db.transaction("rw", db.cachedProducts, db.cachedBatches, async () => {
    await db.cachedProducts.clear();
    await db.cachedProducts.bulkPut(products);

    await db.cachedBatches.clear();
    await db.cachedBatches.bulkPut(batches);
  });
}

/** Persists a completed sale to both completedSales and syncQueue, and decrements local stock (FR-04, NFR-02). */
export async function enqueueOfflineSale(sale: SaleDraft): Promise<void> {
  await db.transaction(
    "rw",
    db.completedSales,
    db.syncQueue,
    db.cachedProducts,
    async () => {
      await db.completedSales.put(sale);
      await db.syncQueue.put(sale);

      for (const item of sale.items) {
        const product = await db.cachedProducts.get(item.product_id);
        if (product) {
          await db.cachedProducts.update(item.product_id, {
            total_stock: Math.max(0, product.total_stock - item.quantity),
          });
        }
      }
    }
  );
}

/** Increments persistent synced sale counter. */
async function incrementSyncedCount(by = 1): Promise<void> {
  const current = await db.syncMeta.get(SYNCED_COUNT_KEY);
  await db.syncMeta.put({
    key: SYNCED_COUNT_KEY,
    value: (current?.value ?? 0) + by,
  });
}

// Single-flight guard: only one replay may run at a time. Without it, every change to the
// queue (each deleted sale) could start another replay that re-sends sales still in flight.
let inFlight: Promise<{ stopped: boolean }> | null = null;

/**
 * Replays queued offline sales strictly in FIFO order (oldest offline_created_at first).
 * - "synced"   -> remove from syncQueue & increment syncedCount
 * - "rejected" -> remove from syncQueue (permanent 4xx error so it won't block the queue)
 * - "retry"    -> stop immediately to preserve strict ordering
 *
 * If a replay is already running, callers share that run instead of starting another.
 */
export function replaySyncQueue(): Promise<{ stopped: boolean }> {
  if (!inFlight) {
    inFlight = runReplay().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

async function runReplay(): Promise<{ stopped: boolean }> {
  // Demo mode simulation when backend URL is not configured
  if (!apiConfigured) {
    const waiting = await db.syncQueue.count();
    if (waiting === 0) return { stopped: false };
    await db.syncQueue.clear();
    await incrementSyncedCount(waiting);
    return { stopped: false };
  }

  let stopped = false;
  let sentAny = false;

  // Loop so sales queued while this run is in progress are picked up in the same run.
  while (!stopped) {
    const pending = await db.syncQueue.orderBy("offline_created_at").toArray();
    if (pending.length === 0) break;

    for (const sale of pending) {
      const result = await sendSale(sale);
      if (result === "retry") {
        stopped = true;
        break;
      }
      if (result === "rejected") {
        console.error("Server rejected sale", sale.sync_uuid);
      }
      await db.syncQueue.delete(sale.sync_uuid);
      sentAny = true;
      if (result === "synced") {
        await incrementSyncedCount(1);
      }
    }
  }

  // Refresh server truth for stock levels after syncing
  if (sentAny) await refreshCatalogFromServer().catch(() => {});
  return { stopped };
}
