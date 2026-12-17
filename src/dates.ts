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

/** "in 3 days", "today", "5 days ago" style label. */
export function relativeLabel(date: string, from: string = today()): string {
	const diff = moment(date, ISO).diff(moment(from, ISO), "days");
	if (diff === 0) return "today";
	if (diff === 1) return "tomorrow";
	if (diff === -1) return "yesterday";
	return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
