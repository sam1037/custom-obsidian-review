import { App, TFile } from "obsidian";
import { normalizeDate, normalizeDateList, today } from "./dates";

export const REVIEW_KEY = "review";
export const REVIEWED_KEY = "reviewed";

export type Status = "overdue" | "due" | "upcoming" | "invalid";

export interface ScheduledReview {
	file: TFile;
	/** Normalised date, or null when status is "invalid". */
	date: string | null;
	/** The raw frontmatter value, shown for invalid entries. */
	raw: unknown;
	status: Status;
}

export interface ReviewedNote {
	file: TFile;
	/** All dates this note was reviewed, ascending. */
	dates: string[];
}

export interface ReviewIndex {
	scheduled: ScheduledReview[];
	reviewed: ReviewedNote[];
}

/** Build the review list from frontmatter. The notes themselves are the source of truth. */
export function collectReviews(app: App, now: string = today()): ReviewIndex {
	const scheduled: ScheduledReview[] = [];
	const reviewed: ReviewedNote[] = [];

	for (const file of app.vault.getMarkdownFiles()) {
		const fm = app.metadataCache.getFileCache(file)?.frontmatter;
		if (!fm) continue;

		if (REVIEW_KEY in fm && fm[REVIEW_KEY] != null && fm[REVIEW_KEY] !== "") {
			const raw: unknown = fm[REVIEW_KEY];
			const date = normalizeDate(raw);
			const status: Status =
				date === null ? "invalid" : date < now ? "overdue" : date === now ? "due" : "upcoming";
			scheduled.push({ file, date, raw, status });
		}

		const dates = normalizeDateList(fm[REVIEWED_KEY]).sort();
		if (dates.length) reviewed.push({ file, dates });
	}

	scheduled.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || a.file.basename.localeCompare(b.file.basename));
	reviewed.sort((a, b) => (b.dates[b.dates.length - 1] ?? "").localeCompare(a.dates[a.dates.length - 1] ?? ""));
	return { scheduled, reviewed };
}

export function setReview(app: App, file: TFile, date: string): Promise<void> {
	return app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
		fm[REVIEW_KEY] = date;
	});
}

/** Append today to `reviewed` (deduped) and clear `review`. */
export function markReviewed(app: App, file: TFile, on: string = today()): Promise<void> {
	return app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
		const dates = normalizeDateList(fm[REVIEWED_KEY]);
		if (!dates.includes(on)) dates.push(on);
		fm[REVIEWED_KEY] = dates.sort();
		delete fm[REVIEW_KEY];
	});
}

export function hasReview(app: App, file: TFile | null): boolean {
	if (!file) return false;
	const fm = app.metadataCache.getFileCache(file)?.frontmatter;
	return !!fm && fm[REVIEW_KEY] != null && fm[REVIEW_KEY] !== "";
}
