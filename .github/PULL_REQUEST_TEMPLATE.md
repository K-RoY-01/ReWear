## What this changes

<!-- One or two sentences. What is different for the user or the codebase after this merge? -->

## Why

<!-- The problem, the requirement identifier, or the issue this closes. -->
Closes #

## Requirement traceability

<!-- Delete if not applicable. Requirement ids come from docs/srs/ReWear-SRS.docx -->
- Implements:
- Affects:

## How it was verified

- [ ] `npm run typecheck` — 0 errors (root and `backend/`)
- [ ] `npm test` — frontend passes
- [ ] `npm test` — backend passes
- [ ] `npm run build` — succeeds
- [ ] Checked in the browser (demo mode and/or full stack)

<!-- Paste the actual numbers, not a tick alone: "backend 84/84, frontend 18/18" -->

## Screenshots

<!-- For any interface change: before / after. Otherwise delete this section. -->

## Checklist

- [ ] No secret, key or `.env` file is included in the diff
- [ ] Behaviour that the SRS specifies is still met — or the SRS is updated in this same PR
- [ ] Documentation updated if the change affects setup, API or architecture
- [ ] Commit messages follow the convention in `CONTRIBUTING.md`
