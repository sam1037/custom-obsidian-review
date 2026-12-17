/**
 * Pure date-input parsing for the date picker: no Obsidian imports.
 *
 * Tried in order:
 *  1. short duration `<n>d|w|m|y` from today (month arithmetic clamps to month end);
 *  2. exact `YYYY-MM-DD`;
 *  3. natural language through bundled chrono-node, with the extra rules of the
 *     Natural Language Dates plugin (nldates-obsidian 0.6.4) ported over.
 * Ambiguous dates resolve to the future; past dates are rejected.
 */
import * as chrono from "chrono-node";

export type DateInputResult =
	| { ok: true; date: string }
	| { ok: false; reason: "empty" | "unrecognised" | "past" };

export interface DateInputOptions {
	/** First day of the week, 0 = Sunday … 6 = Saturday. Defaults to Sunday. */
	weekStart?: number;
}

/** Plain calendar day; month is 1-based. */
interface Day {
	y: number;
	m: number;
	d: number;
}

export function parseDateInput(input: string, today: string, options: DateInputOptions = {}): DateInputResult {
	const text = input.trim().replace(/\s+/g, " ");
	if (!text) return { ok: false, reason: "empty" };
	const base = parseIso(today);
	if (!base) throw new Error(`Invalid today: ${today}`);

	let day = parseDuration(text, base);
	if (day === undefined) day = parseExact(text);
	if (day === undefined) day = parseNatural(text, base, options.weekStart ?? 0);
	if (!day) return { ok: false, reason: "unrecognised" };
	if (compare(day, base) < 0) return { ok: false, reason: "past" };
	return { ok: true, date: formatIso(day) };
}

// ---------- 1. durations ----------

const DURATION = /^(\d+) ?(d|days?|w|weeks?|m|months?|y|years?)$/i;

/** Returns undefined if not a duration, null if a duration that's not allowed (0). */
function parseDuration(text: string, base: Day): Day | null | undefined {
	const match = DURATION.exec(text);
	if (!match) return undefined;
	const n = Number(match[1]);
	if (n <= 0) return null;
	switch ((match[2] ?? "").charAt(0).toLowerCase()) {
		case "d":
			return addDays(base, n);
		case "w":
			return addDays(base, 7 * n);
		case "m":
			return addMonths(base, n);
		default:
			return addMonths(base, 12 * n);
	}
}

// ---------- 2. exact dates ----------

/** Returns undefined if not ISO-shaped, null if ISO-shaped but impossible. */
function parseExact(text: string): Day | null | undefined {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
	return parseIso(text);
}

/** Whether `text` is a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(text: string): boolean {
	return parseIso(text) !== null;
}

function parseIso(text: string): Day | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
	if (!match) return null;
	const day = { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
	if (day.m < 1 || day.m > 12 || day.d < 1 || day.d > daysInMonth(day.y, day.m)) return null;
	return day;
}

// ---------- 3. natural language ----------

function parseNatural(text: string, base: Day, weekStart: number): Day | null {
	const lower = text.toLowerCase();
	const ref = toDate(base);
	// Ported rules from nldates-obsidian 0.6.4's getParsedDate(). NLDates asks chrono for
	// "this/next <week-start weekday>", which from late in the week skips a week; computing
	// the week start directly gives the intended "start of this/next week".
	const thisWeekStart = addDays(base, -((ref.getDay() - weekStart + 7) % 7));
	if (lower === "this week") return thisWeekStart;
	if (lower === "next week") return addDays(thisWeekStart, 7);
	if (lower === "next month") {
		return parseWhole(text, toDate({ ...base, d: 1 }))?.day ?? null;
	}
	if (lower === "next year") {
		return parseWhole(text, toDate({ y: base.y, m: 1, d: 1 }))?.day ?? null;
	}
	const lastDayOf = /^(?:last day of|end of) (.+)$/.exec(lower);
	if (lastDayOf) {
		// Resolve the month on its own, then take its last day. Without an explicit year,
		// pick the next month whose last day hasn't passed.
		const month = parseWhole(lastDayOf[1] ?? "", ref, false);
		if (!month) return null;
		let end = { ...month.day, d: daysInMonth(month.day.y, month.day.m) };
		if (!month.yearCertain && compare(end, base) < 0) {
			const y = month.day.y + 1;
			end = { y, m: end.m, d: daysInMonth(y, end.m) };
		}
		return end;
	}
	const midOf = /^mid (\w+)$/.exec(lower);
	if (midOf) {
		return parseWhole(`${midOf[1] ?? ""} 15th`, ref)?.day ?? null;
	}
	return parseWhole(text, ref)?.day ?? null;
}

/** Parse with chrono; the match must cover the whole input. */
function parseWhole(text: string, ref: Date, forwardDate = true): { day: Day; yearCertain: boolean } | null {
	const results = chrono.parse(text, ref, { forwardDate });
	const first = results[0];
	if (results.length !== 1 || !first || first.index !== 0 || first.text.length !== text.length) return null;
	const start = first.start;
	const y = start.get("year");
	const m = start.get("month");
	const d = start.get("day");
	if (y === null || m === null || d === null) return null;
	return { day: { y, m, d }, yearCertain: start.isCertain("year") };
}

// ---------- calendar helpers ----------

function toDate(day: Day): Date {
	// Noon avoids DST edges shifting the day.
	return new Date(day.y, day.m - 1, day.d, 12);
}

function fromDate(date: Date): Day {
	return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
}

function addDays(day: Day, n: number): Day {
	const date = toDate(day);
	date.setDate(date.getDate() + n);
	return fromDate(date);
}

function addMonths(day: Day, n: number): Day {
	const index = day.y * 12 + (day.m - 1) + n;
	const y = Math.floor(index / 12);
	const m = (index % 12) + 1;
	return { y, m, d: Math.min(day.d, daysInMonth(y, m)) };
}

function daysInMonth(y: number, m: number): number {
	return new Date(y, m, 0).getDate();
}

function compare(a: Day, b: Day): number {
	return a.y - b.y || a.m - b.m || a.d - b.d;
}

function formatIso(day: Day): string {
	const pad = (n: number, w: number) => String(n).padStart(w, "0");
	return `${pad(day.y, 4)}-${pad(day.m, 2)}-${pad(day.d, 2)}`;
}
