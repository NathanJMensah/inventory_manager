import Dexie, { type EntityTable } from "dexie";
import type { ExpiryRisk, Product, SaleDraft } from "../types";

export interface SyncMeta {
  key: string;
  value: number;
}

class StockPulseDB extends Dexie {
  cachedProducts!: EntityTable<Product, "id">;
  cachedBatches!: EntityTable<ExpiryRisk, "batch_code">;
  syncQueue!: EntityTable<SaleDraft, "sync_uuid">;
  completedSales!: EntityTable<SaleDraft, "sync_uuid">;
  syncMeta!: EntityTable<SyncMeta, "key">;

  constructor() {
    super("StockPulsePOS_DB");
    this.version(1).stores({
      cachedProducts: "id, barcode, name",
      cachedBatches: "batch_code, risk_status, days_until_expiry",
      syncQueue: "sync_uuid, offline_created_at",
      completedSales: "sync_uuid, offline_created_at",
      syncMeta: "key",
    });
  }
}

export const db = new StockPulseDB();