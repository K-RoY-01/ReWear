# Weekly project updates

One file per week, committed to this directory, plus one GitHub issue of the same content so the
progress is visible on the repository's issue list and project board.

## Cadence

- **Every week**, by the end of the week, regardless of how much or how little was done.
- The file is named `week-NN.md` and the issue is titled `Week NN — <theme>` with the label
  `weekly-update`.
- The update for the current week is edited in place until the week closes, then left alone. Editing
  last week's file after the fact is worse than having nothing recorded.
- Each update is merged through its own pull request (branch `docs/week-NN-update`) so the repository
  shows a review trail, not a pile of direct pushes.

## What goes in an update

Five sections, short and factual:

1. **Done this week** — what actually works now, with links to commits or pull requests.
2. **In progress** — started, not finished, with what remains.
3. **Blocked / risks** — anything waiting on a person, a service or a decision.
4. **Evidence** — test results, screenshots, links to CI runs or deployed builds.
5. **Next week** — the plan, stated so that next week's update can be checked against it.

No narrative, no padding, no claims that cannot be pointed at. A short honest update is a good update.

## How to submit one

```
git switch main
```

```
git pull
```

```
git switch -c docs/week-NN-update
```

Copy `TEMPLATE.md` to `week-NN.md`, fill it in, then:

```
git add docs/weekly/week-NN.md
```

```
git commit -m "docs(weekly): add week NN project update"
```

```
git push -u origin docs/week-NN-update
```

Open the pull request link that the push prints, then create the matching issue from the
**Weekly update** template and paste the same body into it.

## Index

| Week | Dates | File | Theme |
| --- | --- | --- | --- |
| 01 | 2026-11-02 → 2026-11-08 | [week-01.md](week-01.md) | SRS completed; repository maintenance set up |
| 02 | 2026-12-08 → 2026-12-14 | [week-02.md](week-02.md) | Repository live; CI green; first two pull requests merged |
