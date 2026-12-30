# M3 — Change Requests & Impact Analysis

**Project:** StockPulse POS (Group 6, Option C13/B3) · **Milestone:** M3, Week 6
**Leads:** Nathan Mensah (PM, backend), with Isabella Ankamah, Elisha Agyei, Acquah Isaac (impact analysis), John Owusu-Ansah (CR-002)

## 1. Summary

The handbook asks for three change requests, each with a Starting Impact Set (SIS), an Estimated Impact Set (EIS) and a Change Control Board (CCB) decision, and, after implementation, an Actual Impact Set (AIS) with precision and recall.

| CR | Title | Type | Issues | Owner | CCB decision | Implemented on |
|---|---|---|---|---|---|---|
| [CR-001](../change-requests/CR-001-pos-backend.md) | POS backend schema & REST API | Adaptive & Perfective | #14, closes #20 #21 #26 #27 #28 #29 | Nathan | Approved | `feat/cr-001-pos-backend-api` |
| [CR-002](../change-requests/CR-002-pos-offline-frontend.md) | Offline-first frontend, IndexedDB & sync engine | Adaptive & Perfective | #8 | John | Approved | merged in PR #13 |
| [CR-003](../change-requests/CR-003-sell-return-validation.md) | Stop negative stock and name lookups in sell/restock | Corrective | #22, #23 | Nathan | Approved (2026-12-28) | `feat/cr-003-sell-return-validation` |

Together the three CRs cover three of the four maintenance types (adaptive, perfective, corrective). Preventive work (CI, linting, tracked build files) is planned for M4 to M7.

## 2. Change control process

1. A backlog item from M2 (or a new need from the SRS) is raised as a GitHub Issue with a maintenance-type label and priority.
2. The requester writes the CR with the SIS and EIS **before** coding, using `docs/change-requests/CR_TEMPLATE.md`, and commits it first so the history shows the estimate came before the change.
3. The CCB (PM as chair plus the leads of the affected areas) meets on a WhatsApp call, reviews the CR and records the decision, rationale and conditions in the CR.
4. Approved CRs are built on a feature branch and opened as a PR, reviewed by at least one teammate, and merged by the PM.
5. After implementation the requester records the AIS from `git diff --name-status`, computes precision and recall, and notes lessons learned.

Counting rules used for all three CRs: file level; documentation (`docs/`, `CHANGELOG.md`, READMEs) excluded unless the CR is about documentation; a new migration folder counts as one item.

> Note: CR-002 counted `pos-frontend/README.md` and `CHANGELOG.md`. Recounted with the rules above, CR-002 is |EIS| = 10, |AIS| = 11, |EIS ∩ AIS| = 10, so P = 1.00 and R = 0.91. Both counts are shown in the table below.

## 3. Impact analysis results

| CR | \|SIS\| | \|EIS\| | \|AIS\| | \|EIS ∩ AIS\| | Precision | Recall | F1 |
|---|---|---|---|---|---|---|---|
| CR-001 | 9 | 11 | 15 | 9 | 0.82 | 0.60 | 0.69 |
| CR-002 (as written) | 6 | 11 | 13 | 11 | 1.00 | 0.85 | 0.92 |
| CR-002 (common rules) | 6 | 10 | 11 | 10 | 1.00 | 0.91 | 0.95 |
| CR-003 | 1 | 4 | 3 | 3 | 0.75 | 1.00 | 0.86 |
| **Pooled (common rules)** | | **25** | **29** | **22** | **0.88** | **0.76** | **0.81** |

### What the numbers say
- **Precision was high across all CRs** (0.75 to 1.00). The team rarely predicted a file that did not change.
- **Recall was the weak point for the largest CR.** CR-001 missed six files: deployment files (`Procfile`, `build.sh`, `.gitignore`), a seed command, and two new modules (`api.py`, `api_urls.py`) created to avoid editing legacy code. Missed files are more dangerous than extra ones, because nobody reviews or tests what nobody expected to change.
- **The lesson was applied.** CR-003 was written after CR-001 and included templates and tests in the EIS from the start, which gave a recall of 1.00. Its single false positive (`purchase.html`) came from a cautious guess, which is the cheaper kind of error.
- **Ripple effects found only during implementation:** the Python 3.13 incompatibility of `python-barcode` (CR-001), and the characterisation test that pinned negative stock (CR-003). Both are recorded in their CRs.

### Improvements for later CRs
- Add a deployment and configuration checklist (`Procfile`, `build.sh`, settings, `.gitignore`, `requirements.txt`) to every backend SIS.
- When the design might add a new module instead of editing an old one, list both options in the EIS.
- Keep writing characterisation tests before changing legacy code. They made the behaviour change in CR-003 visible and deliberate.

## 4. CCB decision records

The CCB decisions are recorded in section 4 of each CR (CR-001 and CR-002 in their header). CR-003 was approved (option 1, reject oversells) at a WhatsApp CCB meeting on 2026-12-28 attended by all eight group members; the full record is in section 4 of the CR.

## 5. Verification & AI-use disclosure

- **Tests:** `python manage.py test mainApp` gives 31 passed on the CR-003 branch (Python 3.13). `npm test` in `pos-frontend` covers CR-002.
- **Check by the team:** the Data & Documentation team re-counts each AIS from `git diff --name-status` and checks the precision and recall figures.
- **AI-use statement:**
  - **Tools used:** Claude (Anthropic).
  - **Used for:** drafting the CR-003 impact analysis and this report, implementing CR-001 and CR-003 with tests, and computing the impact-set metrics.
  - **What we changed or verified:** the team evaluated the code against what each change request aimed to achieve.
  - We confirm we understand and can explain all submitted work.
