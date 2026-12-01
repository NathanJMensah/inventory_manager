import type { ExpiryRisk, Product } from "../types";

// Values copied from the design. Temporary: replaced by cachedProducts (Dexie)
// and GET /api/expiry-risk/ once the backend and sync layer exist.
export const mockProducts: Product[] = [
  { id: 1, name: "Ideal Evaporated Milk", barcode: "600100000001", unit_price: 18.5, total_stock: 340, category: "Dairy & eggs" },
  { id: 2, name: "Greek Style Yoghurt", barcode: "600100000002", unit_price: 28, total_stock: 84, category: "Dairy & eggs" },
  { id: 3, name: "Whole Wheat Bread", barcode: "600100000003", unit_price: 22, total_stock: 48, category: "Bakery" },
  { id: 4, name: "Fresh Orange Juice", barcode: "600100000004", unit_price: 32, total_stock: 120, category: "Beverages" },
  { id: 5, name: "Jasmine Rice · 5kg", barcode: "600100000005", unit_price: 145, total_stock: 65, category: "Pantry" },
  { id: 6, name: "Farm Fresh Eggs · 12", barcode: "600100000006", unit_price: 42, total_stock: 56, category: "Dairy & eggs" },
];

const batch = (
  n: number, id: number, name: string, category: string, qty: number,
  velocity: number, sell: number, expiry: number, price: number
): ExpiryRisk => ({
  batch_code: `BT-240${n}`, product_id: id, product_name: name, category,
  quantity_remaining: qty, daily_velocity: velocity,
  projected_days_to_sell: sell, days_until_expiry: expiry,
  risk_status: sell > expiry ? "AT_RISK" : "SAFE", unit_price: price,
});

export const mockBatches: ExpiryRisk[] = [
  batch(1, 1, "Ideal Evaporated Milk", "Dairy & eggs", 340, 5, 68, 24, 18.5),
  batch(2, 2, "Greek Style Yoghurt", "Dairy & eggs", 84, 7, 12, 6, 28),
  batch(3, 3, "Whole Wheat Bread", "Bakery", 48, 8, 6, 3, 22),
  batch(4, 4, "Fresh Orange Juice", "Beverages", 120, 10, 12, 9, 32),
  batch(5, 5, "Jasmine Rice · 5kg", "Pantry", 65, 3.8, 17, 180, 145),
  batch(6, 6, "Farm Fresh Eggs · 12", "Dairy & eggs", 56, 5.6, 10, 21, 42),
];
