// Shapes follow the SRS API contract (section 5).
// Django returns unit_price as a string ("12.00"): convert with Number() in the API client.

export interface Product {
  id: number;
  name: string;
  barcode: string;
  unit_price: number;
  total_stock: number;
  category?: string; // display only: ask backend to expose it
}

export interface CartLine {
  product: Product;
  quantity: number;
}

export interface SaleItem {
  product_id: number;
  quantity: number;
  unit_price: number;
}

// Payload for POST /api/sales/sync/ (FR-05: sync_uuid is assigned at checkout)
export interface SaleDraft {
  sync_uuid: string;
  offline_created_at: string; // ISO timestamp
  items: SaleItem[];
}

// One batch from GET /api/expiry-risk/. The design lists healthy batches too,
// so the UI expects every active batch, not only the at-risk ones.
export interface ExpiryRisk {
  batch_code: string;
  product_name: string;
  quantity_remaining: number;
  daily_velocity: number;
  projected_days_to_sell: number | null; // null when the product had no sales in 14 days
  days_until_expiry: number;
  risk_status: "AT_RISK" | "SAFE";
  product_id?: number; // used for the card colour
  category?: string; // display only
  unit_price?: number; // needed for "Protect GH₵ …" on the home banner
}
