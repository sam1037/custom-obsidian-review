# 02: Natural-language date input

**Blocked by:** None (can start immediately)

**Status:** resolved

## What to build

The date picker accepts short durations, ISO dates and natural language, shows the resolved date live while typing, and clearly rejects bad input. Parsing is pure (no Obsidian `moment`) and uses bundled chrono-node plus the Natural Language Dates rules ported from `nldates-obsidian` 0.6.4. Ambiguous dates resolve to the future. Never call the Natural Language Dates plugin at runtime. See spec: Date input parsing and the NLDates reference behaviour.

## Acceptance criteria

- [ ] `1d`, `2w`, `3m`, `1y`, `45d` resolve from today; month arithmetic clamps to the month's end
- [ ] An exact `YYYY-MM-DD` date is accepted
- [ ] Plain chrono-node phrases work: today, tomorrow, next friday, in 3 weeks, Jan 5 (next future Jan 5), December 25th
- [ ] Ported rules work: this week / next week (locale week start), next month / next year, last day of / end of <month>, mid <month>
- [ ] `0d`, `soon`, impossible dates and past dates are rejected
- [ ] The picker keeps quick picks (1d, 1w, 1m, 3m, 6m, 1y), previews the resolved date live and shows an error for invalid input
- [ ] Tests cover every phrase above against a fixed today
