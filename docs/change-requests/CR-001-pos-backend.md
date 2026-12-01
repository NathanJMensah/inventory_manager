# Change Request: CR-001 — StockPulse POS Backend Schema & REST API Evolution

- **Date:** 2026-12-01
- **Requester:** Nathan Timothy Joojo Mensah (Project Manager)
- **Branch:** `docs/cr-001-pos-backend` (from `main`)
- **Linked GitHub Issue:** #14 **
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
- **Actual Impact Set (AIS):** *(Fill in after implementation and before/during M3)*
- **Precision:** *( |EIS ∩ AIS| / |EIS| — fill in after implementation)*
- **Recall:** *( |EIS ∩ AIS| / |AIS| — fill in after implementation)*
- **Notes / Lessons Learned:** *(Document unexpected file touches, migration/compatibility notes, or scope adjustments)*