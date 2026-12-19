# AI-Use Statement (DCIT 321 Section 9)

Each member adds a section below for the AI tools they used.

## Frontend: Elnathan Prince Sawyerr

- **Tools used:** Claude (Anthropic), through the claude.ai chat
- **Used for:** Generating and explaining the StockPulse POS frontend code (React + TypeScript UI built from the approved design screenshots, the API client, the barcode scanner hook, and real offline detection), writing unit tests for the API layer, drafting pull request descriptions, and guidance on the Git/GitHub workflow and debugging
- **What we changed or verified:** Ran `npm test` and `npm run build`. Tested the app in the browser, including simulated offline mode. Tested it against the local Django backend with the `seed_demo` data: an online sale reached the database, offline sales survived a page reload and uploaded on reconnect, and stock dropped once per sale, never twice. Checked the API client against the backend code (`api.py`, `serializers.py`, `services.py`) and the SRS section 5. All changes went through pull requests reviewed by the Project Manager.
- **Limitations:** Claude could not open our Figma design or GitHub, so the UI follows screenshots. The Dexie storage and service worker were written by John.
- **Explanation readiness:** I confirm I understand and can explain all my submitted work during presentations and Q&A.
- **Signed:** Elnathan Prince Sawyerr  **Date:** 19 December 2026