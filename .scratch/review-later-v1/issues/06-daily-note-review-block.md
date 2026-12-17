# 06: Daily-note review block

**Blocked by:** 03 (Complete and snooze)

**Status:** resolved

## What to build

A ```` ```review``` ```` code block in a daily note lists the reviews due on that note's date, open and done, using the dashboard's rows. The date comes from the note's filename using the core Daily Notes format, or the override setting. Overdue reviews are not carried forward. The block redraws live whenever the review file changes and never writes into the note. See spec: Daily-note code block.

## Acceptance criteria

- [ ] Items for a date return only items due on that date, open and done, with no overdue carry-over
- [ ] The block reads the date from the filename using the Daily Notes format or the override setting
- [ ] Ticking a row in a past daily note's block keeps it listed, shown as done
- [ ] The block redraws when the review file changes and never modifies the daily note
