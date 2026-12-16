# Review Later: notes for agents

Obsidian plugin (TypeScript → `main.js` via esbuild). It schedules notes for review after N days.

## Commands

- `npm run build`: type-check, then bundle into `main.js`.
- `npm run dev`: rebuild on every change.
- `npx eslint src`: lint with `eslint-plugin-obsidianmd`. Its API-version checks follow `minAppVersion` in `manifest.json`.
- To test by hand, copy `main.js`, `manifest.json` and `styles.css` to `<vault>/.obsidian/plugins/review-later/` and reload Obsidian.

## Design decisions (don't undo these without asking)

- **The note's own frontmatter is the source of truth.** `review: YYYY-MM-DD` holds the next review date. `reviewed: [YYYY-MM-DD, …]` holds the history, sorted and without duplicates. There is no central data file. The list is rebuilt from `metadataCache` each time (`src/store.ts`).
- Write frontmatter only through `app.fileManager.processFrontMatter`. When reading, accept any valid YAML form of the dates, because Linter reformats frontmatter.
- Date input accepts relative values (`30d`, `2w`, `3m`, `1y`) or an ISO date (`src/dates.ts`). Don't add a natural-language-dates dependency.
- Reviews are one-shot, and there's no recurrence. Snoozing only overwrites `review`, while "Mark reviewed" adds today's date to `reviewed` and clears `review`.
- The daily-note ```` ```review``` ```` block renders live and never writes into the note.
- The plugin must work on mobile (`isDesktopOnly: false`), so don't use Node or Electron APIs.
- Don't add file-menu (right-click) entries, because the user browses with Notebook Navigator.
