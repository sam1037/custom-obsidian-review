# 03: Complete and snooze

**Blocked by:** 01 (Review log file replaces frontmatter storage)

**Status:** resolved

## What to build

From the dashboard, ticking a row's checkbox completes the review (`[x]` and `done::` today) and clicking its due label snoozes it to a new date chosen in the date picker (rewriting `due::` only). Snoozing an invalid line gives it a valid date and repairs it. A line ticked by hand in the review file without `done::` counts as done on its due date. Completed rows show a ticked box, greyed title and "N Days Ago · k×". Due labels read "Today", "Tomorrow", "3 Days Left", "5 Days Overdue". See spec: Changes, Dashboard.

## Acceptance criteria

- [ ] Complete sets `[x]` and `done::` to today, changing only that line
- [ ] Snooze changes only `due::`, keeping the why and the link; snoozing an invalid line repairs it
- [ ] A hand-ticked line without `done::` counts as done on its due date
- [ ] Ticking a dashboard checkbox completes the review; clicking the due label opens the picker and snoozes
- [ ] Due labels and Completed-row labels match the spec; overdue red, invalid orange, otherwise blue
