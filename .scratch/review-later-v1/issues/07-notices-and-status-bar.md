# 07: Notices and status-bar count

**Blocked by:** 01 (Review log file replaces frontmatter storage)

**Status:** resolved

## What to build

When Obsidian finishes loading, and again when the date changes while it stays open (checked every 10 minutes), a notice appears if reviews are due, overdue or invalid. Clicking the notice opens the dashboard. A status-bar item always shows the count of due reviews and opens the dashboard on click. A setting turns the notices off. See spec: Notifications, Settings.

## Acceptance criteria

- [ ] Due and overdue counts come from the review log module and are tested
- [ ] A notice appears on layout-ready and on day rollover when anything is due, overdue or invalid
- [ ] Clicking the notice opens the dashboard tab
- [ ] The status-bar count updates when the review file changes
- [ ] The notices setting turns notices off
