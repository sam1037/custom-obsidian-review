import { moment } from "obsidian";

export const ISO = "YYYY-MM-DD";

/** Today's local date as YYYY-MM-DD. */
export function today(): string {
	return moment().format(ISO);
}

/** "in 3 days", "today", "5 days ago" style label. */
export function relativeLabel(date: string, from: string = today()): string {
	const diff = moment(date, ISO).diff(moment(from, ISO), "days");
	if (diff === 0) return "today";
	if (diff === 1) return "tomorrow";
	if (diff === -1) return "yesterday";
	return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
