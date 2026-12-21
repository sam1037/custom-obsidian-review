# Review Later v1: spec

Status: ready-for-agent

## Problem Statement

I schedule notes for a second look after a set time: a purchase in 3 months ("was it a good decision?"), or a finished project in a month ("revise what I learnt"). The `review-obsidian` plugin I used for this no longer loads. It was compiled to ES5, and Obsidian 1.15 defines `Plugin` as a modern (ES2015) class, so the plugin crashes at startup. It also had a deeper flaw: it put each review as a static `- [ ] Review: [[note]]` line into the daily note of the review date. If I didn't open that note on that day, the review was lost. 22 of my 55 old reviews are still open this way, some from May 2025. Other review plugins either can't schedule "review in N days" or come with too many unrelated features.

## Solution

**Review Later** is a small Obsidian plugin that keeps every review in one human-readable markdown file in the vault. You set a review on a whole note, a block or a heading with a natural-language date ("next friday", "in 3 months") or a short duration such as `3m`. The plugin shows what's due in three places:
- a TickTick-style dashboard tab, where overdue reviews can't be missed;
- a live box in the daily note;
- a notice and a status-bar count.

Ticking a review records when you did it. Rescheduling moves it to a new date. The old plugin's reviews can be imported from the settings. It installs through BRAT and works on desktop and mobile.

## User Stories

1. As a note-taker, I want to schedule a review of the current note "in 3 months", so that I revisit a decision (for example a laptop purchase) once I have hindsight.
2. As a learner, I want to schedule a review of a finished project note in a month, so that I revise what I learnt before I forget it.
3. As a note-taker, I want to schedule a review of a single block, so that I revisit one specific idea in a long MOC or a daily note without reviewing the whole note.
4. As a note-taker, I want to schedule a review of a heading section, so that I revisit one part of a note, such as "Lessons learnt".
5. As a note-taker, I want quick-pick durations (`1d`, `1w`, `1m`, `3m`, `6m`, `1y`), so that setting a review takes one click.
6. As a note-taker, I want to type a natural-language date ("next friday", "in 3 weeks", "Jan 5"), a short duration (`45d`, `2w`) or an exact date (`2027-06-01`), so that I can type dates the way I think of them.
7. As a note-taker, I want to see the resolved date while I type, so that I know exactly when the review will happen.
8. As a note-taker, I want to be told clearly when my input isn't a valid date or duration, so that I don't set a review I didn't mean.
9. As a note-taker, I want to add an optional memo when scheduling, so that in 3 months I remember what I wanted to check.
10. As a note-taker, I want the plugin to add a block ID to a block that doesn't have one, so that the block can be linked reliably.
11. As a note-taker, I want to schedule several reviews of the same note, including several open at once, so that I can revisit something at more than one point in time.
12. As a note-taker, I want a dashboard listing overdue, next 7 days, upcoming, invalid and completed reviews, so that I see everything in one place.
13. As a note-taker, I want the dashboard to open as a normal tab, so that it has enough room. The sidebar is too narrow.
14. As a note-taker, I want overdue reviews to stay in the dashboard until I deal with them, so that I can't miss a review the way I did with the old plugin.
15. As a note-taker, I want to tick a review's checkbox in the dashboard to mark it done, so that finishing a review takes one click.
16. As a note-taker, I want to click a review's due label to reschedule it, so that I can postpone a review without pretending I did it.
17. As a note-taker, I want due labels like "Today", "Tomorrow", "3 Days Left" and "5 Days Overdue", so that I see urgency at a glance.
18. As a note-taker, I want overdue items highlighted in red and invalid ones in orange, so that problems stand out.
19. As a note-taker, I want each row to show the note's folder, so that I can tell similar note names apart.
20. As a note-taker, I want empty sections hidden and sections collapsible, so that the dashboard stays tidy.
21. As a note-taker, I want clicking a review's title to open the note, block or heading (Cmd/Ctrl-click for a new tab), so that I can start reviewing immediately.
22. As a note-taker, I want a review box in my daily note that lists the reviews due on that note's date, done or not, so that my daily note shows that day's review agenda.
23. As a note-taker, I want a past daily note's box to keep showing that day's reviews as done once I tick them, so that old daily notes stay an accurate record.
24. As a note-taker, I want the daily-note box to be drawn live and never written into the note, so that it can't go stale or clutter the note.
25. As a note-taker, I want a notice when Obsidian starts and there are reviews due, so that I'm reminded without opening anything.
26. As a note-taker, I want the notice to appear again when the date changes while Obsidian stays open, so that a long-running session doesn't hide new reviews.
27. As a note-taker, I want clicking the notice to open the dashboard, so that I can act on it right away.
28. As a note-taker, I want a status-bar count of due reviews, so that I always know how many are waiting.
29. As a note-taker, I want to turn the notices off in settings, so that I can opt out if they get annoying.
30. As a note-taker, I want a "Mark reviewed" command for the current note, so that I can finish a review while I'm reading the note.
31. As a note-taker, I want "Mark reviewed" to let me pick when the note has several open reviews, with the oldest preselected, so that I complete the right one.
32. As a note-taker, I want reviews stored in one markdown file I can read and edit, so that I can fix or bulk-change them by hand.
33. As a note-taker, I want to choose where that file lives (default `_review_later.md`), so that it fits my vault layout.
34. As a note-taker, I want renaming or moving a reviewed note to keep its reviews working, so that reorganising my vault doesn't break anything.
35. As a note-taker, I want ticking a checkbox directly in the review file to count as done, so that editing the file by hand works as expected.
36. As a note-taker, I want reviews whose link no longer resolves, or whose date can't be read, to appear in an "Invalid" section, so that a broken review is never silently dropped.
37. As a migrating user, I want to import my old `review-obsidian` reviews from the settings, so that my 22 open and 33 done reviews carry over.
38. As a migrating user, I want the import to show "N already imported · M new" before it writes anything, so that I can run it safely more than once.
39. As a migrating user, I want the import to leave my old daily-note lines untouched, so that nothing in 600+ daily notes is rewritten.
40. As a mobile user, I want the plugin to work on my phone through Sync, so that I can review wherever I'm reading.
41. As a user, I want to install and update the plugin through BRAT, so that I don't copy files around by hand.
42. As a note-taker, I want to delete a review item I set by mistake or for testing, with a short chance to undo it, so that the dashboard only shows reviews I mean.
43. As a note-taker, I want Cmd/Ctrl-hovering a review item's title to show Obsidian's page preview of its note, block or heading, so that I can glance at the content without leaving the list.
44. As a note-taker, I want Cmd/Ctrl+F in the dashboard to find text the way it does in a note, so that I can reach one review item in a long list.

## Implementation Decisions

**Storage: one review log file**
- All review data lives in a single markdown file in the vault. Its path is a setting, defaulting to `_review_later.md` in the vault root. The plugin creates it on first use.
- This replaces the prototype's per-note frontmatter (`review:` / `reviewed:`). Frontmatter support is removed entirely, and the user cleans up the one leftover test property by hand.
- **Why this file format:** each review's target is stored as a `[[wikilink]]`, so Obsidian's built-in link updating keeps reviews correct when notes are renamed or moved. A plain-text plugin data file couldn't do that. Frontmatter couldn't hold block or heading targets with due/done pairs without nested YAML, which the Properties panel can't edit and Linter mangles.
- Line format (from the prototype design discussion):
  ```
  %% Managed by Review Later. You can edit by hand: one review per line. %%
  - [ ] [[lighthouse]] due:: 2025-05-23
  - [ ] [[New laptop]] was it worth it? due:: 2027-03-15
  - [x] [[reading MOC#^a1b2c3d]] due:: 2025-06-02 done:: 2025-06-02
  - [ ] [[website project#Lessons learnt]] due:: 2027-01-17
  ```
  - Target kinds: whole note, block (`#^id`), heading (`#Heading`).
  - Optional free text between the link and `due::` is the memo.
  - `due::` and `done::` are inline fields with ISO dates.
- New reviews are added at the end of the file, and every change rewrites only the one line it concerns, which keeps sync merges clean. Sorting is done at display time.
- Duplicates are allowed, so a target can have any number of reviews, open or done.
- A line ticked by hand without `done::` counts as done on its due date.
- A line is **invalid** if its due date is missing or unreadable, or its link doesn't resolve. Invalid lines appear in an Invalid section and are never dropped.
- Writes go through Obsidian's atomic read-modify-write on the file, never through direct editor changes.
- Expected size is at most about 1,000 lines a year. Re-parsing the whole file on each change is fine.

**Review log module (the core)**
- A pure module with no Obsidian imports. It takes the review file's text plus "today", and a link-resolver function so it can mark unresolved links invalid.
- Reading:
  - parses entries, each with its line identity, target, target kind, memo, due, done, open/done state, and an invalid reason;
  - preserves every non-review line exactly.
- Queries:
  - **dashboard groups:** overdue (due < today), next 7 days (today ≤ due ≤ today + 6), upcoming (due ≥ today + 7), invalid, completed. Open items sort by due date ascending, completed by done date descending.
  - **items for a date:** the open and done items whose due date equals that date. Overdue items are **not** carried forward; the dashboard handles overdue.
  - **open reviews for a note:** includes the note's block and heading targets, with the oldest due first.
  - due and overdue counts;
  - **text matches:** every position of a phrase in a text, ignoring case, for the dashboard's find bar.
- Changes, each returning the new file text:
  - add (append at end, creating the header if the file is empty);
  - complete (`[x]` plus `done::` today);
  - delete a review item: remove its line, leaving every other line byte-for-byte, and return the deleted line with its position; undo puts that exact line back at the same position, or at the end if the file no longer reaches that far;
  - edit a review item: reschedule (rewrite `due::` only; works on invalid lines too, which gives them a valid date) and/or replace the memo (only the text between the link and the fields; empty text removes it), in one change. Memo text is kept to one line, and `due::`/`done::` inside it are softened to one colon so they can't read as fields.
- Date input parsing, tried in this order:
  1. short duration `<n>d|w|m|y`, counted from today; month arithmetic clamps to the month's end;
  2. an exact `YYYY-MM-DD` date;
  3. natural language via the bundled **chrono-node** library, relative to today, with future dates preferred for ambiguous input such as "Jan 5";
  - anything else is rejected, including `0d`, impossible dates and dates in the past.
- **Reference behaviour: the Natural Language Dates plugin (`nldates-obsidian` 0.6.4).** That plugin is itself chrono-node plus a few extra rules, and Review Later must accept the same phrases:
  - plain chrono-node phrases: "today", "tomorrow", "next friday", "in 3 weeks", "Jan 5", "December 25th";
  - "this week" / "next week": the start of this or next week, using the locale's week start;
  - "next month" / "next year": parsed relative to the start of the current month or year;
  - "last day of <month>" / "end of <month>": that month's last day;
  - "mid <month>": the 15th of that month.
  - Natural Language Dates also handles times of day; Review Later only cares about the date.
- **Why bundle chrono-node and port those rules,** rather than call the Natural Language Dates plugin at runtime the way `review-obsidian` did:
  - no plugin dependency; the old plugin refused to work when NLDates was missing or disabled;
  - no reliance on another plugin's unofficial `parseDate` API;
  - testable without Obsidian, and works on mobile.
  - Cost: roughly 100–200 KB in `main.js`, which is the same chrono code NLDates already ships.
- Import planning: given each daily note's date and text:
  - finds `- [ ] Review: [[X]]` and `- [x] Review: [[X]]` lines; open ones become reviews due on that date, ticked ones become done with done = due;
  - returns the lines to add, plus counts of already imported (same target and due date) vs new.

**Obsidian layer (thin; displays the core's answers and passes it actions)**
- Commands:
  - **Review this note…**, **Review this block…** (the line under the cursor) and **Review this heading…** (the nearest heading above the cursor);
  - **Mark reviewed**, with a picker when there are several open reviews and the oldest preselected;
  - **Open review dashboard**.
  - No file-menu (right-click on a file) entries; the user browses with Notebook Navigator. Right-clicking a review row opens its edit window (see Dashboard).
- "Review this block…" adds a random block ID (`^xxxxxxx`) to the line if it has none.
- The date-picker window offers quick picks (`1d`, `1w`, `1m`, `3m`, `6m`, `1y`), a text field with a live preview of the resolved date, and an optional memo field. A quick pick fills the text field and doesn't save; **Set** (or Enter) saves.
- Dashboard: a custom view opened as a main-area tab, styled after TickTick's list.
  - Sections have a chevron, a title and a count; they collapse, and empty ones are hidden.
  - Rows: a rounded checkbox (tick = complete, the same grey for every section), the title link, the folder name in grey and a relative due label. The label is blue normally, red when overdue and orange when invalid; clicking it reschedules.
  - Completed rows show a ticked box, a greyed title and "N Days Ago · k×".
  - Clicking a title opens its target in the dashboard's own tab, like a browser link, so Back returns to the dashboard; Cmd/Ctrl-click opens it in a new tab.
  - Cmd/Ctrl-hovering a title shows Obsidian's native page preview of its note, block or heading, on open and completed rows, here and in the daily-note block. It goes through the core Page preview plugin, not a custom popover: the plugin registers as a hover source (Cmd/Ctrl required by default, which the user can change in Page preview's settings) and triggers `hover-link`. A link that doesn't resolve shows no preview; an item that is invalid only because of its date still does.
  - **Find** (Cmd/Ctrl+F) opens a bar like Obsidian's own find-in-note bar above the list: input, "1 / 3" count, previous, next, close.
    - The view has a `showSearch()` method, which Obsidian's "Search current file" command calls. The plugin registers no hotkey, so the user's own hotkey works, and on mobile the command palette does.
    - It searches each row's target label, memo and folder name for the exact phrase, ignoring case. All rows stay visible; every match is highlighted, and the current one is outlined and scrolled into view. A shortened title, memo or folder unfolds while it holds the current match.
    - Enter, F3 or Cmd/Ctrl+G goes to the next match, with Shift to the previous one, wrapping around at the ends. Typing goes to the first match. Esc or ✕ closes the bar and clears the highlights.
    - Matches in a collapsed section, such as Completed, count too; going to one opens the section.
    - The bar, its text and its focus survive a redraw of the dashboard, which also keeps each section open or collapsed as it was and doesn't scroll. The current match keeps its position in the count, so after ticking its row the outline moves on to the next match.
  - Right-clicking an open or invalid row (long-press on Android) opens the same window as **Review this note…**, starting from the item's due date (empty if it has none) and memo; **Set** saves both in one write. The item's own due date is accepted even when it's past, so an overdue item's memo can change alone. Right-clicking a completed row, including a ticked one that is invalid, opens a memo-only window headed "Reviewed Mon, Dec 15, 2026". iOS has no long-press, so there the due label is the way to reschedule.
  - Both edit windows have a red bin + **Delete** button on the far left of the footer, away from Set/Save; it never shows when creating a review item. One click deletes and closes the window, then a notice "Deleted “X”" offers **Undo** for 8 seconds. There's no confirmation step, because undo covers a slip.
  - In these windows each field selects its whole value the first time it gets focus, so typing replaces it. The date preview reads "Fri, Dec 20, 2026 (2 Days Left)".
- The ```` ```review``` ```` code block for the daily-note template:
  - takes the note's date from its filename, using the core Daily Notes format, with an override setting;
  - lists that date's items using the same rows;
  - redraws live whenever the review file changes;
  - never writes into the note.
- Notifications: a notice on layout-ready and on day rollover (checked every 10 minutes) when there are reviews due, overdue or invalid. Clicking it opens the dashboard. There's also a status-bar count, and a setting turns the notices off.
- Settings: the review file path, the notices toggle, the daily-note format override, and an **Import from Review plugin** button that shows the counts and asks for confirmation before writing.
- Mobile: no Node or Electron APIs (`isDesktopOnly: false`).
- Minimum Obsidian version: 1.7.2.
- Distribution: a public GitHub repo. A GitHub Actions workflow builds a release on each version tag for BRAT.

## Testing Decisions

- **One seam: the review log module.** Tests feed it file text, "today" and a stub link resolver, then check only its external behaviour: query results and the resulting file text. They never check internal helpers or data structures, so the internals can be refactored freely.
- A good test reads like a behaviour: given this file and this date, this item is overdue; after completing line 0, the file is exactly this text.
- Behaviours to cover:
  1. An open line yields its target, kind, due date and memo; a done line yields both dates.
  2. A hand-ticked line without `done::` counts as done on its due date.
  3. A missing or bad due date, or an unresolved link, makes a line invalid with a reason.
  4. Non-review lines (header, blank lines, free text) are ignored and preserved byte-for-byte by every change.
  5. Dashboard grouping and sort order relative to today.
  6. Items for a date return only items due on that date, open and done, with no overdue carry-over.
  7. Open reviews for a note include its block and heading targets, oldest first.
  8. Due and overdue counts.
  9. Add appends at the end, creates the header in an empty file, and allows duplicates.
  10. Complete sets `[x]` and `done::` to today, changing only that line.
  11. Rescheduling changes only `due::`, keeping the memo and the link; rescheduling an invalid line repairs it.
  11a. Deleting a review item removes only its line; it refuses with the file unchanged when the line no longer holds that item; undo restores the file exactly, or adds the line at the end when the file has shrunk below its position.
  11b. Editing a review item changes the date and the memo in one change; the memo edit changes only the text between the link and the fields; empty text removes it, and line breaks collapse to spaces.
  12. Date input: `1d`, `2w`, `3m`, `1y` with month-end clamping; ISO accepted; natural language relative to a fixed today, covering every reference phrase listed under Implementation Decisions (including "Jan 5" resolving to the next future Jan 5, "end of February", "mid March" and "next week"); `0d`, `soon`, impossible dates and past dates rejected.
  13. Import converts open and ticked old lines (including block links) into reviews due on their daily note's date.
  14. Import reports already-imported vs new, and a second run adds nothing.
  15. Finding text returns every position of the exact phrase, ignoring case; an empty phrase matches nothing.
- Not covered by automated tests (checked by hand in Obsidian): views, the date-picker window, commands, block-ID insertion, page previews, the find bar, settings, notices.
- Tooling: Vitest as a dev dependency, plus an `npm test` script. Date maths in the core must work without Obsidian's built-in `moment`.
- Prior art: none. The repo has no tests yet; these are the first.

## Out of Scope

- Recurring reviews ("every 3 months"): reviews are one-shot, and you can add a new review after finishing one.
- Frontmatter-based reviews, including reading the prototype's `review:` / `reviewed:` properties.
- Carrying overdue items into today's daily-note box. Overdue lives in the dashboard.
- Recording when a review was created (`created::`).
- Right-click file-menu entries.
- Rewriting or removing the old plugin's lines in daily notes.
- OS-level notifications.
- Showing a preview of the reviewed content under each row: see Further Notes.

## Further Notes

- **Open:** a grey preview line under each row (the memo, or a block's text) is wanted for the memo. Whether to also show block content is decided after the user sees it in the dashboard.
- **Known limitation:** renaming a *heading* can break a heading-target link, which Obsidian doesn't reliably update. That review then shows as Invalid. Block IDs are stable.
- **Migration facts** from the user's vault:
  - 55 old reviews: 22 open, 33 done, 20 of them block targets, 0 heading targets;
  - old line format `- [ ] Review: [[X]]` under `## Misc`;
  - daily notes in the vault root, named `DD-MM-YY`.
- **For the user, not the plugin:** uninstall `review-obsidian` (it can't load on Obsidian 1.15.1), but keep `nldates-obsidian`.
- The prototype in the repo already has the dashboard style, the date picker, notices and the daily-note block. Its storage layer must be replaced by the review log module.
