# Changelog

All notable changes to **StockPulse POS** are documented in this file.
This project follows [Semantic Versioning](https://semver.org/) and Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`).

## [Unreleased]
### Added
- Initial `/pos-frontend` React + TypeScript + Vite shell, navigation views, and baseline API client/tests.
- Dexie.js IndexedDB persistence layer (`StockPulsePOS_DB` in `src/db/database.ts`) storing `cachedProducts`, `cachedBatches`, `syncQueue`, `completedSales`, and `syncMeta`.
- Offline sale queuing and strict FIFO background sync replay engine (`src/db/sync.ts`) with idempotent `sync_uuid` generation and local stock decrementing.
- Workbox service worker precaching and SPA offline navigation fallback via `vite-plugin-pwa` (`pos-frontend/vite.config.ts`).
- Live Dexie query bindings (`useLiveQuery`) connecting `HomeScreen`, `StockScreen`, `SellScreen`, `ExpiryScreen`, and `SyncScreen` to local batch and transaction state.
- Unit tests (`src/db/sync.test.ts`) verifying offline persistence, stock deduction, and FIFO queue replay using Vitest and `fake-indexeddb`.

### Changed
- Standardized Python 3.11 local baseline environment and repository ignore rules.
- Updated Group 6 Team Charter (including Acquah Isaac Junior on Data & Documentation) and SRS v1.0.
- Updated `pos-frontend/README.md` with setup, environment mode, and offline sync architecture documentation.

### Fixed
- Resolved local environment/repository hygiene issues.
- Aligned PWA manifest icon references in `pos-frontend/vite.config.ts` with assets in `pos-frontend/public/`.
