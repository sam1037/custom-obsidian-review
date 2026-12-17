import { App, TFile, getLinkpath, normalizePath, parseLinktext, resolveSubpath } from "obsidian";
import { DailyNote, ImportPlan, planImport } from "./importplan";
import { NewReview, ReviewEntry, addReview, completeReview, openReviewsForNote, parseReviewLog, snoozeReview } from "./reviewlog";

/**
 * Thin Obsidian wrapper around the review log file: reads and caches its parsed entries,
 * resolves links, and writes changes through `vault.process`.
 */
export class ReviewStore {
	/** Parsed entries from the last load. */
	entries: ReviewEntry[] = [];

	constructor(
		private app: App,
		private configuredPath: () => string,
	) {}

	get path(): string {
		return normalizePath(this.configuredPath().trim() || "_review_later.md");
	}

	file(): TFile | null {
		const f = this.app.vault.getAbstractFileByPath(this.path);
		return f instanceof TFile ? f : null;
	}

	/** The note a log target points at, or null if it doesn't resolve. */
	resolveFile(target: string): TFile | null {
		return this.app.metadataCache.getFirstLinkpathDest(getLinkpath(target), this.path);
	}

	/** Whether a log target resolves: the note exists and, for a block or heading target, so does the block or heading. */
	resolves(target: string): boolean {
		const file = this.resolveFile(target);
		if (!file) return false;
		const { subpath } = parseLinktext(target);
		if (!subpath) return true;
		const cache = this.app.metadataCache.getFileCache(file);
		return !!cache && resolveSubpath(cache, subpath) !== null;
	}

	/** Open reviews of `file` (its own, its blocks' and its headings'), oldest due first. */
	openReviewsFor(file: TFile): ReviewEntry[] {
		return openReviewsForNote(
			this.entries,
			(linkpath) => this.app.metadataCache.getFirstLinkpathDest(linkpath, this.path)?.path === file.path,
		);
	}

	/** Re-read the log file and re-parse it. */
	async load(): Promise<ReviewEntry[]> {
		const file = this.file();
		const text = file ? await this.app.vault.cachedRead(file) : "";
		this.entries = parseReviewLog(text, (t) => this.resolves(t));
		return this.entries;
	}

	/** Append a review, creating the log file on first use. */
	async add(review: NewReview): Promise<void> {
		const file = await this.ensureFile();
		await this.app.vault.process(file, (text) => addReview(text, review));
	}

	/** Mark a review done today. */
	async complete(entry: ReviewEntry, today: string): Promise<boolean> {
		return this.change(entry, (text) => completeReview(text, entry.line, today));
	}

	/** Move a review to a new due date (also repairs an invalid line). */
	async snooze(entry: ReviewEntry, due: string): Promise<boolean> {
		return this.change(entry, (text) => snoozeReview(text, entry.line, due));
	}

	/**
	 * Rewrite the entry's line, but only if that line still holds the same review;
	 * the file may have been edited since it was last parsed. Returns whether it changed.
	 */
	private async change(entry: ReviewEntry, apply: (text: string) => string): Promise<boolean> {
		const file = this.file();
		if (!file) return false;
		let changed = false;
		await this.app.vault.process(file, (text) => {
			const current = parseReviewLog(text, () => true).find((e) => e.line === entry.line);
			if (current?.target !== entry.target) return text;
			const next = apply(text);
			changed = next !== text;
			return next;
		});
		return changed;
	}

	/** Import old Review plugin lines from these daily notes into the log; returns what was done. */
	async importOld(notes: DailyNote[]): Promise<ImportPlan> {
		const file = await this.ensureFile();
		let plan: ImportPlan = { alreadyImported: 0, newCount: 0, text: "" };
		await this.app.vault.process(file, (text) => (plan = planImport(text, notes)).text);
		return plan;
	}

	/** Target text for linking `file` from the log file. */
	linkTarget(file: TFile, subpath = ""): string {
		return this.app.metadataCache.fileToLinktext(file, this.path, true) + subpath;
	}

	private async ensureFile(): Promise<TFile> {
		const existing = this.file();
		if (existing) return existing;
		const folder = this.path.split("/").slice(0, -1).join("/");
		if (folder && !this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
		return this.app.vault.create(this.path, "");
	}
}
