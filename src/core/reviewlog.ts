/**
 * The review log: one markdown file, one review per line.
 *
 *   - [ ] [[target]] optional memo due:: YYYY-MM-DD done:: YYYY-MM-DD
 *
 * Pure module (no Obsidian imports): it parses the file text, answers queries,
 * and returns new file text for changes. Every change rewrites only its own line.
 * It is also the public surface for date-input parsing (see dateInput.ts) and for
 * planning an import from the old Review plugin.
 */

import { isIsoDate } from "./dateInput";

export { parseDateInput } from "./dateInput";
export type { DateInputOptions, DateInputResult } from "./dateInput";

export const HEADER = "%% Managed by Review Later. You can edit by hand: one review per line. %%";

export type TargetKind = "note" | "block" | "heading";

export interface ReviewItem {
	/** 0-based line number in the file; identifies the item for changes. */
	line: number;
	/** Link target without alias, e.g. "note", "note#^abc", "note#Heading". Empty if the line has no link. */
	target: string;
	kind: TargetKind;
	memo: string;
	/** ISO date, or null when missing or unreadable. */
	due: string | null;
	/** ISO date when done; a hand-ticked line without done:: counts as done on its due date. */
	done: string | null;
	isDone: boolean;
	/** Why the line can't be scheduled, or null when it's valid. */
	invalid: string | null;
}

/** Answers whether a link target (as written in the log) points at something that exists. */
export type LinkResolver = (target: string) => boolean;

const TASK = /^\s*[-*+] \[([^\]])\]\s?(.*)$/;
const LINK = /\[\[([^\]]*)\]\]/;
const FIELD = /(?:^|\s)(due|done)::\s*(\S*)/g;

function kindOf(target: string): TargetKind {
	const hash = target.indexOf("#");
	if (hash < 0) return "note";
	return target.startsWith("^", hash + 1) ? "block" : "heading";
}

function parseLine(text: string, line: number, resolve: LinkResolver): ReviewItem | null {
	const task = TASK.exec(text.replace(/\r$/, ""));
	if (!task) return null;
	const isDone = (task[1] ?? " ").toLowerCase() === "x";
	const body = task[2] ?? "";

	const fields: Record<string, string> = {};
	for (const f of body.matchAll(FIELD)) if (f[1] && !(f[1] in fields)) fields[f[1]] = f[2] ?? "";
	const firstField = body.search(/(?:^|\s)(?:due|done)::/);
	const beforeFields = firstField < 0 ? body : body.slice(0, firstField);

	const link = LINK.exec(beforeFields);
	const target = (link?.[1] ?? "").split("|")[0]?.trim() ?? "";
	const memo = link ? beforeFields.slice(link.index + link[0].length).trim() : "";

	const rawDue = fields.due;
	const due = rawDue !== undefined && isIsoDate(rawDue) ? rawDue : null;
	const rawDone = fields.done;
	const doneOk = rawDone !== undefined && isIsoDate(rawDone);
	const done = isDone ? (doneOk ? rawDone : rawDone === undefined ? due : null) : null;

	let invalid: string | null = null;
	if (!target) invalid = "No [[link]] to review";
	else if (rawDue === undefined || rawDue === "") invalid = "Missing due:: date";
	else if (!due) invalid = `Unreadable due date: ${rawDue}`;
	else if (isDone && rawDone !== undefined && !doneOk) invalid = `Unreadable done date: ${rawDone}`;
	else if (!resolve(target)) invalid = `Link doesn't resolve: ${target}`;

	return { line, target, kind: kindOf(target), memo, due, done, isDone, invalid };
}

/** Parse every review line in the file. Non-review lines are skipped (and left untouched by changes). */
export function parseReviewLog(text: string, resolve: LinkResolver): ReviewItem[] {
	const items: ReviewItem[] = [];
	text.split("\n").forEach((l, i) => {
		const e = parseLine(l, i, resolve);
		if (e) items.push(e);
	});
	return items;
}

/** Where a review item stands relative to today. Drives row colours, notices and the status bar; the dashboard sections come from dashboardGroups. */
export type ReviewStatus = "overdue" | "dueToday" | "dueLater" | "invalid" | "completed";

/** Classify one review relative to today. */
export function statusOf(item: ReviewItem, today: string): ReviewStatus {
	if (item.invalid || !item.due) return "invalid";
	if (item.isDone) return "completed";
	if (item.due < today) return "overdue";
	return item.due === today ? "dueToday" : "dueLater";
}

/** Dashboard sections: overdue, due today through six days from now, due later, invalid, and done. */
export interface DashboardGroups {
	overdue: ReviewItem[];
	next7Days: ReviewItem[];
	upcoming: ReviewItem[];
	invalid: ReviewItem[];
	completed: ReviewItem[];
}

/** The ISO date `n` days after `date`. */
function addDaysIso(date: string, n: number): string {
	const [y, m, d] = date.split("-").map(Number);
	return new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, (d ?? 1) + n)).toISOString().slice(0, 10);
}

const byDueAsc = (a: ReviewItem, b: ReviewItem) => (a.due ?? "").localeCompare(b.due ?? "") || a.line - b.line;
const byDoneDesc = (a: ReviewItem, b: ReviewItem) => (b.done ?? "").localeCompare(a.done ?? "") || a.line - b.line;

/** Group review items for the dashboard relative to today. Open items sort by due ascending, completed by done descending. */
export function dashboardGroups(items: ReviewItem[], today: string): DashboardGroups {
	const g: DashboardGroups = { overdue: [], next7Days: [], upcoming: [], invalid: [], completed: [] };
	const weekEnd = addDaysIso(today, 6);
	for (const e of items) {
		const status = statusOf(e, today);
		if (status === "dueToday" || status === "dueLater") (e.due! <= weekEnd ? g.next7Days : g.upcoming).push(e);
		else g[status].push(e);
	}
	g.overdue.sort(byDueAsc);
	g.next7Days.sort(byDueAsc);
	g.upcoming.sort(byDueAsc);
	g.completed.sort(byDoneDesc);
	return g;
}

/** How many done reviews `target` has in all: the "k×" on completed rows. */
export function timesReviewed(items: ReviewItem[], target: string): number {
	return items.filter((e) => e.isDone && e.target === target).length;
}

/** The target as shown to the user: "note", "note › Heading" or "note › ^block". */
export function targetLabel(target: string): string {
	const hash = target.indexOf("#");
	const path = hash < 0 ? target : target.slice(0, hash);
	const sub = hash < 0 ? "" : target.slice(hash + 1);
	const name = (path.split("/").pop() ?? "").replace(/\.md$/, "") || target;
	return sub ? `${name} › ${sub}` : name;
}

/** Where a match sits in the searched text: from `start` up to, not including, `end`. */
export interface TextMatch {
	start: number;
	end: number;
}

/** Every place `query` occurs in `text`, ignoring case, in order and without overlaps. Used by the dashboard's find bar. */
export function findMatches(text: string, query: string): TextMatch[] {
	if (!query) return [];
	// A regex rather than lower-casing both: "İ" gets longer in lower case, which would shift every later position.
	const phrase = new RegExp(query.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&"), "giu");
	return [...text.matchAll(phrase)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
}

export interface ReviewCounts {
	dueToday: number;
	overdue: number;
	/** Due today plus overdue: the status-bar count. */
	due: number;
	invalid: number;
}

/** Counts for the startup/day-rollover notice and the status bar. */
export function reviewCounts(items: ReviewItem[], today: string): ReviewCounts {
	const n = (status: ReviewStatus) => items.filter((e) => statusOf(e, today) === status).length;
	const dueToday = n("dueToday");
	const overdue = n("overdue");
	return { dueToday, overdue, due: dueToday + overdue, invalid: n("invalid") };
}

/** Open and done items due on the given date. Overdue items are not carried forward. */
export function itemsForDate(items: ReviewItem[], date: string): ReviewItem[] {
	return items.filter((e) => e.due === date);
}

/**
 * Open reviews of one note, including its block and heading targets, oldest due first.
 * `isNote` gets each target's link path (no `#subpath`) and answers whether it opens that note.
 * Done reviews and invalid lines are left out.
 */
export function openReviewsForNote(items: ReviewItem[], isNote: (linkpath: string) => boolean): ReviewItem[] {
	return items
		.filter((e) => !e.isDone && !e.invalid && e.due && isNote(e.target.split("#")[0] ?? ""))
		.sort(byDueAsc);
}

export interface NewReview {
	target: string;
	due: string;
	memo?: string;
}

/** Append whole lines at the end of the file, creating the header if the file is empty. */
function appendLines(text: string, lines: string[]): string {
	const block = lines.map((l) => `${l}\n`).join("");
	if (text.trim() === "") return `${HEADER}\n${block}`;
	return `${text}${text.endsWith("\n") ? "" : "\n"}${block}`;
}

/** Append a review line at the end of the file, creating the header if the file is empty. */
export function addReview(text: string, review: NewReview): string {
	const memo = cleanMemo(review.memo ?? "");
	return appendLines(text, [`- [ ] [[${review.target}]]${memo ? ` ${memo}` : ""} due:: ${review.due}`]);
}

/** Apply `change` to one review line, keeping its line ending. Other lines, and non-review lines, are left as they are. */
function rewriteLine(text: string, line: number, change: (body: string) => string): string {
	const lines = text.split("\n");
	const raw = lines[line];
	if (raw === undefined) return text;
	const cr = raw.endsWith("\r") ? "\r" : "";
	const content = cr ? raw.slice(0, -1) : raw;
	if (!TASK.test(content)) return text;
	lines[line] = change(content) + cr;
	return lines.join("\n");
}

/** Set a field's value in place, or append it at the end of the line if it's missing. */
function setField(content: string, name: "due" | "done", value: string): string {
	const field = new RegExp(`(^|\\s)${name}::[ \\t]*\\S*`);
	if (field.test(content)) return content.replace(field, `$1${name}:: ${value}`);
	return `${content.trimEnd()} ${name}:: ${value}`;
}

/** Identifies a review as last read: a change applies only while its line still holds this review. */
export type ReviewRef = Pick<ReviewItem, "line" | "target" | "due" | "isDone">;

/**
 * New file text after a change. On error the text is unchanged:
 * "changed" when the line no longer holds that review (the file was edited since it was read),
 * "noDue" when the review has no readable due date to complete.
 */
export interface ChangeResult {
	text: string;
	error: "changed" | "noDue" | null;
}

/** The item on `ref.line` now, if it is still the same review (same target, due date and done state). */
function stillThere(text: string, ref: ReviewRef): ReviewItem | null {
	const current = parseLine(text.split("\n")[ref.line] ?? "", ref.line, () => true);
	const same = current && current.target === ref.target && current.due === ref.due && current.isDone === ref.isDone;
	return same ? current : null;
}

/** Mark a review done: tick it and set done:: to today. Refuses a review without a readable due date. */
export function completeReview(text: string, ref: ReviewRef, today: string): ChangeResult {
	const current = stillThere(text, ref);
	if (!current) return { text, error: "changed" };
	if (!current.due) return { text, error: "noDue" };
	return { text: rewriteLine(text, ref.line, (c) => setField(c.replace(/\[[^\]]\]/, "[x]"), "done", today)), error: null };
}

/** Memo text as written to a line: one line, single spaces, and "due::"/"done::" softened to one colon so they can't read as fields. */
function cleanMemo(memo: string): string {
	return memo
		.replace(/\s+/g, " ")
		.replace(/(due|done)::/g, "$1:")
		.trim();
}

/** A line with its memo (the text between the link and the fields) replaced; empty text removes it. */
function withMemo(content: string, memo: string): string {
	const link = LINK.exec(content);
	if (!link) return content;
	const head = content.slice(0, link.index + link[0].length);
	const firstField = content.search(/(?:^|\s)(?:due|done)::/);
	const fields = firstField < 0 ? "" : content.slice(firstField).trim();
	return [head, cleanMemo(memo), fields].filter(Boolean).join(" ");
}

export interface ReviewItemChanges {
	/** New due date (reschedule); also gives an invalid line a valid date. */
	due?: string;
	/** New memo; empty text removes it. */
	memo?: string;
}

/** Reschedule and/or replace the memo of one review item in a single change. Other lines are untouched. */
export function editReviewItem(text: string, ref: ReviewRef, changes: ReviewItemChanges): ChangeResult {
	if (!stillThere(text, ref)) return { text, error: "changed" };
	return {
		text: rewriteLine(text, ref.line, (c) => {
			let out = changes.memo === undefined ? c : withMemo(c, changes.memo);
			if (changes.due !== undefined) out = setField(out, "due", changes.due);
			return out;
		}),
		error: null,
	};
}

/** A deleted line exactly as it was, and where it was, so undo can put it back. */
export interface DeletedLine {
	line: number;
	text: string;
}

/** New file text after a delete, with the deleted line for undo; "changed" (text unchanged) when the line no longer holds that review. */
export type DeleteResult = { text: string; error: null; deleted: DeletedLine } | { text: string; error: "changed" };

/** Delete a review item: remove its line. Other lines are untouched. */
export function deleteReviewItem(text: string, ref: ReviewRef): DeleteResult {
	if (!stillThere(text, ref)) return { text, error: "changed" };
	const lines = text.split("\n");
	const [removed] = lines.splice(ref.line, 1);
	return { text: lines.join("\n"), error: null, deleted: { line: ref.line, text: removed ?? "" } };
}

/** Undo a delete: put the line back where it was, or at the end if the file no longer reaches that far. */
export function restoreDeleted(text: string, deleted: DeletedLine): string {
	const lines = text.split("\n");
	// A final "" is the text after the last newline, not a line of its own.
	const lineCount = lines.at(-1) === "" ? lines.length - 1 : lines.length;
	if (text === "") return `${deleted.text}\n`;
	if (deleted.line > lineCount) return appendLines(text, [deleted.text]);
	lines.splice(deleted.line, 0, deleted.text);
	return lines.join("\n");
}

// ---------- import from the old Review plugin ----------
// The old plugin wrote `- [ ] Review: [[X]]` lines into the daily note of the review date.
// Open lines become reviews due on that date; ticked lines become done reviews with done = due.
// Daily notes are only read, never changed.

export interface DailyNote {
	/** The daily note's date, YYYY-MM-DD. */
	date: string;
	text: string;
}

export interface ImportPlan {
	/** Old reviews already in the log (same target and due date). */
	alreadyImported: number;
	/** Old reviews that the import adds. */
	newCount: number;
	/** The review log text after the import; equal to the input when nothing is new. */
	text: string;
}

const OLD_LINE = /^\s*[-*+] \[([ xX])\] Review: \[\[([^\]]+)\]\]/;

/** Plan importing old reviews from the given daily notes into the review log text. */
export function planImport(logText: string, notes: DailyNote[]): ImportPlan {
	const inLog = new Set(parseReviewLog(logText, () => true).map((e) => `${e.target}\n${e.due ?? ""}`));
	/** Old reviews met earlier in this run; a repeat is skipped and not counted again. */
	const seen = new Set<string>();
	const lines: string[] = [];
	let alreadyImported = 0;

	for (const note of notes) {
		for (const raw of note.text.split("\n")) {
			const m = OLD_LINE.exec(raw);
			const target = m?.[2]?.split("|")[0]?.trim();
			if (!m || !target) continue;
			const key = `${target}\n${note.date}`;
			if (seen.has(key)) continue;
			seen.add(key);
			if (inLog.has(key)) {
				alreadyImported++;
				continue;
			}
			const ticked = m[1] !== " ";
			lines.push(`- [${ticked ? "x" : " "}] [[${target}]] due:: ${note.date}${ticked ? ` done:: ${note.date}` : ""}`);
		}
	}

	if (!lines.length) return { alreadyImported, newCount: 0, text: logText };
	return { alreadyImported, newCount: lines.length, text: appendLines(logText, lines) };
}
