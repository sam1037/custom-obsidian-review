# 05: Mark reviewed command

**Blocked by:** 03 (Complete and snooze), 04 (Block and heading reviews)

**Status:** resolved

## What to build

A "Mark reviewed" command completes a review of the current note while reading it. It considers the note's open reviews, including its block and heading targets. With one open review it completes it; with several, a picker lists them with the oldest preselected. See spec: Queries (open reviews for a note), Commands.

## Acceptance criteria

- [ ] Open reviews for a note include its block and heading targets, oldest due first
- [ ] With one open review, the command completes it
- [ ] With several, a picker appears with the oldest preselected, and the chosen one is completed
- [ ] The command is unavailable when the current note has no open reviews
