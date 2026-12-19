import { useState, type ReactNode } from "react";
import { ArrowRight, Box, Search } from "lucide-react";
import type { ExpiryRisk } from "../types";

export const cedi = (n: number) =>
  `GH₵ ${n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// [tile background, icon colour] per product, as in the design
const TONES: [string, string][] = [
  ["#fdecc0", "#a85a00"],
  ["#f3e4ff", "#7a22c6"],
  ["#ffe8d0", "#b53f0c"],
  ["#fef7c3", "#9a6a00"],
  ["#d3f8e6", "#0b6b4a"],
  ["#ffe0e4", "#bd1a45"],
];
export const tone = (id = 1) => TONES[(id - 1) % TONES.length];

export function PageHead({ eyebrow, title, sub }: { eyebrow: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <header className="head">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {sub && <p className="sub">{sub}</p>}
    </header>
  );
}

export function SearchBox({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter?: () => void }) {
  return (
    <label className="search">
      <Search size={20} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        placeholder="Search products or batch IDs"
        aria-label="Search products or batch IDs"
        autoComplete="off"
      />
    </label>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <p><i /> Made for the way your store moves.</p>
      <p>Device-local preview · StockPulse POS</p>
    </footer>
  );
}

export function BatchCard({ b }: { b: ExpiryRisk }) {
  const risk = b.risk_status === "AT_RISK";
  const [bg, fg] = tone(b.product_id);
  return (
    <article className="card batch">
      <div className="batch-top">
        <span className="tile" style={{ background: bg, color: fg }}><Box size={20} /></span>
        <div className="batch-name">
          <strong>{b.product_name}</strong>
          <span>{b.batch_code}{b.category ? ` · ${b.category}` : ""}</span>
        </div>
        <span className={`pill ${risk ? "pill-risk" : "pill-ok"}`}>{risk ? "At risk" : "Healthy"}</span>
      </div>
      <dl className="metrics">
        <div><dt>Stock left</dt><dd>{b.quantity_remaining} units</dd></div>
        <div><dt>Sell-through</dt><dd>{b.projected_days_to_sell === null ? "No sales" : `${b.projected_days_to_sell} days`}</dd></div>
<div><dt>Expires in</dt><dd className={risk ? "warn" : ""}>{b.days_until_expiry < 0 ? "Expired" : `${b.days_until_expiry} days`}</dd></div>
      </dl>
      <button className="link center">View batch insight <ArrowRight size={16} /></button>
    </article>
  );
}

type Seg = "all" | "risk" | "ok";

// Search + All/At risk/Healthy filter + list of batch cards (Stock and Expiry screens)
export function BatchList({ batches, defaultSeg = "all" }: { batches: ExpiryRisk[]; defaultSeg?: Seg }) {
  const [q, setQ] = useState("");
  const [seg, setSeg] = useState<Seg>(defaultSeg);
  const needle = q.trim().toLowerCase();
  const shown = batches.filter(
    (b) =>
      (seg === "all" || (seg === "risk") === (b.risk_status === "AT_RISK")) &&
      (!needle || b.product_name.toLowerCase().includes(needle) || b.batch_code.toLowerCase().includes(needle))
  );
  const tabs: [Seg, string][] = [["all", "All products"], ["risk", "At risk"], ["ok", "Healthy"]];

  return (
    <>
      <SearchBox value={q} onChange={setQ} />
      <div className="seg" role="group" aria-label="Filter batches">
        {tabs.map(([id, label]) => (
          <button key={id} className={seg === id ? "seg-on" : ""} aria-pressed={seg === id} onClick={() => setSeg(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="list">
        {shown.length === 0 ? <p className="empty">No batches match.</p> : shown.map((b) => <BatchCard key={b.batch_code} b={b} />)}
      </div>
    </>
  );
}
