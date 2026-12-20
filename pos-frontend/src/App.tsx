import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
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
import { apiConfigured } from "./api";
import {
  db,
  enqueueOfflineSale,
  initializeLocalStore,
  refreshCatalogFromServer,
  replaySyncQueue,
} from "./db";
import type { SaleDraft } from "./types";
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

export default function App() {
  const browserOnline = useOnlineStatus();
  const reachable = useReachability();
  const [simulatingOffline, setSimulatingOffline] = useState(false);
  const online = browserOnline && reachable && !simulatingOffline;

  const [tab, setTab] = useState<Tab>("home");
  const [inSync, setInSync] = useState(false);
  const [expiryFilter, setExpiryFilter] = useState<"all" | "risk">("all");
  const [tick, setTick] = useState(0); // bumped to retry the replay after a "retry" stop

  // Persistent Dexie live queries (survive page refresh & offline restarts)
  const products = useLiveQuery(() => db.cachedProducts.toArray(), [], []);
  const batches = useLiveQuery(() => db.cachedBatches.toArray(), [], []);
  const completed = useLiveQuery(() => db.completedSales.toArray(), [], []);
  const queue = useLiveQuery(() => db.syncQueue.orderBy("offline_created_at").toArray(), [], []);
  const syncedMeta = useLiveQuery(() => db.syncMeta.get("syncedCount"), [], undefined);
  const syncedCount = syncedMeta?.value ?? 0;

  const hasRisk = batches.some((b) => b.risk_status === "AT_RISK");

  // Seed demo store if running without backend API
  useEffect(() => {
    initializeLocalStore().catch(console.error);
  }, []);

  // Mirror catalog and expiry data into Dexie on startup and reconnect (FR-02)
  useEffect(() => {
    if (!apiConfigured || !online) return;
    refreshCatalogFromServer().catch(() => {});
  }, [online]);

  async function handleCompleteSale(sale: SaleDraft) {
    await enqueueOfflineSale(sale);
  }

  // FIFO replay trigger (FR-06). replaySyncQueue() is single-flight (see db/sync.ts), so it is
  // safe for this effect to run again while a replay is in progress: callers share the same run.
  useEffect(() => {
    if (!online || queue.length === 0) return;

    const delay = apiConfigured ? 0 : 1200; // keep smooth demo delay when offline-mocking
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const timer = setTimeout(() => {
      replaySyncQueue()
        .then(({ stopped }) => {
          // A "retry" result means the server or network was not ready: try again shortly.
          if (stopped) retryTimer = setTimeout(() => setTick((t) => t + 1), 5000);
        })
        .catch(console.error);
    }, delay);

    return () => {
      clearTimeout(timer);
      clearTimeout(retryTimer);
    };
  }, [online, queue.length, tick]);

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
