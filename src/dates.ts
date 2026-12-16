import { moment } from "obsidian";

export const ISO = "YYYY-MM-DD";

/** Today's local date as YYYY-MM-DD. */
export function today(): string {
	return moment().format(ISO);
}

/**
 * Normalise a frontmatter value into YYYY-MM-DD, or null if it isn't a valid date.
 * Accepts quoted/unquoted dates, Date objects, and datetimes (time part ignored),
 * so formatting tools like Linter can't break it.
 */
export function normalizeDate(value: unknown): string | null {
	if (value instanceof Date) {
		return isNaN(value.getTime()) ? null : moment(value).format(ISO);
	}
	if (typeof value !== "string") return null;
	const m = moment(value.trim().slice(0, 10), ISO, true);
	return m.isValid() ? m.format(ISO) : null;
}

/** Turn a frontmatter value that may be a single date or a list into normalised dates. */
export function normalizeDateList(value: unknown): string[] {
	const raw = Array.isArray(value) ? value : value == null ? [] : [value];
	return raw.map(normalizeDate).filter((d): d is string => d !== null);
}

const UNITS = { d: "days", w: "weeks", m: "months", y: "years" } as const;

/**
 * Parse user input into a review date.
 * Relative: "30d", "2w", "3m", "1y" (spaces and full words like "3 months" allowed).
 * Absolute: "2027-03-16". Also "today" / "tomorrow".
 */
export function parseReviewInput(input: string, from: string = today()): string | null {
	const s = input.trim().toLowerCase();
	if (!s) return null;
	if (s === "today") return from;
	if (s === "tomorrow") return moment(from, ISO).add(1, "days").format(ISO);

	const rel = s.match(/^(\d+)\s*(d|w|m|y)[a-z]*$/);
	if (rel) {
		const n = Number(rel[1]);
		const unit = UNITS[rel[2] as keyof typeof UNITS];
		if (n <= 0) return null;
		return moment(from, ISO).add(n, unit).format(ISO);
	}
	return normalizeDate(s);
}

/** "in 3 days", "today", "5 days ago" style label. */
export function relativeLabel(date: string, from: string = today()): string {
	const diff = moment(date, ISO).diff(moment(from, ISO), "days");
	if (diff === 0) return "today";
	if (diff === 1) return "tomorrow";
	if (diff === -1) return "yesterday";
	return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
