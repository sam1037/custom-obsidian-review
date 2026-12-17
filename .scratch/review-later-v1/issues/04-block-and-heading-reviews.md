# 04: Block and heading reviews

**Blocked by:** 01 (Review log file replaces frontmatter storage)

**Status:** resolved

## What to build

Commands "Review this block…" (the line under the cursor) and "Review this heading…" (the nearest heading above the cursor) schedule reviews of `[[note#^id]]` and `[[note#Heading]]` targets. A block without an ID gets a random `^xxxxxxx` ID added. Clicking a row's title opens the note, block or heading (Cmd/Ctrl-click for a new tab), and each row shows the note's folder in grey. A line whose link doesn't resolve appears in Invalid with a reason. No right-click menu entries. See spec: Commands, Dashboard.

## Acceptance criteria

- [ ] Block and heading targets parse with the right kind
- [ ] A line whose link the resolver can't resolve is invalid with a reason
- [ ] "Review this block…" adds a block ID when missing and schedules a review of that block
- [ ] "Review this heading…" schedules a review of the nearest heading above the cursor
- [ ] Clicking a row opens the exact note, block or heading; Cmd/Ctrl-click opens a new tab
- [ ] Rows show the note's folder name
