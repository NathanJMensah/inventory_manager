import { AlertTriangle, ArrowRight, BarChart3, Box, Clock, Plus } from "lucide-react";
import type { ExpiryRisk } from "../types";
import { BatchCard, BatchList, cedi, Footer, PageHead } from "./ui";

const EYEBROW = "GREENWAY MART / WORKSPACE";

const atRiskOf = (batches: ExpiryRisk[]) => batches.filter((b) => b.risk_status === "AT_RISK");
const protectedValue = (risks: ExpiryRisk[]) =>
  risks.reduce((s, b) => s + b.quantity_remaining * (b.unit_price ?? 0), 0);

function AttentionBanner({ batches, onReview }: { batches: ExpiryRisk[]; onReview?: () => void }) {
  const risks = atRiskOf(batches);
  if (risks.length === 0) return null;
  return (
    <div className="attention">
      <div className="attention-row">
        <span className="tile tile-amber"><AlertTriangle size={20} /></span>
        <p>
          <strong>A little attention. A lot less waste.</strong>
          <br />
          {risks.length} {risks.length === 1 ? "batch" : "batches"} may expire before selling out. Protect{" "}
          {cedi(protectedValue(risks))} in stock.
        </p>
      </div>
      {onReview && (
        <button className="link center amber" onClick={onReview}>
          Review at-risk stock <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}

interface HomeProps {
  batches: ExpiryRisk[];
  todaySales: number;
  transactions: number;
  onNewSale: () => void;
  onReview: () => void;
  onViewAll: () => void;
}

export function HomeScreen({ batches, todaySales, transactions, onNewSale, onReview, onViewAll }: HomeProps) {
  const risks = atRiskOf(batches);
  const units = batches.reduce((s, b) => s + b.quantity_remaining, 0);
  const healthy = batches.length - risks.length;
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      <PageHead eyebrow="GREENWAY MART · MAIN BRANCH" title={<>Your store.<br />A little more in sync.</>} sub={today} />

      <section className="hero-card">
        <div className="hero-top">
          <span>Today’s sales</span>
          <span className="hero-icon"><BarChart3 size={20} /></span>
        </div>
        <strong className="hero-amount">{cedi(todaySales)}</strong>
        <p>{transactions} completed {transactions === 1 ? "transaction" : "transactions"}</p>
        <button className="hero-btn" onClick={onNewSale}>Start a new sale <ArrowRight size={18} /></button>
      </section>

      <div className="two">
        <div className="card stat">
          <div className="stat-top"><span>Units in stock</span><Box size={16} /></div>
          <strong>{units}</strong>
          <span>{batches.length} active batches</span>
        </div>
        <div className="card stat">
          <div className="stat-top"><span>At-risk batches</span><Clock size={16} /></div>
          <strong>{String(risks.length).padStart(2, "0")}</strong>
          <span>Need your attention</span>
        </div>
      </div>

      <AttentionBanner batches={batches} onReview={onReview} />

      <div className="row-head">
        <h2>Expiry watchlist</h2>
        <button className="link" onClick={onViewAll}>View all <ArrowRight size={16} /></button>
      </div>
      <div className="list">{risks.slice(0, 2).map((b) => <BatchCard key={b.batch_code} b={b} />)}</div>

      <div className="card health">
        <div className="stat-top"><h3>Inventory health</h3><Box size={18} /></div>
        <p>{healthy} of {batches.length} batches are on track to sell before expiry.</p>
        <div className="bar">
          <i style={{ flex: healthy, background: "var(--bar-ok)" }} />
          <i style={{ flex: risks.length, background: "var(--bar-risk)" }} />
        </div>
        <div className="bar-key"><span>Healthy · {healthy}</span><span>At risk · {risks.length}</span></div>
      </div>
      <Footer />
    </>
  );
}

export function StockScreen({ batches }: { batches: ExpiryRisk[] }) {
  return (
    <>
      <PageHead eyebrow={EYEBROW} title="Inventory" sub="Small actions. A healthier store." />
      <div className="row-head">
        <h2>Your inventory</h2>
        <button className="link"><Plus size={18} /> Receive stock</button>
      </div>
      <BatchList batches={batches} />
      <Footer />
    </>
  );
}

export function ExpiryScreen({ batches, defaultSeg }: { batches: ExpiryRisk[]; defaultSeg?: "all" | "risk" | "ok" }) {
  return (
    <>
      <PageHead eyebrow={EYEBROW} title="Expiry insights" sub="Small actions. A healthier store." />
      <AttentionBanner batches={batches} />
      <div className="row-head">
        <h2>Expiry watchlist</h2>
        <span className="sub">14-day velocity</span>
      </div>
      <BatchList batches={batches} defaultSeg={defaultSeg} />
      <Footer />
    </>
  );
}
