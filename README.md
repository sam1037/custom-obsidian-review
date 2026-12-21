# Review Later

An Obsidian plugin for taking a second look at a note, block or heading on a later date. You might schedule one for a big purchase in 3 months ("was it a good decision?") or for a finished project in a month ("revise what I learnt").

All your review items live in one Markdown file in your vault, `_review_later.md` by default. You can read it and edit it by hand, one review item per line:

```markdown
- [ ] [[New laptop]] was it worth it? due:: 2027-03-15
- [ ] [[Website project#Lessons learnt]] due:: 2027-01-17
- [x] [[Reading notes#^a1b2c3d]] due:: 2026-06-02 done:: 2026-06-03
```

If you tick a line by hand without adding `done::`, it counts as done on its due date.

Targets are ordinary links, so Obsidian can keep them correct when you rename or move a note. Renaming a heading can still break the link to it. If a link no longer resolves or a date can't be read, the item is listed as invalid rather than dropped.

## Commands

- **Review this note…**, **Review this block…** and **Review this heading…** schedule a review item. Choose a quick pick (`1d` `1w` `1m` `3m` `6m` `1y`) or type a date such as `45d`, `next friday`, `mid march` or `2027-06-01`, add a memo if you like, then press **Set**. If a block has no ID, the plugin adds one to the note.
- **Mark reviewed** completes the current note's open review item, or asks which one if there are several.
- **Open review dashboard** opens the dashboard. The ribbon icon and the status bar count do too.

## Features

- **Review dashboard:** a tab listing overdue, next 7 days, upcoming, invalid and completed review items.
  - Tick a row to mark it reviewed.
  - Click its title to open the note, block or heading (Cmd/Ctrl-click for a new tab).
  - Click its due label to reschedule it.
  - Right-click it to change its date and memo, or to delete it. Deleting can be undone for 8 seconds. On a completed row, you can change only the memo or delete it.
  - Press Cmd/Ctrl+F to find text in titles, memos and folder names, as you would in a note. Enter goes to the next match and Shift+Enter to the previous one. On mobile, run Obsidian's **Search current file** command from the command palette.
  - On Android, long-press instead of right-clicking. iOS has no equivalent, so there you can reschedule from the due label, but change a memo or delete an item only by editing the review file.
- **Daily note block:** add this to your daily note template:
  ````
  ```review
  ```
  ````
  It lists the review items due on that note's date, open and done, with the same rows as the dashboard. The date comes from the note's filename; if that isn't a date, the block uses today. Overdue items from earlier days stay in the dashboard. The list is live, and nothing is written into the note.
- **Page preview:** hold Cmd/Ctrl and hover a review item's title, in the dashboard or the daily note block, to preview its note, block or heading. This needs the core Page preview plugin, whose settings also let you drop the Cmd/Ctrl key.
- **Notifications:** a notice when Obsidian starts and when the day changes, if any review items are due, overdue or invalid. On desktop, the status bar shows how many are due today or overdue.
- **Mobile:** works on Android and iOS.

Review items are one-shot: there are no recurring ones, but a target can have as many review items as you like.

## Install

**With BRAT:** add this repository in BRAT.

**By hand:** run `npm install && npm run build`, then copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/review-later/`.

Needs Obsidian 1.7.2 or later.

## Settings

- **Review file:** where your review items are stored. The file is created on first use.
- **Notify when review items are due:** turns the notice on or off.
- **Daily note format:** the filename format of your daily notes, used by the daily note block and the import. Leave it empty to use the core Daily Notes setting.
- **Import from Review plugin:** adds the `Review: [[…]]` lines that the old `review-obsidian` plugin wrote into your daily notes. It shows how many are new and asks before writing, and it never changes your daily notes.
