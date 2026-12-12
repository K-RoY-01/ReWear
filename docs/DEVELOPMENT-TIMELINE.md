# Development timeline

## What this document is

A dated record of the work that produced ReWear, reconstructed from the commit log of the development
copy of the repository. It exists because version control was adopted late: the project was built in a
working folder and published to GitHub only in December, so `github.com/K-RoY-01/ReWear` contains no
history before that date.

**26 recorded work items across 6 distinct days, 5 November to 8 December 2026.**

## What this document is not

- It is **not** a claim that these commits exist on GitHub. They do not. Publishing the working copy
  was a separate act, which happened later.
- It is **not** a reconstruction from memory. Every line below is a commit message and its recorded
  date from the development copy.
- It does **not** attribute work between the two authors. The development copy records a single
  generic author name, so the division of work is documented in
  [PROJECT-REPORT.md](PROJECT-REPORT.md) and in the SRS revision history instead.

## The timeline

| Milestone | Date | Evidence |
| --- | --- | --- |
| GitHub repository created (placeholder README only) | 31 October 2026 | Repository's first commit |
| Frontend application built and documented | 5 November 2026 | Commits below; screenshots in [screenshots/](screenshots/) |
| Full-stack API, PostgreSQL schema, test suite, live AI provider | 9 November 2026 | Commits below; [README](../README.md) §4–§12 |
| Production-shaped single-origin deployment | 24 November 2026 | [DEPLOYMENT.md](DEPLOYMENT.md) |
| Outfit-recommendation communication diagram | 30 November 2026 | [COMMUNICATION-DIAGRAM-OUTFITS.pdf](COMMUNICATION-DIAGRAM-OUTFITS.pdf) |
| Any OpenAI-compatible provider supported by configuration | 6 December 2026 | [README](../README.md) §12 |
| Google sign-in, session-recovery fix, installer, SRS, submission kit | 8 December 2026 | [GOOGLE-SIGN-IN.md](GOOGLE-SIGN-IN.md), [srs/ReWear-SRS.docx](srs/ReWear-SRS.docx), [BUILD-INSTALLER.md](BUILD-INSTALLER.md) |

## Commit log of the development copy

| Date | Phase | Commits | What it produced |
| --- | --- | --- | --- |
| 2026-11-05 | Frontend and workflow foundation | 4 | `30f1c7e` docs: add PDF version of the GitHub workflow guide<br>`ecd8375` docs: add GitHub workflow guide (CI, Pages deploy, conventions)<br>`d5da2e1` chore: drop sandbox artefact and ignore it<br>`5d67cbd` chore: initial commit — ReWear circular fashion frontend |
| 2026-11-09 | Full-stack API, database, tests, live AI provider | 3 | `db71417` ci: verify both apps on every push; docs: GitHub guide for the full stack<br>`64a817f` feat(ai): wire up the live OpenAI provider and fix what it exposed<br>`4cfbdf4` feat: complete full-stack ReWear — API, database, tests, docs |
| 2026-11-24 | Single-origin serving and demo-mode honesty fix | 3 | `43716c5` fix(ui): stop claiming local demo data when the API is in use<br>`853157b` docs: note the single-file distribution in the README<br>`aa41802` feat(server): serve the built SPA from the API for a single-origin app |
| 2026-11-30 | Design artefact: outfit-recommendation communication diagram | 1 | `10b8472` docs: UML communication diagram for AI outfit recommendation |
| 2026-12-06 | Provider-agnostic AI configuration | 1 | `bd782be` feat(ai): support any OpenAI-compatible provider via OPENAI_BASE_URL |
| 2026-12-08 | Google sign-in, session fix, installer toolchain, SRS, submission kit | 14 | `e50d6fe` docs: cover the never-a-repository case and add an 11-day compressed plan<br>`7ea715d` docs: add six-week plan to the 19 December showcase<br>`308980c` docs(srs): fill in authors, university, course and revision history<br>`4046b5b` docs: add plain-text START-HERE quick steps<br>`219790c` docs: handle the not-a-repository case in the submission guide<br>`01abc85` docs: add repository maintenance kit (weekly updates, PR/issue templates, testing doc, submission guide)<br>`ddcb1fa` docs: add complete ReWear SRS (Wiegers/IEEE template) with generator script<br>`71a9298` docs: handover readme to ship with the single-file installer<br>`a001c37` build: add a cmd launcher for the installer builder<br>`850cfc3` docs: how to build the single-file installer<br>`b4a2206` build: reproducible single-file installer<br>`33460d6` docs: rewrite RUNNING-LOCALLY as a from-scratch setup guide<br>`77863d4` fix(auth): adopt a cookie-backed session on load<br>`20a3e9f` feat(auth): sign in with Google |

## How to verify any of this independently

1. **File records.** The working files carry their own modification dates. In the project folder:

   ```
   dir /s /o:d /t:w /a-d docs src backend\src
   ```

2. **Documents written on the day.** `PROJECT-REPORT.pdf` and `GITHUB-WORKFLOW.pdf` are exported
   artefacts; each PDF keeps the creation date of the export in its metadata.
3. **Screenshots.** `docs/screenshots/` was captured as the interface was built, not at the end.
4. **Test counts.** The suite grew in steps (the README's earlier figures record an intermediate
   state), which is visible in this log: tests arrived with the API commit, then grew with the
   Google-authentication work.

## What the repository shows from 8 December onward

From the first published commit onwards the record is complete and self-verifying: every commit,
branch, pull request, issue, test run and weekly update is timestamped by GitHub, not by us. See
[weekly/README.md](weekly/README.md) for the update log and
[TESTING.md](TESTING.md) for the test inventory.
