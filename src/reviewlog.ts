/**
 * The review log: one markdown file, one review per line.
 *
 *   - [ ] [[target]] optional why due:: YYYY-MM-DD done:: YYYY-MM-DD
 *
 * Pure module (no Obsidian imports): it parses the file text, answers queries,
 * and returns new file text for changes. Every change rewrites only its own line.
 */

export const HEADER = "%% Managed by Review Later. You can edit by hand: one review per line. %%";

export type TargetKind = "note" | "block" | "heading";

export interface ReviewEntry {
	/** 0-based line number in the file; identifies the entry for changes. */
	line: number;
	/** Link target without alias, e.g. "note", "note#^abc", "note#Heading". Empty if the line has no link. */
	target: string;
	kind: TargetKind;
	why: string;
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

function isIsoDate(s: string): boolean {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
	if (!m) return false;
	const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
	const date = new Date(Date.UTC(y, mo - 1, d));
	return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

function kindOf(target: string): TargetKind {
	const hash = target.indexOf("#");
	if (hash < 0) return "note";
	return target.startsWith("^", hash + 1) ? "block" : "heading";
}

function parseLine(text: string, line: number, resolve: LinkResolver): ReviewEntry | null {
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
	const why = link ? beforeFields.slice(link.index + link[0].length).trim() : "";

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

	return { line, target, kind: kindOf(target), why, due, done, isDone, invalid };
}

/** Parse every review line in the file. Non-review lines are skipped (and left untouched by changes). */
export function parseReviewLog(text: string, resolve: LinkResolver): ReviewEntry[] {
	const entries: ReviewEntry[] = [];
	text.split("\n").forEach((l, i) => {
		const e = parseLine(l, i, resolve);
		if (e) entries.push(e);
	});
	return entries;
}

export interface DashboardGroups {
	overdue: ReviewEntry[];
	dueToday: ReviewEntry[];
	upcoming: ReviewEntry[];
	invalid: ReviewEntry[];
	completed: ReviewEntry[];
}

const byDueAsc = (a: ReviewEntry, b: ReviewEntry) => (a.due ?? "").localeCompare(b.due ?? "") || a.line - b.line;
const byDoneDesc = (a: ReviewEntry, b: ReviewEntry) => (b.done ?? "").localeCompare(a.done ?? "") || a.line - b.line;

/** Group entries for the dashboard relative to today. Open items sort by due ascending, completed by done descending. */
export function dashboardGroups(entries: ReviewEntry[], today: string): DashboardGroups {
	const g: DashboardGroups = { overdue: [], dueToday: [], upcoming: [], invalid: [], completed: [] };
	for (const e of entries) {
		if (e.invalid || !e.due) g.invalid.push(e);
		else if (e.isDone) g.completed.push(e);
		else if (e.due < today) g.overdue.push(e);
		else if (e.due === today) g.dueToday.push(e);
		else g.upcoming.push(e);
	}
	g.overdue.sort(byDueAsc);
	g.dueToday.sort(byDueAsc);
	g.upcoming.sort(byDueAsc);
	g.completed.sort(byDoneDesc);
	return g;
}

export interface ReviewCounts {
	dueToday: number;
	overdue: number;
	/** Due today plus overdue: the status-bar count. */
	due: number;
	invalid: number;
}

/** Counts for the startup/day-rollover notice and the status bar. */
export function reviewCounts(entries: ReviewEntry[], today: string): ReviewCounts {
	const g = dashboardGroups(entries, today);
	return {
		dueToday: g.dueToday.length,
		overdue: g.overdue.length,
		due: g.dueToday.length + g.overdue.length,
		invalid: g.invalid.length,
	};
}

/** Open and done items due on the given date. Overdue items are not carried forward. */
export function itemsForDate(entries: ReviewEntry[], date: string): ReviewEntry[] {
	return entries.filter((e) => e.due === date);
}

/**
 * Open reviews of one note, including its block and heading targets, oldest due first.
 * `isNote` gets each target's link path (no `#subpath`) and answers whether it opens that note.
 * Done reviews and invalid lines are left out.
 */
export function openReviewsForNote(entries: ReviewEntry[], isNote: (linkpath: string) => boolean): ReviewEntry[] {
	return entries
		.filter((e) => !e.isDone && !e.invalid && e.due && isNote(e.target.split("#")[0] ?? ""))
		.sort(byDueAsc);
}

export interface NewReview {
	target: string;
	due: string;
	why?: string;
}

/** Append a review line at the end of the file, creating the header if the file is empty. */
export function addReview(text: string, review: NewReview): string {
	const why = (review.why ?? "").replace(/\s+/g, " ").trim();
	const line = `- [ ] [[${review.target}]]${why ? ` ${why}` : ""} due:: ${review.due}\n`;
	if (text.trim() === "") return `${HEADER}\n${line}`;
	return `${text}${text.endsWith("\n") ? "" : "\n"}${line}`;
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

/** Mark the review on `line` done: tick it and set done:: to today. */
export function completeReview(text: string, line: number, today: string): string {
	return rewriteLine(text, line, (c) => setField(c.replace(/\[[^\]]\]/, "[x]"), "done", today));
}

/** Move the review on `line` to `due`, rewriting due:: only. Gives an invalid line a valid date. */
export function snoozeReview(text: string, line: number, due: string): string {
	return rewriteLine(text, line, (c) => setField(c, "due", due));
}
