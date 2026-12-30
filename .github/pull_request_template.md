<!-- PR title: use Conventional Commits, e.g. "fix(inventory): reject oversells (#22)" -->

## Summary
<!-- What changed and why, in one or two sentences. -->

## Related Issue / Change Request
Closes #
CR (if any): <!-- link to docs/change-requests/CR-XXX -->

## Maintenance Type
- [ ] Adaptive (New feature / Offline wrapper / Expiry engine)
- [ ] Corrective (Bug fix)
- [ ] Perfective (Refactoring / Performance)
- [ ] Preventive (Tests / Tech debt reduction)
- [ ] Documentation only

## Version Impact (SemVer)
- [ ] MAJOR (breaks the API, stored data or an existing workflow)
- [ ] MINOR (new backwards-compatible feature)
- [ ] PATCH (backwards-compatible fix or refactoring)
- [ ] None (docs, tests or tooling)

## Verification Checklist
- [ ] Backend tests pass locally (`python manage.py test mainApp`), or not affected
- [ ] Frontend tests and build pass locally (`npm test`, `npm run build` in `pos-frontend`), or not affected
- [ ] `CHANGELOG.md` updated under `[Unreleased]`, or not needed
- [ ] Migrations and configuration changes are described above, or there are none
- [ ] No direct commits to `main`
- [ ] Reviewed and approved on GitHub by at least one teammate
- [ ] AI use, if any, is disclosed in the related document
