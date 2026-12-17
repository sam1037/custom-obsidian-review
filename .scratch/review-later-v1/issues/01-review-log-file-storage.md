# 01: Review log file replaces frontmatter storage

**Blocked by:** None (can start immediately)

**Status:** resolved

## What to build

Reviews move from note frontmatter into one review log file (`_review_later.md` by default; path is a setting, created on first use). "Review this note…" appends a line `- [ ] [[note]] optional why due:: YYYY-MM-DD` through an atomic read-modify-write, and the dashboard tab lists reviews from the file grouped as Overdue, Due today, Upcoming, Invalid and Completed. The "why" shows as a grey line under the row. All frontmatter reading and writing is removed.

This ticket creates the pure review log module (no Obsidian imports) and sets up Vitest with an `npm test` script. See spec: Storage, Review log module, Testing Decisions.

## Acceptance criteria

- [ ] Vitest is a dev dependency and `npm test` runs the review log tests
- [ ] An open line yields its target, kind (note), due date and why; a done line yields due and done dates
- [ ] A missing or unreadable due date makes a line invalid with a reason; invalid lines are shown, never dropped
- [ ] Non-review lines (header, blank lines, free text) are preserved byte-for-byte by every change
- [ ] Dashboard groups and sort order are correct relative to a given today (open by due ascending, completed by done descending)
- [ ] Add appends at the end, creates the header comment in an empty file, and allows duplicates
- [ ] "Review this note…" writes to the review log file via `vault.process`; the file path is a setting
- [ ] The dashboard tab reads only from the review log file and shows the why text
- [ ] No frontmatter `review:` / `reviewed:` code remains
- [ ] `npm run build` and `npx eslint src` pass
