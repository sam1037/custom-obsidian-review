# Review Later: notes for agents

Obsidian plugin (TypeScript → `main.js` via esbuild). It schedules notes, blocks and headings for review on a later date. **The full spec is in `.scratch/review-later-v1/spec.md`; read it before changing behaviour.**

## Commands

- `npm run build`: type-check, then bundle into `main.js`.
- `npm run dev`: rebuild on every change.
- `npm test`: Vitest tests of the review log module. Add Vitest and this script if they aren't set up yet.
- `npx eslint src`: lint with `eslint-plugin-obsidianmd`. Its API-version checks follow `minAppVersion` in `manifest.json`.
- `npm run test-vault`: create the test vault, or reset it to its sample notes. Everything else in it is deleted. Its path is `REVIEW_LATER_TEST_VAULT` in `.env` (copy `.env.example`), or `obsidian-test-vault` in the Documents folder if that's unset.
- `npm run install-vault [-- <vault path>]`: build, copy `main.js`, `manifest.json` and `styles.css` to `<vault>/.obsidian/plugins/review-later/`, and reload the plugin through the Obsidian CLI. The vault defaults to the test vault; any other vault has to be named.

## Trying changes in Obsidian

**Use only the test vault, unless the user asks for another one.** Run `npm run test-vault`, then `npm run install-vault`. Sample dates are relative to the day of the reset, so reset again if they've gone stale.

One-time setup, done by the user: in Obsidian, choose **Open folder as vault**, pick the test vault, and trust its author to allow community plugins.

## Layout

`src/` has one folder per module:

- `src/core/`: the pure review log module (`reviewlog.ts`, `dateInput.ts`) and its Vitest tests. ESLint forbids Obsidian imports here.
- `src/data/`: `store.ts`, which reads and writes the review log file through the vault.
- `src/obsidian/`: the plugin entry (`main.ts`), views, windows, commands and settings.

Keep `scripts/` in plain Node, so the commands also run on Windows.

## Design decisions (don't undo these without asking)

- **Storage is one markdown file in the vault**, `_review_later.md` by default (the path is a setting). There's one review per line:
  `- [ ] [[target]] optional memo due:: YYYY-MM-DD done:: YYYY-MM-DD`
  - A target is a note, a block (`#^id`) or a heading (`#Heading`). Using wikilinks means Obsidian keeps targets correct when notes are renamed.
  - Add new lines at the end. Every change rewrites only its own line, and other lines are preserved byte-for-byte.
  - Duplicates are allowed: a target can have several reviews, including several open ones.
  - A line ticked by hand without `done::` counts as done on its due date.
  - Lines with a bad date or an unresolved link are **invalid**. Show them; never drop them.
  - **No frontmatter storage.** The prototype's `review:` / `reviewed:` properties are gone.
- **The core logic lives in one pure review log module with no Obsidian imports.** It takes the file text, "today" and a link-resolver function, and returns parsed review items, queries (dashboard groups, items for a date, open reviews for a note, text matches for find) and new file text after add, complete, edit (reschedule and/or memo), delete, or undo of a delete. This is the **only test seam**: test its external behaviour only.
- **The Obsidian layer stays thin.** Views, the date-picker window, commands and settings only display the core's answers and pass it actions. Write files only through atomic read-modify-write (`vault.process`). One exception: "Review this block…" adds the `^id` to the note through the open editor, so unsaved typing is kept and Cmd-Z works; the ID is removed again if saving the review fails.
- **Date input:** short durations (`3m`, `45d`), ISO dates, and natural language through **bundled chrono-node**, with the extra rules from the Natural Language Dates plugin ported over (see the spec). **Don't call the Natural Language Dates plugin at runtime.** Ambiguous dates resolve to the future, and past dates are rejected.
- **Completing and rescheduling:** ticking sets `[x]` and writes `done::` with today's date. Rescheduling rewrites `due::` only. Reviews are one-shot; there's no recurrence. Deleting removes the line, with an Undo notice that puts the same line back; there's no confirmation step.
- **Daily-note ```` ```review``` ```` block:** lists the reviews **due on that note's date**, open and done. It doesn't carry overdue reviews forward (the dashboard handles those), it renders live, and it never writes into the note.
- **Dashboard:** a custom view opened as a main-area **tab**, not in the sidebar, styled like TickTick's list.
  - **Find bar:** `showSearch()` on the view, which Obsidian's "Search current file" command calls, and the `document-search-*` / `search-input-container` classes are **undocumented**. If find breaks after an Obsidian update, compare them with Obsidian's own bar first. Don't register a hotkey for it.
- **Import from the old Review plugin:** a button in settings (not a command). It shows "N already imported · M new" and never edits the old daily notes.
- The plugin must work on mobile (`isDesktopOnly: false`), so don't use Node or Electron APIs.
- Don't add file-menu (right-click) entries, because the user browses with Notebook Navigator. Right-clicking a review row opens its edit window; that's fine.

## Agent skills

### Issue tracker

Issues and specs are GitHub issues in this repo, managed with the `gh` CLI. The repo is public, so keep personal details out of them. The v1 spec and tickets stay in `.scratch/review-later-v1/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: [`GLOSSARY.md`](GLOSSARY.md) (use its terms in code and UI) and `docs/adr/` at the repo root, created when needed. See `docs/agents/domain.md`.
