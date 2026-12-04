# StockPulse POS — Offline-First Frontend

React + TypeScript Progressive Web App (PWA) for **StockPulse POS** (Greenway Mart). Designed to operate seamlessly during internet outages by persisting product catalogs, expiry batches, and checkout transactions locally in IndexedDB and replaying queued sales in strict FIFO order once connectivity returns.

---

## Tech Stack

- **Framework:** React 19 + TypeScript + Vite
- **Offline Persistence:** Dexie.js (`StockPulsePOS_DB` over IndexedDB) + `dexie-react-hooks`
- **Service Worker / PWA:** `vite-plugin-pwa` (Workbox precaching & SPA offline navigation fallback)
- **Icons & Typography:** `lucide-react`, `@fontsource/dm-sans`
- **Testing & Linting:** Vitest + `fake-indexeddb`, Oxlint

---

## Project Structure

```text
pos-frontend/
├── public/                 # Static icons and web assets
├── src/
│   ├── api/                # REST client (products, expiry risks, sales sync) + unit tests
│   ├── components/         # UI screens (HomeScreen, StockScreen, SellScreen, ExpiryScreen, MoreScreen)
│   ├── data/               # Offline demo seed data (mockProducts, mockBatches)
│   ├── db/                 # Isolated Dexie IndexedDB schema, FIFO sync engine & tests
│   │   ├── database.ts     # StockPulseDB tables (cachedProducts, cachedBatches, syncQueue, completedSales, syncMeta)
│   │   ├── sync.ts         # initializeLocalStore, refreshCatalogFromServer, enqueueOfflineSale, replaySyncQueue
│   │   ├── sync.test.ts    # Vitest + fake-indexeddb unit tests for persistence & FIFO queue replay
│   │   └── index.ts        # Barrel exports for database & sync helpers
│   ├── hooks/              # Hardware barcode scanner, browser online status & server reachability hooks
│   ├── App.tsx             # Top-level navigation, live Dexie queries & background sync loop
│   └── types.ts            # Shared TypeScript interfaces (Product, ExpiryRisk, SaleDraft, CartLine)
├── .env.example            # Environment variable template
└── vite.config.ts          # Vite + VitePWA Workbox configuration


Getting Started1. Install DependenciesBashcd pos-frontend
npm install
2. Configure Environment ModeCopy .env.example to .env if connecting to the Django backend:Bashcp .env.example .env
Connected Mode (VITE_API_URL set, e.g., http://localhost:8000): Syncs live product catalogs and 14-day expiry risk batches from Django into Dexie on startup/reconnect, and uploads queued sales to /api/sales/sync/.Offline Demo Mode (VITE_API_URL unset): Automatically seeds StockPulsePOS_DB on first boot from src/data/mock.ts so full checkout, offline queuing, and sync simulation work standalone without a backend server.3. Available ScriptsCommandDescriptionnpm run devStart the Vite local development server with HMRnpm run buildRun TypeScript type-checking (tsc -b) and build the production PWA bundlenpm run previewServe the production build locally to test Workbox service worker offline cachingnpm testRun the Vitest unit test suite (api.test.ts and sync.test.ts)npm run lintRun oxlint across the frontend codebaseOffline Architecture & Sync FlowApp Shell Precaching (vite.config.ts): Workbox precaches all compiled JS, CSS, HTML, SVG, and font assets and routes offline navigation requests to /index.html.Local Mirroring (refreshCatalogFromServer): Whenever online with a configured backend, cachedProducts and cachedBatches in Dexie are refreshed from /api/products/ and /api/expiry-risk/.Offline Checkout (enqueueOfflineSale): Each completed sale generates a client-side sync_uuid (crypto.randomUUID()) and offline_created_at ISO timestamp, atomically writes the record to completedSales and syncQueue, and decrements cachedProducts.total_stock locally.Strict FIFO Replay (replaySyncQueue): When connectivity is detected (useOnlineStatus + useReachability), pending sales are replayed oldest-first:synced → Removed from syncQueue and increments syncedCount.rejected → Removed from syncQueue (permanent 4xx error) so invalid payloads do not block subsequent sales.retry → Halts replay immediately and retries after backoff to preserve strict chronological ordering.
