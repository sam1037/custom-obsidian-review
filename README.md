# Review Later

An Obsidian plugin for reviewing a note again after a set amount of time. You might set one for a big purchase in 3 months ("was it a good decision?") or for a finished project in a month ("revise what I learnt").

The review date is stored in the note itself, so it moves with the note when you rename it, syncs safely, and can't get lost in an old daily note.

```yaml
review: 2027-03-16              # next review
reviewed: [2026-12-17]          # history
```

## Features

- **Set review date…** opens a window with quick picks (`1d` `1w` `1m` `3m` `6m` `1y`) and a text field for things like `45d`, `2w` or `2027-06-01`.
- **Reschedule review…** moves the date without recording a review.
- **Mark note as reviewed** adds today to `reviewed` and clears `review`.
- **Review dashboard**, opened from the ribbon or a command, lists overdue, next 7 days, upcoming, invalid and completed reviews. Tick a row to mark it reviewed, click its due label to reschedule, or right-click it to change its date and memo in the same window as **Review this note…**.
- **Page preview:** hold Cmd/Ctrl and hover a review item's title, in the dashboard or the daily note block, to preview its note, block or heading. This needs the core Page preview plugin, whose settings also let you drop the Cmd/Ctrl key.
- **Daily note block:** add this to your daily note template:
  ````
  ```review
  ```
  ````
  In today's note it lists what's due. In past notes it shows what you reviewed that day, and in future notes it shows what's scheduled.
- **Notifications:** a notice when Obsidian starts and when the day changes, plus a count of due reviews in the status bar.
- **Mobile:** works on mobile.

## Install

**With BRAT:** add this repository in BRAT. Releases are built by GitHub Actions when a version tag is pushed.

**By hand:** run `npm install && npm run build`, then copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/review-later/`.

## Settings

- **Notify when reviews are due:** turns the notice on or off.
- **Daily note format:** the filename format of your daily notes. Leave it empty to use the core Daily Notes setting.
