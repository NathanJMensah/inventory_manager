# Changelog

All notable changes to **StockPulse POS** are documented in this file.
This project follows [Semantic Versioning](https://semver.org/) and Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`).

## [Unreleased]

## [1.0.0] - 2026-12-30

First tagged release of StockPulse POS.

### Added
- Django REST API for the POS client (CR-001): `GET /api/products/`, `POST /api/sales/sync/` (idempotent on `sync_uuid`, single or batch payloads), `GET /api/expiry-risk/` (14-day burn-rate model, `?status=AT_RISK` filter).
- `StockBatch`, `SaleTransaction` and `SaleItem` models; `Product.unit_price`; FEFO stock deduction inside `transaction.atomic()`.
- Token authentication, CORS whitelist, and admin screens for batch entry.
- `seed_demo` management command for the SRS acceptance tests.
- First backend test suite (31 tests, including characterisation tests for the legacy views).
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
- `Procfile` pointed to the misspelled module `inventoryManger.wsgi`.
- App failed to start on Python 3.13 because `python-barcode` 0.13.1 imported `typing.io`; upgraded to ≥0.15.1.
- Legacy sell page let stock go negative; it now rejects a sale larger than the stock on hand (CR-003, #22).
- Legacy sell/restock looked products up by name and returned HTTP 500 for duplicate or unknown names; they now use the product id (CR-003, #23).
- Going online after several offline sales could upload the same sale more than once; only one sync now runs at a time (#45).
- Batch cards showed "null days" for products with no recent sales, and a negative number for expired batches; they now show "No sales" and "Expired" (#43).
- Button text was invisible on the white "Start a new sale" button (#43).
- `.gitignore` did not ignore `.env` or `staticfiles/`, so local secrets could have been committed.

### Security
- `SECRET_KEY`, `DEBUG` and `ALLOWED_HOSTS` now come from environment variables; HTTPS-only cookies and redirects when `DEBUG` is off.
- On Render, `DEBUG` defaults to off and the app refuses to start without a real `SECRET_KEY`; HSTS is enabled when `DEBUG` is off.

[Unreleased]: https://github.com/NathanJMensah/inventory_manager/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/NathanJMensah/inventory_manager/releases/tag/v1.0.0
