# Change Request: CR-003 — Stop Negative Stock and Name Lookups in Sell / Restock

- **Date:** 2026-12-13
- **Requester:** Nathan Timothy Joojo Mensah (Project Manager)
- **Branch:** `feat/cr-003-sell-return-validation` (based on `feat/cr-001-pos-backend-api`, which adds the first `mainApp/tests.py` suite)
- **Linked GitHub Issues:** #22 (selling more than in stock makes quantity negative), #23 (sell/return look up products by name, 500 errors)
- **Maintenance Type:** Corrective
- **CCB Decision:** Approved, option 1 (reject oversells), at the CCB meeting on 2026-12-28. See section 4.

## 1. Description & Rationale
The legacy server-rendered pages still let a logged-in shop manager sell (`/sub/`) and restock (`/returnitem/`) from the product list. Two defects were found during M2 comprehension:

1. **Negative stock (#22).** `views.sub` subtracts the requested quantity without checking what is on hand. Selling 15 of a product that has 10 leaves `quantity = -5` and logs a `Transaction` with `new_quantity = -5`. This breaks the stock figures that the expiry engine and the Stock screen rely on (`FR-07`, `FR-09`). The CR-001 characterisation test `test_sub_allows_negative_stock` pins this behaviour today.
2. **Lookup by name (#23).** Both views call `Product.objects.get(name=...)` with the name sent from a hidden form field. Two products with the same name raise `MultipleObjectsReturned`, and an unknown name raises `DoesNotExist`. Both reach the user as HTTP 500. Quantities of 0 or below, and non-numeric quantities, also crash (`int()` on bad input) or produce wrong stock.

Requested change:
- Send the product **id** from the forms and fetch it with `get_object_or_404` (as `delete` already does).
- Validate the quantity (whole number, at least 1). Reject a sale larger than the stock on hand with a clear message and **no** stock change or `Transaction` row.
- Do the read-check-write inside `transaction.atomic()` with `select_for_update()` so two tills cannot oversell the same item at once.

This applies to the **legacy web pages only**. Offline POS sales arriving through `/api/sales/sync/` keep the CR-001 rule: a sale that already happened at the till is never rejected, and any gap is recorded as `SaleItem.stock_shortfall` (`NFR-02`).

## 2. Pre-Implementation Impact Analysis
Written before any code was changed. Documentation files are excluded from the sets, as in CR-001.

- **Starting Impact Set (SIS):**
  - `mainApp/views.py` (`sub`, `returnitem`)

- **Estimated Impact Set (EIS):**
  - `mainApp/views.py` *(id lookup with `get_object_or_404`, quantity validation, stock check, atomic update)*
  - `templates/index.html` *(forms post `product_id` instead of the name; show the rejection message)*
  - `templates/purchase.html` *(confirmation page reads the product name from the object, not the form)*
  - `mainApp/tests.py` *(replace `test_sub_allows_negative_stock`, add tests for oversell, unknown id, duplicate names, bad quantity)*

- **Not expected to change:** `mainApp/models.py` (no schema change, so no migration), `mainApp/urls.py` (same routes), the REST API (`mainApp/api.py`, `mainApp/services.py`), `/pos-frontend`.

- **Risks:** the change alters behaviour that a characterisation test currently pins, so that test must be rewritten on purpose, not just deleted. Any other template or script that posts `cname` to `/sub/` or `/returnitem/` would break.

## 3. Post-Implementation Evaluation

Measured at file level with `git diff --name-status feat/cr-001-pos-backend-api...feat/cr-003-sell-return-validation`. Documentation files (`docs/`, `CHANGELOG.md`) are excluded, as in CR-001.

- **Actual Impact Set (AIS), 3 items:**

| File | In EIS? | What changed |
|---|---|---|
| `mainApp/views.py` | yes | `sub` and `returnitem` share a `_change_stock` helper: id lookup with `get_object_or_404`, quantity validation, oversell check, `transaction.atomic()` + `select_for_update()`, total via `Sum` |
| `templates/index.html` | yes | sell and restock forms post `product_id`; error messages shown above the product list |
| `mainApp/tests.py` | yes | `test_sub_allows_negative_stock` removed on purpose; legacy tests now post `product_id`; new `SellRestockValidationTests` (7 tests) |

- **EIS items not touched (false positives):** `templates/purchase.html`. The view still passes the product name as `cname1`, now taken from the database object, so the template did not need to change.
- **|EIS| = 4, |AIS| = 3, |EIS ∩ AIS| = 3**
- **Precision** = |EIS ∩ AIS| / |EIS| = 3 / 4 = **0.75**
- **Recall** = |EIS ∩ AIS| / |AIS| = 3 / 3 = **1.00**
- **F1** = 2PR / (P + R) = **0.86**

- **Notes / Lessons learned:**
  - Recall was perfect because this was a small, local corrective change, and the CR-001 lesson (check templates and tests, not just the view) was applied when writing the EIS.
  - The one false positive came from guessing that the confirmation page would need the new field. Keeping the template's context keys unchanged avoided touching it. Over-estimating is cheaper than missing a file, so this is acceptable.
  - The characterisation test written in CR-001 did its job: it failed as soon as the behaviour changed, which proved the change was intentional and visible. It was replaced by tests for the new rule rather than deleted silently.
  - The legacy page now rejects oversells, while the sync API still accepts them as `stock_shortfall` (CR-001). The two rules are different on purpose: a web-page sale has not happened yet, but an offline till sale already has.
  - Not in scope and still open: duplicated total-quantity loops in other views (#30, planned for M6), and `product_detail` without login (#24).
  - **Verification:** `python manage.py test mainApp` gives 31 passed (25 from CR-001, minus 1 replaced, plus 7 new). `mainApp` coverage is 86%.

## 4. Change Control Board (CCB) Decision Record

- **Meeting:** 2026-12-28, WhatsApp call (held during the vacation)
- **Chair:** Nathan Mensah (PM)
- **Present:** all eight group members: Nathan Mensah, Isabella Ankamah, Elnathan Sawyerr, John Owusu-Ansah, Ebenezer Obeng, Elisha Agyei, Acquah Isaac, Karen Asante
- **Change requests reviewed:** CR-003
- **Timing note:** the impact analysis and the implementation were prepared on 2026-12-13, before the meeting, on a feature branch that was not merged. The CCB reviewed the request, its impact analysis and the implemented change together, and the change was held back from `main` until the decision.
- **Options considered:**
  1. Reject oversells on the legacy pages.
  2. Cap the sale at the stock on hand and warn.
  3. Defer, and remove the legacy sell/restock forms in M8 when the POS replaces them.
- **Decision:** Approved, option 1: a sale larger than the stock on hand is rejected with a message, and products are looked up by id.
- **Rationale:** both defects are P2 corrective bugs that corrupt stock data used by the expiry engine; the fix is small, has no schema change, and is covered by tests.
- **Conditions:** the PR is reviewed by a team member before it is merged.
- **Owner / target:** Nathan, M3
