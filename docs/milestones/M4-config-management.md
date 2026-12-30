# M4: Configuration Management

**Project:** StockPulse POS (Group 6, Option C13/B3) · **Milestone:** M4, Week 7
**Leads:** Nathan Mensah (PM, backend), Isabella Ankamah (backend, configuration)

## 1. Summary

| Handbook deliverable | Where it is |
|---|---|
| Branching strategy | Section 3 |
| PR template | [`.github/pull_request_template.md`](../../.github/pull_request_template.md), section 4 |
| Branch protection | Section 5 |
| Tagged release with CHANGELOG | [`CHANGELOG.md`](../../CHANGELOG.md) and [release v1.0.0](https://github.com/NathanJMensah/inventory_manager/releases/tag/v1.0.0), section 6. The release is published after this report and CR-003 are merged, so the link works from then on |

## 2. Baseline: how we worked before M4

Measured on `main` at `fda667e` (30 December 2026), counting team work since the fork point `dee2b51`.

| Practice | Measured | Gap |
|---|---|---|
| Changes go through a PR | 16 merged PRs; 3 changes reached `main` without one (`bf8ed5d`, `b3e2799`, `b4eac57`, all on 1 December) | The rule was not always followed |
| Teammate approval | 1 of 16 merged PRs has a recorded approval (#13); 2 more have a review comment only (#4, #19) | Reviews were not recorded on GitHub |
| Conventional Commits | 13 of 22 non-merge commits (59%) | Mostly edits made in the GitHub web editor, such as "Update README.md" and "file deletion" |
| Tags and releases | 0 before M4 work began, and upstream has none either | No version could be named or restored |
| Build files in Git | 40 tracked `.pyc` files and `db.sqlite3` | Backlog issue #34 |

We do not rewrite the old commit messages. Changing published history would break teammates' clones and the commit links already used in M1 to M3.

## 3. Branching strategy

We use **GitHub Flow**: `main` is the only long-lived branch, and every change is a short-lived branch merged by PR.

```mermaid
gitGraph
    commit id: "main"
    branch feat/short-name
    commit id: "feat: ..."
    commit id: "test: ..."
    checkout main
    merge feat/short-name id: "PR approved"
    branch chore/release-v1.0.0
    commit id: "chore(release): v1.0.0"
    checkout main
    merge chore/release-v1.0.0 tag: "v1.0.0"
```

| Alternative | Why we did not choose it |
|---|---|
| Git Flow (`develop` and `release/*` branches) | It suits several supported versions. We support one, and eight people would have to keep two long-lived branches in step |
| Trunk-based development | It relies on fast automated checks. Our CI arrives in M7 |

### Branch names

| Prefix | Use | Example from this repository |
|---|---|---|
| `feat/` | New behaviour | `feat/cr-001-pos-backend-api` |
| `fix/` | Bug fix | `fix/sync-single-flight` |
| `refactor/` | Structure only, same behaviour (M6) | `refactor/stock-change-function` (planned) |
| `docs/` | Documentation and milestone reports | `docs/m2-comprehension` |
| `chore/` | Tooling, configuration, releases | `chore/release-v1.0.0` |

### Rules

1. Start from the latest `main` and link an issue. Larger changes also need a CR approved by the CCB (see M3).
2. Keep one concern per branch, and bring `main` in before asking for review if it has moved.
3. Merge with **Create a merge commit**. Squashing would hide the individual commits that the course uses to check contributions, and the commit order that shows a CR's estimate came before its code.
4. Delete the branch after merging.
5. To undo a merged change, open a PR that uses `git revert`. Never force-push `main`.
6. For an urgent fix to a release, branch `fix/...` from `main`, follow the same review, and release a PATCH version.

### Commit messages

We follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): description`. PR titles use the same form.

| Type | Use | SemVer effect |
|---|---|---|
| `feat` | New feature | MINOR |
| `fix` | Bug fix | PATCH |
| `refactor`, `perf` | Internal change | PATCH, if released |
| `docs`, `test`, `chore`, `ci`, `build` | No change for users | None |
| Any type with `!` or a `BREAKING CHANGE:` footer | Incompatible change | MAJOR |

When editing in the GitHub web editor, replace the suggested "Update file" message before committing.

## 4. Pull request template

The first template (PR #2) asked for the issue, the maintenance type and three checks. M4 adds:

| Added | Reason |
|---|---|
| Title reminder | 41% of commits did not follow the convention |
| Summary and CR link | Traces code back to the CCB decision |
| SemVer impact | The release manager can choose the next version from the merged PRs |
| Exact test commands | "Tests pass" did not say which tests; we have two suites |
| CHANGELOG check | PRs #42 and #46 fixed user-visible bugs without a CHANGELOG entry |
| "Approved on GitHub" | Only 1 of 16 PRs had a recorded approval |

## 5. Branch protection

`main` already had a protection rule, but it did not require any approval and administrators could bypass it.

| Setting on `main` | Before (30 Dec 2026) | M4 setting | Reason |
|---|---|---|---|
| Require a pull request before merging | On | On | No direct pushes |
| Require approvals | 0 | **1** | Enforces the teammate review that our PR template asks for |
| Dismiss stale approvals when new commits are pushed | Off | **On** | The approved code is the merged code |
| Require conversation resolution before merging | Off | **On** | Review comments are not ignored |
| Do not allow bypassing the above settings | Off | **On** | The rule also applies to the PM, who merges |
| Allow force pushes, allow deletions | Off | Off | Protects history |
| Require status checks to pass | None | None until M7 | There is no CI workflow yet (#33) |

**Trade-off:** no one can approve their own PR, so every PR now waits for a teammate. We accept this because our process already asks for a teammate's review (PR template, and step 4 of the M3 change control process).

**Evidence:** applied on 30 December 2026 by Nathan, the repository owner. The saved rule was then read back through the GitHub API, and every setting matched the "M4 setting" column, including "Allow deletions", which is below the visible part of the screenshot.

![Branch protection settings for main](images/m4-branch-protection.png)

## 6. Versioning and release

### Version numbers

We use [Semantic Versioning](https://semver.org/), `MAJOR.MINOR.PATCH`. For this project the public interface is the REST API (`/api/products/`, `/api/sales/sync/`, `/api/expiry-risk/`), the stored data (database schema and the browser's offline queue) and the existing web pages.

**Why the first release is v1.0.0:** the POS client already depends on the API, so changes to it must be controlled from now on. The charter also names v1.0.0 as the first milestone release.

| Planned release | Expected content |
|---|---|
| `v1.0.0` (M4) | CR-001, CR-002, CR-003 and the fixes merged so far |
| `v1.0.x` | Fixes and refactoring from M5 to M7 |
| `v1.1.0` (M8) | First modernised slice |

We use two kinds of tag:

| Tag | Meaning | Rule |
|---|---|---|
| `vX.Y.Z` | A software release, with a CHANGELOG section and a GitHub Release | Never moved or reused |
| `mN`, such as `m3` | Marks the commit submitted for a milestone. It is not a software version | Optional, because the handbook also accepts a commit link |

### CHANGELOG

`CHANGELOG.md` groups changes under Added, Changed, Fixed and Security. Each PR adds its line under `[Unreleased]`. At release, those lines move under the version number and date.

### Release procedure

1. Check that every change planned for the release is merged and both test suites pass on `main`.
2. On `chore/release-vX.Y.Z`, move the `[Unreleased]` entries under the new version, set the same version in `pos-frontend/package.json`, and open a PR.
3. After approval and merge, create tag `vX.Y.Z` on `main` with a GitHub Release, using the CHANGELOG section as the notes.
4. Never move or reuse a published version tag. Fix a bad release with a new PATCH version.

### Release check for v1.0.0

Run on 30 December 2026 on a local merge of `main` (`fda667e`) and the CR-003 branch (`620fd2b`), which merged without conflicts. Python 3.13.

| Check | Result |
|---|---|
| `python manage.py test mainApp` | 31 passed |
| `python manage.py makemigrations --check` | No missing migrations |
| `npm test` | 10 passed |
| `npm run build` | Succeeded |

## 7. Configuration items

| Item | Controlled by |
|---|---|
| Source code and documents | Git, through PRs |
| Python and JavaScript dependencies | `requirements.txt`; `package.json` with `package-lock.json` |
| Database schema | Django migrations |
| Secrets and environment settings | Environment variables, never committed |
| Deployment | `build.sh`, `Procfile`, `Dockerfile` |

**Known gaps:**
- `requirements.txt` mostly sets minimum versions, so two installs can differ.
- `.gitignore` had two entries joined into one line (`.envstaticfiles/`), so neither `.env` nor `staticfiles/` was ignored. Found during M4 and fixed before v1.0.0.
- Tracked `.pyc` files and `db.sqlite3` still need to be removed (#34).

## 8. Verification & AI-use disclosure

- **AI-use statement:**
  - **Tools used:** Claude (Anthropic).
  - **Used for:** measuring the baseline from Git and GitHub, drafting this report, the PR template and the v1.0.0 CHANGELOG, and running the release checks.
  - **What we changed or verified:** Nathan applied the branch protection settings in section 5 on GitHub. The report goes through a teammate's review on PR #47 before it is merged.
  - We confirm we understand and can explain all submitted work. **Signed:** Nathan Mensah, Isabella Ankamah
