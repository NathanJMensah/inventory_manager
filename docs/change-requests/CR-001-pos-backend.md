# Change Request: CR-001 — StockPulse POS Backend Schema & REST API Evolution

- **Date:** 2026-12-01
- **Requester:** Nathan Timothy Joojo Mensah (Project Manager)
- **Branch:** `docs/cr-001-pos-backend` (analysis), `feat/cr-001-pos-backend-api` (implementation)
- **Linked GitHub Issue:** #14
- **Maintenance Type:** Adaptive & Perfective
- **CCB Decision:** Approved for baseline implementation & evaluation

## 1. Description & Rationale
Extend the existing `inventoryManager` / `mainApp` Django baseline to support StockPulse POS workflows:
- Add unit/selling price support on `Product` (and refine barcode handling for POS lookup/scanning).
- Introduce `StockBatch` (`batch_number`, `expiry_date`, `quantity_remaining`, `received_at`) to support batch expiry tracking and First-Expired, First-Out (FEFO) stock deduction.
- Extend/add sale transaction support (`sync_uuid`, `client_created_at`, `payment_method`) for offline-safe POS sync idempotency.
- Add Django REST Framework (`djangorestframework`) and CORS (`django-cors-headers`) support with API endpoints for products, sales sync, and expiry risk.

## 2. Pre-Implementation Impact Analysis
- **Starting Impact Set (SIS):**
  - `requirements.txt`
  - `inventoryManager/settings.py`
  - `inventoryManager/urls.py`
  - `mainApp/models.py` (`Product`, `Transaction`)
  - `mainApp/views.py`
  - `mainApp/urls.py`
  - `mainApp/forms.py`
  - `mainApp/admin.py`
  - `mainApp/tests.py`

- **Estimated Impact Set (EIS):**
  - `requirements.txt` *(add `djangorestframework` and `django-cors-headers`)*
  - `inventoryManager/settings.py` *(register DRF & CORS apps/middleware, configure CORS for `/pos-frontend`)*
  - `inventoryManager/urls.py` *(mount API routes alongside existing web routes)*
  - `mainApp/models.py` *(add `price` to `Product`, add `StockBatch`, add offline-sync fields/model for POS transactions)*
  - `mainApp/migrations/` *(new schema migrations)*
  - `mainApp/serializers.py` *(new DRF serializers)*
  - `mainApp/services.py` *(new FEFO deduction, sale sync idempotency, and 14-day burn-rate / expiry-risk helpers)*
  - `mainApp/views.py` *(add API views / viewsets while preserving existing HTML views)*
  - `mainApp/urls.py` *(wire `/api/products/`, `/api/sales/sync/`, `/api/expiry-risk/`)*
  - `mainApp/admin.py` *(register new models)*
  - `mainApp/tests.py` *(add unit/API tests for FEFO, idempotent sync, and expiry risk)*

## 3. Post-Implementation Evaluation

Measured at file level on branch `feat/cr-001-pos-backend-api` with `git diff --name-status main...feat/cr-001-pos-backend-api`. Documentation files are excluded. `mainApp/migrations/` counts as one item, as in the EIS.

- **Actual Impact Set (AIS), 15 items:**

| File | In EIS? | What changed |
|---|---|---|
| `requirements.txt` | yes | DRF, CORS, `dj-database-url`, `whitenoise`, `psycopg`, `pillow`; `python-barcode` 0.13.1 → ≥0.15.1 |
| `inventoryManager/settings.py` | yes | DRF token auth, CORS whitelist from env, env-driven `SECRET_KEY`/`DEBUG`/`ALLOWED_HOSTS` (DEBUG off by default on Render, no start without a real key), `DATABASE_URL`, WhiteNoise, HTTPS + HSTS |
| `inventoryManager/urls.py` | yes | mounts `/api/` |
| `mainApp/models.py` | yes | `Product.unit_price`; new `StockBatch`, `SaleTransaction` (`sync_uuid` unique), `SaleItem` |
| `mainApp/migrations/0011_pos_backend_batches_sales.py` | yes | schema migration (additive only) |
| `mainApp/serializers.py` (new) | yes | API contracts from SRS §5 |
| `mainApp/services.py` (new) | yes | FEFO deduction, idempotent `record_sale` in `transaction.atomic`, 14-day velocity, expiry-risk ranking |
| `mainApp/admin.py` | yes | batch entry for managers (FR-08), sales read-only |
| `mainApp/tests.py` | yes | 25 tests: 5 legacy characterisation + 17 API/service + 3 production-settings tests |
| `mainApp/api.py` (new) | **no** | API views were put in a new module instead of `views.py` |
| `mainApp/api_urls.py` (new) | **no** | API routes were put in a new module instead of `mainApp/urls.py` |
| `Procfile` | **no** | fixed the `inventoryManger.wsgi` typo found while preparing deployment |
| `build.sh` (new) | **no** | Render build script (SRS §3.1) |
| `.gitignore` | **no** | ignore `staticfiles/` and `.coverage` |
| `mainApp/management/commands/seed_demo.py` (new) | **no** | demo data for acceptance tests AT-01..AT-04 |

- **EIS items not touched (false positives):** `mainApp/views.py`, `mainApp/urls.py`.
- **|EIS| = 11, |AIS| = 15, |EIS ∩ AIS| = 9**
- **Precision** = |EIS ∩ AIS| / |EIS| = 9 / 11 = **0.82**
- **Recall** = |EIS ∩ AIS| / |AIS| = 9 / 15 = **0.60**
- **F1** = 2PR / (P + R) = **0.69**

- **Notes / Lessons learned:**
  - Precision was high, so we rarely predicted a file that did not change. Recall was lower, because the analysis missed **deployment and configuration files** (`Procfile`, `build.sh`, `.gitignore`) and the **new modules** created to avoid editing legacy files. Future CRs should include a deployment checklist in the SIS.
  - We chose to keep the legacy `views.py` and `urls.py` untouched (new `api.py`/`api_urls.py` instead) to protect the server-rendered pages (NFR-04). This was a design decision made during implementation, not foreseen in the EIS.
  - **Ripple effect found during implementation:** `python-barcode==0.13.1` imports `typing.io`, which was removed in Python 3.13, so the app could not start on current Python (Render's default). The dependency upgrade was an unplanned adaptive change.
  - **Business-rule decision:** a sale made offline has already happened at the till, so the server never rejects it for low stock. It deducts what the batches hold (FEFO) and records the remainder as `SaleItem.stock_shortfall` for the manager to reconcile. Rejecting it would have made the POS drop the sale from its queue and lose revenue data (NFR-02).
  - **Frontend follow-up:** `projected_days_to_sell` is `null` when a product has no sales in 14 days. `pos-frontend/src/components/ui.tsx` should show "no recent sales" instead of "null days".
  - **Review finding before the PR:** the first version fell back to `DEBUG=True` and a public dev key if the Render environment variables were missing. A follow-up commit made the safe choice the default and added 3 tests. It touched files already in the AIS, so the figures above do not change.
  - **Verification:** `python manage.py test mainApp` gives 25 passed. Coverage is 89% of `mainApp` overall, with `services.py` at 97% and `api.py` at 100%.
