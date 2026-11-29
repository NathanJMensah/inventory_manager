import { useEffect, useRef, useState } from "react";
import { Activity, Bell, Box, Clock, LayoutGrid, Menu, ShoppingCart } from "lucide-react";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import { ExpiryScreen, HomeScreen, StockScreen } from "./components/Screens";
import SellScreen from "./components/SellScreen";
import { MoreScreen, SyncScreen } from "./components/MoreScreen";
import { useOnlineStatus } from "./hooks/useOnlineStatus";
import { useReachability } from "./hooks/useReachability";
import { apiConfigured, fetchExpiryRisks, fetchProducts, sendSale } from "./api";
import { mockBatches, mockProducts } from "./data/mock";
import type { ExpiryRisk, Product, SaleDraft } from "./types";
import "./app.css";

type Tab = "home" | "stock" | "sell" | "expiry" | "more";

const NAV: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "home", label: "Home", icon: <LayoutGrid size={22} /> },
  { id: "stock", label: "Stock", icon: <Box size={22} /> },
  { id: "sell", label: "Sell", icon: <ShoppingCart size={22} /> },
  { id: "expiry", label: "Expiry", icon: <Clock size={22} /> },
  { id: "more", label: "More", icon: <Menu size={22} /> },
];

const saleTotal = (s: SaleDraft) => s.items.reduce((n, i) => n + i.unit_price * i.quantity, 0);

// With VITE_API_URL set, data comes from Django and queued sales replay to /api/sales/sync/.
// Without it, everything runs on mock data (demo mode).
// JOHN: the in-memory `queue`, `products` and `batches` below are what the Dexie layer replaces
// (syncQueue, cachedProducts). The replay effect is the FIFO loop to move into src/db/.
export default function App() {
  const browserOnline = useOnlineStatus();
  const reachable = useReachability(); // false after a failed request: real offline detection (FR-03)
  const [simulatingOffline, setSimulatingOffline] = useState(false);
  const online = browserOnline && reachable && !simulatingOffline;

  const [tab, setTab] = useState<Tab>("home");
  const [inSync, setInSync] = useState(false); // Sync center sits under More
  const [expiryFilter, setExpiryFilter] = useState<"all" | "risk">("all");
  const [products, setProducts] = useState<Product[]>(apiConfigured ? [] : mockProducts);
  const [batches, setBatches] = useState<ExpiryRisk[]>(apiConfigured ? [] : mockBatches);
  const [completed, setCompleted] = useState<SaleDraft[]>([]);
  const [queue, setQueue] = useState<SaleDraft[]>([]);
  const [syncedCount, setSyncedCount] = useState(0);
  const [tick, setTick] = useState(0); // re-runs the replay effect after a pass finishes
  const syncing = useRef(false);
  const hasRisk = batches.some((b) => b.risk_status === "AT_RISK");

  // Load the catalog and expiry data on start and whenever the connection comes back (FR-02).
  useEffect(() => {
    if (!apiConfigured || !online) return;
    fetchProducts().then(setProducts).catch(() => {});
    fetchExpiryRisks().then(setBatches).catch(() => {});
  }, [online]);

  async function handleCompleteSale(sale: SaleDraft) {
    setCompleted((c) => [...c, sale]);
    setQueue((q) => [...q, sale]); // always queue first, so a sale is never lost (NFR-02)
    setProducts((prev) =>
      prev.map((p) => {
        const item = sale.items.find((i) => i.product_id === p.id);
        return item ? { ...p, total_stock: p.total_stock - item.quantity } : p; // FR-04
      })
    );
  }

  // Real replay (FR-06): oldest sale first; stop at the first failure so order is kept.
  useEffect(() => {
    if (!apiConfigured || !online || queue.length === 0 || syncing.current) return;
    syncing.current = true;
    (async () => {
      let stopped = false;
      for (const sale of queue) {
        const result = await sendSale(sale);
        if (result === "retry") { stopped = true; break; }
        if (result === "rejected") console.error("Server rejected sale", sale.sync_uuid);
        setQueue((q) => q.filter((s) => s.sync_uuid !== sale.sync_uuid));
        if (result === "synced") setSyncedCount((n) => n + 1);
      }
      syncing.current = false;
      fetchProducts().then(setProducts).catch(() => {}); // server stock is the truth after a sync
      setTimeout(() => setTick((t) => t + 1), stopped ? 5000 : 0); // pick up sales added meanwhile
    })();
  }, [online, queue, tick]);

  // Demo mode only: when back online, "upload" the queue after a short delay.
  useEffect(() => {
    if (apiConfigured || !online || queue.length === 0) return;
    const t = setTimeout(() => { setSyncedCount((n) => n + queue.length); setQueue([]); }, 1200);
    return () => clearTimeout(t);
  }, [online, queue]);

  function go(next: Tab, opts?: { filter?: "all" | "risk" }) {
    setInSync(false);
    setExpiryFilter(opts?.filter ?? "all");
    setTab(next);
    window.scrollTo(0, 0);
  }

  return (
    <div className="page">
      <div className="phone">
        <div className="topbar">
          <div className="brand">
            <span className="logo"><Activity size={22} /></span>
            <span>StockPulse<span className="dot">.</span></span>
          </div>
          <div className="topbar-right">
            <span className={`status ${online ? "" : "status-off"}`} role="status"><i /> {online ? "Online" : "Offline"}</span>
            <button className="bell" aria-label="Notifications"><Bell size={20} /><i /></button>
          </div>
        </div>

        <main className="screen">
          {tab === "home" && (
            <HomeScreen
              batches={batches}
              todaySales={completed.reduce((n, s) => n + saleTotal(s), 0)}
              transactions={completed.length}
              onNewSale={() => go("sell")}
              onReview={() => go("expiry", { filter: "risk" })}
              onViewAll={() => go("expiry")}
            />
          )}
          {tab === "stock" && <StockScreen batches={batches} />}
          {/* Sell stays mounted so the cart survives tab switches. */}
          <div hidden={tab !== "sell"}>
            <SellScreen products={products} online={online} onCompleteSale={handleCompleteSale} active={tab === "sell"} />
          </div>
          {tab === "expiry" && <ExpiryScreen key={expiryFilter} batches={batches} defaultSeg={expiryFilter} />}
          {tab === "more" && !inSync && <MoreScreen pending={queue.length} onOpenSync={() => setInSync(true)} />}
          {tab === "more" && inSync && (
            <SyncScreen
              online={online}
              simulatingOffline={simulatingOffline}
              onToggleSimulate={() => setSimulatingOffline((s) => !s)}
              queue={queue}
              syncedCount={syncedCount}
              onBack={() => setInSync(false)}
            />
          )}
        </main>

        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <button key={n.id} className={tab === n.id ? "nav-on" : ""} aria-current={tab === n.id ? "page" : undefined} onClick={() => go(n.id)}>
              <span className="nav-icon">{n.icon}{n.id === "expiry" && hasRisk && <i />}</span>
              {n.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
