# Milestone M2: Maintenance & Comprehension Report — StockPulse POS

- **Project:** StockPulse POS (Offline-First & Expiry-Smart Point of Sale System)
- **Course:** DCIT 321 (Software Evolution), Group 6
- **Repository:** `https://github.com/NathanJMensah/inventory_manager.git`
- **Contributors:** Ebenezer Asamoah Obeng, Elisha Agyei, Acquah Isaac Junior (Data & Documentation); Mensah Nathan (review)
- **Baseline measured at:** `main` @ `6dde8f9` (4 Dec 2026), before any CR is implemented
- **Status:** Draft for team review

---

## 1. System & Architecture Comprehension

### 1.1 How the baseline works (recovered from code)

The baseline is a single Django project (`inventoryManager`) with one app (`mainApp`). All pages are server-rendered with Django templates. There is no API, no service layer and no tests.

| Layer | Files | What it does |
|---|---|---|
| Configuration | `inventoryManager/settings.py`, `urls.py`, `wsgi.py`, `Procfile`, `Dockerfile` | SQLite database, `DEBUG = True`, `ALLOWED_HOSTS = ['*']`, static files from `/static` |
| Routing | `mainApp/urls.py` (13 routes) | One URL per action: `/sub/`, `/returnitem/`, `/additem/`, `/delete/` are form POST targets |
| Views (logic + data access) | `mainApp/views.py` (14 functions/classes, 148 SLOC) | Every view queries the ORM directly, changes stock, writes the audit log and renders HTML |
| Model | `mainApp/models.py` | `Product(name, quantity, img, barcode)` and `Transaction(product, username, old_quantity, new_quantity, timestamp)` |
| Presentation | `templates/*.html` (10 templates) | Bootstrap pages; `barcodescan.html` reads barcodes with the camera in the browser |
| Barcode | `views.create_barcode` + `python-barcode` | Writes a Code128 PNG to `static/barcodes/<id>` when a product is added |

**Recovered business rules**
- **BR-1:** selling (`/sub/`) subtracts the quantity and writes a `Transaction` row (old and new quantity, username). There is no lower bound, so stock can go negative.
- **BR-2:** returning (`/returnitem/`) adds the quantity back and writes a `Transaction` row.
- **BR-3:** adding a product (`/additem/`) only works when the quantity is above 0. It writes an opening `Transaction` with an old quantity of 0 and generates a barcode image named after the product id.
- **BR-4:** products are found **by name** for sell and return, and **by id** for delete and detail.
- **BR-5:** every page except `product_detail` and signup requires login. Any logged-in user can delete any product.

### 1.2 Architecture sketch (baseline and planned evolution)

```mermaid
flowchart LR
  subgraph Browser
    HTML["Django templates<br/>(index, products, barcodescan, transactions)"]
    POS["/pos-frontend<br/>React + TS + Vite"]
    IDB[("IndexedDB (Dexie)<br/>cachedProducts, syncQueue")]
    SW["Workbox service worker"]
    POS --- IDB
    POS --- SW
  end

  subgraph Django["Django: inventoryManager / mainApp"]
    URLS["mainApp/urls.py<br/>13 routes"]
    VIEWS["views.py<br/>logic + ORM + rendering"]
    MODELS["models.py<br/>Product, Transaction"]
    API["PLANNED (CR-001)<br/>/api/products, /api/sales/sync,<br/>/api/expiry-risk"]
    SERVICES["PLANNED services.py<br/>FEFO, idempotent sync, burn-rate"]
    URLS --> VIEWS --> MODELS
    API -.-> SERVICES -.-> MODELS
  end

  DB[("SQLite (baseline)<br/>PostgreSQL on Render (planned)")]
  HTML -- "form POST / GET" --> URLS
  POS -. "JSON + Token auth (planned)" .-> API
  MODELS --> DB
```

The solid lines show the baseline. The dashed lines are the evolution described in the SRS. Today the React client runs on mock data, because the API it calls does not exist yet (issue #7).

### 1.3 Comprehension findings

- **Easy to follow:** the code is small and flat, one view per URL, with descriptive URL names.
- **Hard to follow or risky:**
  - All logic lives inside the views. Stock rules, the audit log and the "total quantity" calculation are mixed with request parsing and rendering, so the rules cannot be reused by an API without copying them.
  - `sub` and `returnitem` are near-duplicates (28 lines each, one operator different). The "total quantity" loop appears in three views.
  - Commit messages ("." or "backend changes") give no design rationale. The rules above were recovered by reading the code and running it, not from the history (see M1 §4).
  - Migration history shows abandoned designs (`Candy` model, `barcode` moved from `Transaction` to `Product`). `Product.barcode` keeps a unique default value `'default_barcode_value'` from that move.
  - **Environment drift:** `python-barcode==0.13.1` imports `typing.io`, which no longer exists in Python 3.13. On a current Python the app crashes at start-up. `ImageWriter` also needs Pillow, which is not in `requirements.txt`.

---

## 2. Baseline Quality & Complexity Metrics

Tools: `radon` 6 (Python CC, MI, raw), `lizard` (TypeScript CC), `oxlint`, `vitest --coverage`. `migrations/` is excluded.

| Module / component | SLOC | Functions | Cyclomatic complexity (avg / max) | Maintainability Index | Tests / coverage | Risk |
|---|---:|---:|---|---|---|---|
| `mainApp/views.py` | 148 | 14 | 1.6 / 3 (`signup_view`) | **62.3 (A, lowest in project)** | **none** | **High:** all business logic, duplicated code, no tests |
| `mainApp/models.py` | 16 | 2 classes | 1 / 2 | 100 (A) | none | Medium: no constraints, legacy barcode default |
| `mainApp/urls.py`, `forms.py`, `admin.py` | 30 | — | 1 | 100 (A) | none | Low |
| `inventoryManager/settings.py` | 74 | — | — | 86.6 (A) | — | **High:** insecure production defaults |
| Templates (`templates/`) | 528 non-blank lines | — | — | — | none | Medium: logic in templates, no automated UI tests |
| `pos-frontend/src` (TypeScript) | 961 NLOC | 152 | 1.8 / **12** (`useBarcodeScanner.onKey`) | — | 10 Vitest tests; 77.7% statements, **72.3% branches** | Medium: `onKey` and `sync.replaySyncQueue` (CCN 7) are the hotspots |

**Static analysis baseline:**
- `oxlint` on `/pos-frontend`: **0 errors, 3 warnings**. These are `react(purity)` (a `Date` call during render in `Screens.tsx`) and two `react(only-export-components)` warnings in `ui.tsx`.
- `tsc -b`: passes.
- Python: no linter is configured. `views.py` has 6 unused or duplicate imports.
- Backend automated tests: **0** (`mainApp/tests.py` is empty).

**Reading the numbers:** cyclomatic complexity is low everywhere (grade A), so this system's risk is **not algorithmic complexity**. It is the lack of tests, logic tangled into views, duplication, and unsafe configuration. This is why M5 (debt) and M6 (refactoring) focus on `views.py`, and why characterisation tests come first.

---

## 3. Triaged Issue Backlog by Maintenance Type

Priorities: **P1** blocks the SRS or deployment, **P2** should be fixed this semester, **P3** nice to have. Existing GitHub issues are referenced by number. New items are labelled **B-xx** until they are opened on GitHub.

| ID | Summary | Type | Priority | Area | Evidence / notes |
|---|---|---|---|---|---|
| #20 | `Procfile` runs `inventoryManger.wsgi` (typo), so any Procfile-based deploy fails | Corrective | P1 | Config | `Procfile` line 1 |
| #21 | App crashes on Python 3.13: `python-barcode` 0.13.1 imports `typing.io`; Pillow is missing for `ImageWriter` | Corrective | P1 | Dependencies | `ModuleNotFoundError: typing.io` at start-up |
| #22 | Selling more than in stock makes `quantity` negative (no validation) | Corrective | P2 | `views.sub` | BR-1 |
| #23 | Sell and return look products up by **name**: duplicate names raise `MultipleObjectsReturned` and unknown names raise `DoesNotExist` (HTTP 500) | Corrective | P2 | `views.sub/returnitem` | BR-4 |
| #24 | `product_detail` is reachable without login | Corrective | P2 | `views.product_detail` | BR-5 |
| #25 | `Product.barcode` has the unique default `'default_barcode_value'`, so a second product saved without a barcode fails | Corrective | P3 | `models.Product` | migration 0010 |
| #7 | REST API (products, sales sync, expiry risk), DRF token auth, CORS for `/pos-frontend` | Adaptive | P1 | Backend | SRS §5, CR-001 (#14) |
| #26 | Production settings: env `SECRET_KEY`, `DEBUG` off, real `ALLOWED_HOSTS`, `DATABASE_URL` (PostgreSQL), WhiteNoise, `build.sh` for Render | Adaptive | P1 | Config | SRS §2.4, NFR-05 |
| #27 | `StockBatch` model with batch entry in admin, and FEFO deduction | Adaptive | P1 | Backend | FR-08, FR-09 |
| #28 | Idempotent sale ingestion on `sync_uuid` inside `transaction.atomic()` | Adaptive | P1 | Backend | FR-07, NFR-03 |
| #9 | Workbox service worker for the offline app shell | Adaptive | P1 | Frontend | FR-01 |
| #10 | Wire the Expiry dashboard to live batch and burn-rate data | Perfective | P2 | Frontend | FR-12 |
| #29 | 14-day velocity and `/api/expiry-risk/` ranked by overrun and value | Perfective | P1 | Backend | FR-10, FR-11 |
| #30 | Extract the duplicated "total quantity" loop and merge `sub`/`returnitem` into one stock-change function | Perfective | P2 | `views.py` | M6 refactoring candidate |
| #31 | Fix the `oxlint` warnings (`Date` in render, mixed exports in `ui.tsx`) | Perfective | P3 | Frontend | lint baseline |
| #32 | Backend has no tests: add characterisation tests for BR-1 to BR-5 before changing views | Preventive | P1 | Tests | `tests.py` empty |
| #33 | Add CI (GitHub Actions): Django tests, Vitest, lint, coverage | Preventive | P1 | CI | M7 |
| #34 | Remove the 40 tracked `.pyc` files and `db.sqlite3` from Git (already in `.gitignore`) | Preventive | P2 | Repo hygiene | `git ls-files` (overlaps #11) |
| #35 | Remove unused imports and add a Python linter (ruff or flake8) | Preventive | P3 | `views.py` | 6 unused imports |
| #36 | Update README (it still describes Heroku and links a LICENSE file that does not exist) and document the architecture | Preventive | P3 | Docs | bus factor = 1 (M1) |
| #11 | Repository hygiene and Python environment compatibility for migrations | Preventive | P2 | Repo | existing issue |
| #12 | `/docs` architecture update, change-request log and CHANGELOG | Preventive | P2 | Docs | existing issue |

### Backlog summary counts

| Type | Count | Share |
|---|---:|---:|
| Corrective | 6 (#20 to #25) | 27% |
| Adaptive | 5 (#7, #26, #27, #28, #9) | 23% |
| Perfective | 4 (#10, #29, #30, #31) | 18% |
| Preventive | 7 (#32 to #36, #11, #12) | 32% |
| **Total** | **22** | 100% |

**Interpretation:** about 40% of the backlog is adaptive and perfective work driven by the SRS (offline POS and the expiry engine). The rest is corrective and preventive work needed to make the legacy base safe to change. This matches the staged-model finding in M1: a system coming out of servicing first needs its debt and test gaps addressed before evolution can be done safely. The four P1 corrective/preventive items (#20, #21, #32, #33) are scheduled before or alongside the first CR implementation.

---

## 4. Verification & AI-Use Disclosure

- **Formatting and completeness check:** to be done by the Data & Documentation team, who will re-run `radon cc/mi/raw` and `lizard` at `6dde8f9` and check each backlog item against the code.
- **AI-use statement:**
  - **Tools used:** Claude (Anthropic).
  - **Used for:** running radon, lizard, oxlint and vitest coverage; reading the code to recover business rules; drafting this report's structure and text.
  - **What we changed or verified:** *(team to complete)*
  - We confirm we understand and can explain all submitted work. Signed: ________
