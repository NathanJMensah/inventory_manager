import { useMemo, useState } from "react";
import { Box, Minus, Plus, X } from "lucide-react";
import type { CartLine, Product, SaleDraft } from "../types";
import { useBarcodeScanner } from "../hooks/useBarcodeScanner";
import { cedi, Footer, PageHead, SearchBox, tone } from "./ui";

interface Props {
  products: Product[];
  online: boolean;
  // John's sync layer plugs in here: write to syncQueue, decrement cachedProducts, send if online.
  onCompleteSale: (sale: SaleDraft) => Promise<void>;
  active?: boolean; // true while the Sell tab is visible (scanner listens only then)
}

export default function SellScreen({ products, online, onCompleteSale, active = true }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All products");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const byBarcode = useMemo(() => new Map(products.map((p) => [p.barcode, p])), [products]); // NFR-01
  const categories = useMemo(() => ["All products", ...new Set(products.map((p) => p.category).filter((c): c is string => !!c))], [products]);
  const shown = products.filter((p) => {
    const q = query.trim().toLowerCase();
    return (category === "All products" || p.category === category) && (!q || p.name.toLowerCase().includes(q) || p.barcode.includes(q));
  });

  const inCart = (id: number) => cart.find((l) => l.product.id === id)?.quantity ?? 0;
  const itemCount = cart.reduce((s, l) => s + l.quantity, 0);
  const total = cart.reduce((s, l) => s + l.product.unit_price * l.quantity, 0);

  function change(p: Product, delta: number) {
    if (delta > 0 && inCart(p.id) >= p.total_stock) {
      setNotice({ kind: "error", text: `Only ${p.total_stock} of ${p.name} available.` });
      return;
    }
    setNotice(null);
    setCart((prev) =>
      prev.some((l) => l.product.id === p.id)
        ? prev.map((l) => (l.product.id === p.id ? { ...l, quantity: l.quantity + delta } : l)).filter((l) => l.quantity > 0)
        : delta > 0 ? [...prev, { product: p, quantity: 1 }] : prev
    );
  }

  // Used by the search box (Enter) and by the scanner hook when no input is focused.
  // A scanner needs an exact barcode; typed text may also match a single product by name.
  function addByCode(raw: string, fromScanner = false) {
    const code = raw.trim();
    if (!code) return;
    const hit = byBarcode.get(code) ?? (!fromScanner && shown.length === 1 ? shown[0] : undefined);
    if (hit) { change(hit, 1); setQuery(""); } else setNotice({ kind: "error", text: `No product matches "${code}".` });
  }
  const scan = () => addByCode(query);
  useBarcodeScanner((code) => addByCode(code, true), active);

  async function charge() {
    if (!cart.length || saving) return;
    setSaving(true);
    const sale: SaleDraft = {
      sync_uuid: crypto.randomUUID(), // FR-05: assigned at checkout, before queuing
      offline_created_at: new Date().toISOString(),
      items: cart.map((l) => ({ product_id: l.product.id, quantity: l.quantity, unit_price: l.product.unit_price })),
    };
    try {
      await onCompleteSale(sale);
      setNotice({ kind: "ok", text: online ? `Sale of ${cedi(total)} recorded.` : `Sale of ${cedi(total)} saved on this device. It will upload when the internet returns.` });
      setCart([]);
      setOpen(false);
    } catch {
      setNotice({ kind: "error", text: "Could not save the sale. Try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHead eyebrow="GREENWAY MART / WORKSPACE" title="Point of sale" sub="A smooth checkout, one customer at a time." />
      <SearchBox value={query} onChange={setQuery} onEnter={scan} />
      <p className={`notice ${notice ? `notice-${notice.kind}` : ""}`} role="status" aria-live="polite">{notice?.text}</p>

      <div className="chips" role="group" aria-label="Categories">
        {categories.map((c) => (
          <button key={c} className={category === c ? "chip-on" : ""} onClick={() => setCategory(c)}>{c}</button>
        ))}
      </div>

      <div className="two grid">
        {shown.map((p) => {
          const left = p.total_stock - inCart(p.id);
          const [bg, fg] = tone(p.id);
          return (
            <article key={p.id} className="card product">
              <div className="art" style={{ background: bg, color: fg }}><Box size={30} /></div>
              <strong>{p.name}</strong>
              <span className="sub">{left} available</span>
              <div className="price-row">
                <strong>{cedi(p.unit_price)}</strong>
                <button className="add" onClick={() => change(p, 1)} disabled={left <= 0} aria-label={`Add ${p.name}`}><Plus size={16} /></button>
              </div>
            </article>
          );
        })}
      </div>
      {shown.length === 0 && <p className="empty">No products match.</p>}
      <Footer />

      {itemCount > 0 && (
        <button className="cartbar" onClick={() => setOpen(true)}>
          <span>View sale · {itemCount} {itemCount === 1 ? "item" : "items"}</span>
          <strong>{cedi(total)}</strong>
        </button>
      )}

      {open && (
        <div className="overlay" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-label="Current sale" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>Current sale</h2>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><X size={20} /></button>
            </div>
            <ul className="sheet-lines">
              {cart.map((l) => (
                <li key={l.product.id}>
                  <div><strong>{l.product.name}</strong><span className="sub">{cedi(l.product.unit_price)} each</span></div>
                  <div className="stepper">
                    <button onClick={() => change(l.product, -1)} aria-label={`One less ${l.product.name}`}><Minus size={14} /></button>
                    <span>{l.quantity}</span>
                    <button onClick={() => change(l.product, 1)} aria-label={`One more ${l.product.name}`}><Plus size={14} /></button>
                  </div>
                  <strong>{cedi(l.product.unit_price * l.quantity)}</strong>
                </li>
              ))}
            </ul>
            <div className="sheet-total"><span>Total</span><strong>{cedi(total)}</strong></div>
            <button className="hero-btn solid" onClick={charge} disabled={saving}>{saving ? "Saving..." : `Charge ${cedi(total)}`}</button>
          </div>
        </div>
      )}
    </>
  );
}
