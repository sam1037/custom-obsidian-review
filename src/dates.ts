import { moment } from "obsidian";

export const ISO = "YYYY-MM-DD";

/** Today's local date as YYYY-MM-DD. */
export function today(): string {
	return moment().format(ISO);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
function daysBetween(from: string, to: string): number {
	return moment(to, ISO).diff(moment(from, ISO), "days");
}

/** Short calendar date: "Dec 20", with the year when it isn't this year ("Jun 1, 2025"). */
export function shortDate(date: string, from: string = today()): string {
	const m = moment(date, ISO);
	return m.format(m.year() === moment(from, ISO).year() ? "MMM D" : "MMM D, YYYY");
}

/** TickTick-style due label: "Today", "Tomorrow", "3 Days Left", "1 Day Overdue". */
export function dueLabel(date: string, from: string = today()): string {
	const diff = daysBetween(from, date);
	if (diff === 0) return "Today";
	if (diff === 1) return "Tomorrow";
	const n = Math.abs(diff);
	return `${n} Day${n === 1 ? "" : "s"} ${diff > 0 ? "Left" : "Overdue"}`;
}

/** "Reviewed 3 days ago" style label for completed items: "Today", "Yesterday", "3 Days Ago". */
export function sinceLabel(date: string, from: string = today()): string {
	const diff = daysBetween(date, from);
	if (diff === 0) return "Today";
	if (diff === 1) return "Yesterday";
	return `${diff} Days Ago`;
}
