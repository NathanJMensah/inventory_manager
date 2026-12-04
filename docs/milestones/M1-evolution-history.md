# Milestone M1: Evolution History Analysis — StockPulse POS

- **Project:** StockPulse POS (Offline-First & Expiry-Smart Point of Sale System)
- **Course:** DCIT 321 (Software Evolution), Group 6, Option C13 (ShopPOS) / B3
- **Repository:** `https://github.com/NathanJMensah/inventory_manager.git`
- **Contributors:** Ebenezer Asamoah Obeng, Elisha Agyei, Acquah Isaac Junior (Data & Documentation); Mensah Nathan (review)
- **Status:** Draft for team review

---

## 1. Baseline & Fork Context

- **Upstream baseline:** `brar-karamjit/inventory_manager`, a Django + SQLite stock-keeping web app. It began in August 2022 as a "candy store" demo, was renamed to a "tooling" store in January 2023, and was restructured into the current `inventoryManager` project with a `mainApp` app in September 2024.
- **Upstream activity:** 31 commits by a single developer (three Git identities for the same person) between 24 Aug 2022 and 8 Nov 2025.
- **Fork activity:** 14 commits (including 4 merge commits) by Group 6 between 28 Nov and 1 Dec 2026: README, PR template, the `/pos-frontend` React + TypeScript client, offline storage, and `/docs`.
- **Evolution scope:** an offline-first POS wrapper (`/pos-frontend`, Workbox + Dexie.js/IndexedDB) and a predictive expiry and 14-day burn-rate engine on the Django back end (SRS v1.0).

### Data extraction method

- **Date and range:** mined on 4 Dec 2026 from `main` at `b4eac57`, covering every commit from `cab1b2a` (initial commit) onward.
- **Versions:** the upstream project has **no Git tags or GitHub releases**. Versions were therefore defined as snapshot commits at the end of each burst of activity (one version per release-like change of purpose or structure).
- **Size measures:**
  - Python SLOC from `radon raw` (source lines, excluding comments, blanks and `migrations/`).
  - Non-blank lines for HTML templates, TypeScript and CSS (`git show <rev>:<file> | grep -cv '^\s*$'`).
  - Counts of views, URL routes, models and migrations (grep on `views.py`, `urls.py` and `models.py` at each revision).
- **Complexity measures:** mean cyclomatic complexity from `radon cc -a`, the `views.py` Maintainability Index from `radon mi`, and `lizard` for the TypeScript code.
- **Commands used:**
  - `git log --numstat` for churn per commit.
  - `git archive <rev> | tar -x` to check out each snapshot before running radon and lizard.
  - `git shortlog -sne` for authorship.

---

## 2. Version & Size / Growth Metrics (8 versions)

| Version | Commit / Date | Python SLOC | Templates (HTML) | TS + CSS | **Total LOC** | Views / Routes / Models / Migrations | Key changes | Δ Total LOC |
|---|---|---:|---:|---:|---:|---|---|---:|
| **V1** Candy store | `6ab912a` 2022-08-24 | 209 | 384 | 0 | **593** | 9 / 9 / 1 / 7 | First real import: `candystore` project, `home1` app, `Candy` model, add/sell/delete views | — |
| **V2** Tooling rename | `12b34f3` 2023-01-20 | 209 | 384 | 0 | **593** | 9 / 9 / 1 / 7 | Text re-branding only ("changed to tooling") | 0 (0%) |
| **V3** Restructure | `07bf285` 2024-09-16 | 249 | 376 | 0 | **625** | 11 / 11 / 1 / 7 | Project and app renamed (`inventoryManager`/`mainApp`), requirements updated, `ALLOWED_HOSTS` for hosting | +32 (+5.4%) |
| **V4** Audit trail | `a0da958` 2024-10-31 | 290 | 364 | 0 | **654** | 11 / 11 / 2 / 8 | `Candy` renamed to `Product`, new `Transaction` model logging stock changes, restyle | +29 (+4.6%) |
| **V5** Barcode & auth | `e35a9ff` 2024-11-04 | 305 | 515 | 0 | **820** | 14 / 13 / 2 / 10 | Login/signup, footer, product detail page, Code128 barcode generation and live scan view | +166 (+25.4%) |
| **V6** Upstream final | `dee2b51` 2025-11-08 | 305 | 515 | 0 | **820** | 14 / 13 / 2 / 10 | README, `.gitignore`, requirements pin, Dockerfile. No functional change | 0 (0%) |
| **V7** Fork: POS client | `7aeca6a` 2026-11-30 | 305 | 528 | 1,100 + 151 | **2,084** | 14 / 13 / 2 / 10 (+ React app) | `/pos-frontend`: React 19 + TS + Vite, API client, barcode hook, Dexie IndexedDB, FIFO sync queue, Workbox PWA, Vitest tests | +1,264 (+154%) |
| **V8** Fork: process | `b4eac57` 2026-12-01 | 305 | 528 | 1,251 | **2,084** (+238 Markdown docs) | unchanged | `/docs` structure, CHANGELOG, milestone templates, CR-001 impact analysis | 0 code (+238 docs) |

Total tracked text at V8, including JSON/config but excluding `package-lock.json`, binaries and `.pyc`, is about 3,150 lines. This meets the handbook's ~3,000 LOC minimum.

### Commit churn timeline (lines added + deleted, excluding binaries)

| Period | Commits | Churn | Character |
|---|---:|---:|---|
| Aug–Sep 2022 | 5 | 1,057 | Initial development |
| Jan 2023 | 3 | 51 | Cosmetic re-branding |
| **Feb 2023 – Aug 2024** | **0** | 0 | **19-month dormancy** |
| Sep–Nov 2024 | 17 | 1,794 | Main feature burst (restructure, transactions, auth, barcode) |
| **Dec 2024 – Jul 2025** | **0** | 0 | **9-month dormancy** |
| Aug–Nov 2025 | 4 | 84 | Housekeeping (README, gitignore, Docker) |
| **Dec 2025 – Oct 2026** | **0** | 0 | **12-month dormancy** |
| Nov–Dec 2026 (fork) | 14 | 1,876 | New team: POS client, offline layer, process artefacts |

### Growth observations

- Growth is **punctuated, not continuous**. Upstream code grew 38% (593 to 820 LOC) over 39 months, but almost all of it came in one five-week burst (Sep–Nov 2024). Three versions show zero growth.
- Growth after the fork comes from **a new, decoupled subsystem** (`/pos-frontend`), not from enlarging the legacy Django code, which has not changed since V5. This matches the charter's "non-invasive" evolution strategy.
- **Structural change outpaced size change.** V3 and V4 renamed the project, the app and the main model (migrations `0008_rename_candy_product_transaction`, `0010_remove_transaction_barcode_product_barcode`). The system changed its purpose (candy, then tooling, then general inventory) while staying about the same size.
- **Knowledge concentration:** 100% of upstream commits come from one developer (bus factor = 1), and commit messages carry little information ("." appears 4 times, "backend changes" 3 times). This makes recovering the design from history hard and is why M2 relies on reverse engineering the code itself.

---

## 3. Evidence For and Against Three of Lehman's Laws

### Law I — Continuing Change
*"A system in use must be continually adapted, or it becomes progressively less satisfactory."*

- **Evidence for:**
  - The system was repeatedly adapted to new purposes: candy store (V1), tooling store (V2), general inventory with audit trail (V4), barcode scanning (V5).
  - Its environment changed and forced adaptive commits: `ALLOWED_HOSTS` for hosting (V3), Dockerfile and Python 3.11 image (V6), `django>=4.2.22` security pin (V6).
  - Our fork exists because the baseline is no longer satisfactory for retail use: it is online only and has no batch or expiry data (SRS §2.2). The pressure to change continues.
- **Evidence against:**
  - The upstream system went **40 of 52 months with no commits** across three dormant periods (19, 9 and 12 months). Adaptation was not continual.
  - The single-developer portfolio project had no visible user base or issue tracker, so the "in use" condition of the law is weak. Lehman's laws target E-type systems embedded in real-world use, which upstream barely was.

### Law II — Increasing Complexity
*"As a system evolves, its complexity increases unless work is done to maintain or reduce it."*

- **Evidence for:**
  - Views grew from 9 to 14, models from 1 to 2, and migrations from 7 to 10. Several migrations exist only to undo earlier choices (`0002_delete_candy`, `0010_remove_transaction_barcode_product_barcode`).
  - No refactoring commit exists in the history. The same "total quantity" loop is copy-pasted into `products`, `sub` and `returnitem`. `sub` and `returnitem` are near-duplicates. `views.py` carries unused imports (`ast.Return`, `contextlib.nullcontext`, duplicate `render`/`messages`).
  - At V8 the repository also tracks 40 compiled `.pyc` files and `db.sqlite3`. This is accidental complexity in configuration, not just code.
  - The fork adds a second language (TypeScript), a second runtime, a browser database and a sync protocol. Architectural complexity rises sharply even though each new function is simple.
- **Evidence against:**
  - Mean cyclomatic complexity stayed in radon grade **A (1.52–1.61)** across all versions. Frontend functions average CCN **1.8** (lizard, 61 functions, 0 warnings).
  - The `views.py` Maintainability Index **improved** from 50.4 (V3) to 62.3 (V5), because new views were short and the model rename made code clearer.
  - At around 800 LOC, the system is too small for complexity to dominate. The law is better observed at the architecture level (above) than at the function level.

### Law VI — Continuing Growth
*"Functional content must be continually increased to maintain user satisfaction."*

- **Evidence for:**
  - Functional content grew at every feature version: stock add/sell (V1); audit trail (V4); authentication, product detail and barcodes (V5); offline POS, sync queue and PWA (V7).
  - Total LOC grew from 593 (V1) to 2,084 (V7), a 3.5× increase. URL routes grew from 9 to 13.
  - The SRS plans further growth: REST API, `StockBatch`, FEFO, burn-rate engine.
- **Evidence against:**
  - Growth was not continual. V2 and V6 added no functionality, and V4 *shrank* the templates (376 to 364 lines).
  - Upstream growth stopped completely after November 2024. Recent growth comes from a **different team with a different goal**, which looks more like a new system built on an old base than continuing growth of one system.

**Summary:** the history supports Laws I and VI at the level of purpose and features, and supports Law II at the architecture level. All three are weakened by long dormancy and the small, single-developer nature of the upstream project.

---

## 4. Staged Model Position (Bennett & Rajlich)

- **Identified stage:** at the time of forking, the upstream system was in the **Servicing** stage, close to **Phase-out**. Our fork deliberately returns it to **Evolution**.
- **Supporting evidence:**
  - *Initial development* (Aug 2022 – Jan 2023): first import, then cosmetic changes.
  - *Evolution* (Sep – Nov 2024): real architectural and functional change (restructure, new model, authentication, barcode).
  - *Servicing* (Aug – Nov 2025): only small patches (README, `.gitignore`, requirement pin, Dockerfile) and no new functionality. Then 12 months with no activity, consistent with phase-out.
  - The original developer is not part of our team, and commit messages carry little design rationale. This **loss of architectural knowledge** is the defining feature of the move from evolution to servicing in the staged model.
- **Implications for StockPulse POS:**
  1. Moving a system from servicing back into evolution is costly, so we start with **program comprehension and reverse engineering** (M2) rather than trusting the history.
  2. We avoid invasive rewrites. New capability is added beside the legacy code (decoupled `/pos-frontend`, new REST endpoints) in a **Strangler Fig** style (M8), so the existing Django views keep working (NFR-04).
  3. The baseline has **zero automated tests** (`mainApp/tests.py` is empty). Characterisation tests must come before any refactoring (M6) or behaviour change to stock logic (M3).
  4. To avoid repeating the bus-factor problem, we use issues, PR reviews, Conventional Commits and a CHANGELOG (M4).

---

## 5. Verification & AI-Use Disclosure

- **Metric and link check:** every number above can be reproduced from the commands in §1 on commit `b4eac57`. To be re-run and initialled by the Data & Documentation team before submission.
- **AI-use statement:**
  - **Tools used:** Claude (Anthropic).
  - **Used for:** running and collating Git mining commands and radon/lizard metrics, and drafting this report's structure and text.
  - **What we changed or verified:** *(team to complete: e.g. re-ran the radon commands, checked the version table against `git log`, edited the Lehman arguments)*.
  - We confirm we understand and can explain all submitted work. Signed: ________
