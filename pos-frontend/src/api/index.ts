import type { ExpiryRisk, Product, SaleDraft } from "../types";
import { ApiError, request } from "./client";

export { apiConfigured, subscribeReachability } from "./client";

// Django sends decimals as strings ("12.00") and may paginate lists ({ results: [...] }).
const list = <T>(data: T[] | { results: T[] }): T[] => (Array.isArray(data) ? data : data.results);

interface RawProduct {
  id: number;
  name: string;
  barcode: string;
  unit_price: string | number;
  total_stock: number;
  category?: string;
}

// GET /api/products/  (FR-02: mirrored into cachedProducts by the Dexie layer)
export async function fetchProducts(): Promise<Product[]> {
  const raw = await request<RawProduct[] | { results: RawProduct[] }>("/api/products/");
  return list(raw).map((p) => ({ ...p, unit_price: Number(p.unit_price) }));
}

interface RawRisk extends Omit<ExpiryRisk, "daily_velocity" | "unit_price"> {
  daily_velocity: string | number;
  unit_price?: string | number;
}

// GET /api/expiry-risk/  (FR-11). The design lists healthy batches too, so the
// backend should return every active batch with its risk_status.
export async function fetchExpiryRisks(): Promise<ExpiryRisk[]> {
  const raw = await request<RawRisk[] | { results: RawRisk[] }>("/api/expiry-risk/");
  return list(raw).map((r) => ({
    ...r,
    daily_velocity: Number(r.daily_velocity),
    unit_price: r.unit_price === undefined ? undefined : Number(r.unit_price),
  }));
}

export type SendResult = "synced" | "retry" | "rejected";

// POST /api/sales/sync/  (FR-06, FR-07). The server returns 200 for a sync_uuid it
// already has, so any 2xx means "stored" and the sale can leave the queue.
//   synced   -> remove from the queue
//   retry    -> keep it queued: offline, server error, or an auth/rate-limit problem
//   rejected -> the server refuses this sale (e.g. 400); retrying cannot help
export async function sendSale(sale: SaleDraft): Promise<SendResult> {
  const body = {
    sync_uuid: sale.sync_uuid,
    offline_created_at: sale.offline_created_at,
    items: sale.items.map((i) => ({
      product_id: i.product_id,
      quantity: i.quantity,
      unit_price: i.unit_price.toFixed(2),
    })),
  };
  try {
    await request("/api/sales/sync/", { method: "POST", body: JSON.stringify(body) });
    return "synced";
  } catch (e) {
    const permanent =
      e instanceof ApiError && e.status >= 400 && e.status < 500 && ![401, 403, 408, 429].includes(e.status);
    return permanent ? "rejected" : "retry";
  }
}
