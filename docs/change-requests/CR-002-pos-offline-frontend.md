# Change Request: CR-002 — StockPulse POS Offline-First Frontend, IndexedDB Persistence & Sync Engine

- **Date:** 2026-12-03
- **Requester:** Owusu-Ansah John Nana Kwaku Bonsu (Frontend Developer 2)
- **Branch:** `feat/pos-offline-sync` (from `main`)
- **Maintenance Type:** Adaptive & Perfective
- **CCB Decision:** Approved for baseline implementation & evaluation

## 1. Description & Rationale
Evolve the `/pos-frontend` React + TypeScript application into an offline-first Progressive Web App (PWA) capable of operating without continuous internet connectivity at the point of sale (`FR-02`, `FR-04`, `FR-05`, `FR-06`, `NFR-01`, `NFR-02`):
- Configure `vite-plugin-pwa` (Workbox) in `pos-frontend/vite.config.ts` to precache static shell assets and serve `/index.html` offline (`navigateFallback`).
- Implement an isolated IndexedDB persistence layer (`src/db/database.ts`) using Dexie.js (`cachedProducts`, `cachedBatches`, `syncQueue`, `completedSales`, `syncMeta`).
- Build offline checkout queuing and strict FIFO sync replay (`src/db/sync.ts`) that assigns a `crypto.randomUUID()` `sync_uuid` at checkout, decrements local product stock immediately, and replays pending sales oldest-first when connectivity resumes.
- Wire `App.tsx`, `SellScreen.tsx`, `Screens.tsx`, and `MoreScreen.tsx` to live Dexie queries (`useLiveQuery`) so the Home, Stock, Sell, Expiry, and Sync dashboards reflect real-time local state across page reloads.
- Add automated unit tests (`src/db/sync.test.ts`) using Vitest and `fake-indexeddb`.

## 2. Pre-Implementation Impact Analysis
- **Starting Impact Set (SIS):**
  - `pos-frontend/package.json`
  - `pos-frontend/vite.config.ts`
  - `pos-frontend/src/App.tsx`
  - `pos-frontend/src/components/SellScreen.tsx`
  - `pos-frontend/src/components/Screens.tsx`
  - `pos-frontend/src/components/MoreScreen.tsx`

- **Estimated Impact Set (EIS):**
  - `pos-frontend/package.json` *(add `dexie`, `dexie-react-hooks`, `vite-plugin-pwa`, `fake-indexeddb`)*
  - `pos-frontend/vite.config.ts` *(configure Workbox service worker precaching & PWA manifest)*
  - `pos-frontend/src/db/database.ts` *(new Dexie schema definition)*
  - `pos-frontend/src/db/sync.ts` *(new offline seeding, catalog mirroring, sale queuing & FIFO replay logic)*
  - `pos-frontend/src/db/index.ts` *(new barrel module exporting DB and sync helpers)*
  - `pos-frontend/src/db/sync.test.ts` *(new Vitest suite for offline storage and FIFO replay)*
  - `pos-frontend/src/App.tsx` *(integrate `useLiveQuery` and automatic background FIFO sync loop)*
  - `pos-frontend/src/components/SellScreen.tsx` *(connect checkout flow to `enqueueOfflineSale`)*
  - `pos-frontend/src/components/Screens.tsx` *(bind Home, Stock, and Expiry views to live `cachedBatches`)*
  - `pos-frontend/src/components/MoreScreen.tsx` *(display live pending queue and synced transaction counts)*
  - `pos-frontend/README.md` *(document offline architecture and setup instructions)*

## 3. Post-Implementation Evaluation
- **Actual Impact Set (AIS):**
  - `pos-frontend/package.json`
  - `pos-frontend/package-lock.json`
  - `pos-frontend/vite.config.ts`
  - `pos-frontend/src/db/database.ts`
  - `pos-frontend/src/db/sync.ts`
  - `pos-frontend/src/db/index.ts`
  - `pos-frontend/src/db/sync.test.ts`
  - `pos-frontend/src/App.tsx`
  - `pos-frontend/src/components/SellScreen.tsx`
  - `pos-frontend/src/components/Screens.tsx`
  - `pos-frontend/src/components/MoreScreen.tsx`
  - `pos-frontend/README.md`
  - `CHANGELOG.md`
- **Precision:** $|EIS \cap AIS| / |EIS| = 11 / 11 = 100\%$ *(all 11 estimated files were modified/created)*
- **Recall:** $|EIS \cap AIS| / |AIS| = 11 / 13 \approx 84.6\%$ *(two additional tracking files—`package-lock.json` and `CHANGELOG.md`—were updated during dependency installation and release logging)*
- **Notes / Lessons Learned:**
  - Keeping all Dexie and sync logic isolated inside `pos-frontend/src/db/` prevented merge conflicts with UI components and allowed `SellScreen` to remain agnostic of network state.
  - Adding `fake-indexeddb` enabled deterministic unit testing of FIFO ordering, permanent `4xx` rejection handling, and transient `retry` halts without needing a browser runtime.
