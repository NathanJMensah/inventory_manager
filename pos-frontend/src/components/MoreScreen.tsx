import { ArrowRight, BarChart3, HelpCircle, RefreshCw, SlidersHorizontal } from "lucide-react";
import type { SaleDraft } from "../types";
import { cedi, Footer, PageHead } from "./ui";

const EYEBROW = "GREENWAY MART / WORKSPACE";

export function MoreScreen({ pending, onOpenSync }: { pending: number; onOpenSync: () => void }) {
  const rows = [
    { icon: <BarChart3 size={20} />, title: "Sales & reports", sub: "Review and export transactions" },
    { icon: <RefreshCw size={20} />, title: "Sync center", sub: `${pending} locally saved ${pending === 1 ? "sale" : "sales"}`, onClick: onOpenSync },
    { icon: <SlidersHorizontal size={20} />, title: "Settings", sub: "Your workspace at a glance" },
    { icon: <HelpCircle size={20} />, title: "Help & support", sub: "A little guidance, whenever you need it" },
  ];
  return (
    <>
      <PageHead eyebrow={EYEBROW} title="More" sub="Small actions. A healthier store." />
      <div className="card profile">
        <span className="avatar">NA</span>
        <div><strong>Nathan Asante</strong><span className="sub">Store manager · Greenway Mart</span></div>
      </div>
      <div className="card menu">
        {rows.map((r) => (
          <button key={r.title} className="menu-row" onClick={r.onClick}>
            <span className="tile tile-mint">{r.icon}</span>
            <span className="menu-text"><strong>{r.title}</strong><span className="sub">{r.sub}</span></span>
            <ArrowRight size={18} />
          </button>
        ))}
      </div>
      <Footer />
    </>
  );
}

interface SyncProps {
  online: boolean;
  simulatingOffline: boolean;
  onToggleSimulate: () => void;
  queue: SaleDraft[];
  syncedCount: number;
  onBack: () => void;
}

const saleTotal = (s: SaleDraft) => s.items.reduce((n, i) => n + i.unit_price * i.quantity, 0);

// NOT in the design screenshots: built in the same style so the offline demo can be shown.
export function SyncScreen({ online, simulatingOffline, onToggleSimulate, queue, syncedCount, onBack }: SyncProps) {
  return (
    <>
      <PageHead eyebrow={EYEBROW} title="Sync center" sub="Sales saved on this device wait here until the internet returns." />
      <button className="link back" onClick={onBack}>Back to More</button>
      <div className="two">
        <div className="card stat">
          <div className="stat-top"><span>Connection</span></div>
          <strong>{online ? "Online" : "Offline"}</strong>
          <span>{online ? "Connected" : "Saving on this device"}</span>
        </div>
        <div className="card stat">
          <div className="stat-top"><span>Waiting</span></div>
          <strong>{queue.length}</strong>
          <span>{cedi(queue.reduce((n, s) => n + saleTotal(s), 0))} queued</span>
        </div>
      </div>
      <div className="card stat synced"><span>Uploaded this session</span><strong>{syncedCount}</strong></div>
      <div className="list">
        {queue.map((s) => (
          <div key={s.sync_uuid} className="card queued">
            <div><strong>{cedi(saleTotal(s))}</strong><span className="sub">{new Date(s.offline_created_at).toLocaleTimeString()}</span></div>
            <code>{s.sync_uuid.slice(0, 8)}</code>
          </div>
        ))}
      </div>
      <button className="hero-btn outline" onClick={onToggleSimulate}>
        {simulatingOffline ? "Go back online" : "Simulate going offline"}
      </button>
      <Footer />
    </>
  );
}
