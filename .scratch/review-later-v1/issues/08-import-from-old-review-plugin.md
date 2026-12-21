# 08: Import from the old Review plugin

**Blocked by:** 01 (Review log file replaces frontmatter storage)

**Status:** resolved

## What to build

A button in settings imports reviews from the old `review-obsidian` plugin. It scans daily notes for `- [ ] Review: [[X]]` and `- [x] Review: [[X]]` lines (including block links); open lines become reviews due on that daily note's date, ticked ones become done with done = due. Before writing it shows "N already imported · M new" and asks for confirmation. Running it again adds nothing. Old daily notes are never edited. It is a settings button, not a command. See spec: Import planning, Settings, Further Notes (migration facts).

## Acceptance criteria

- [ ] Import planning converts open and ticked old lines, including block links, into reviews due on their daily note's date
- [ ] Already-imported entries (same target and due date) are counted and skipped; a second run adds nothing
- [ ] The settings button shows the counts and asks for confirmation before appending
- [ ] No daily note is modified
