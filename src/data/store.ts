import { App, TFile, getLinkpath, normalizePath, parseLinktext, resolveSubpath } from "obsidian";
import { ChangeResult, DailyNote, DeletedLine, ImportPlan, NewReview, ReviewItem, ReviewRef, planImport, addReview, completeReview, deleteReviewItem, editReviewItem, restoreDeleted, openReviewsForNote, parseReviewLog, ReviewItemChanges } from "../core/reviewlog";

/**
 * Thin Obsidian wrapper around the review log file: reads and caches its parsed items,
 * resolves links, and writes changes through `vault.process`.
 */
export class ReviewStore {
	/** Parsed items from the last load. */
	items: ReviewItem[] = [];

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
	openReviewsFor(file: TFile): ReviewItem[] {
		return openReviewsForNote(
			this.items,
			(linkpath) => this.app.metadataCache.getFirstLinkpathDest(linkpath, this.path)?.path === file.path,
		);
	}

	/** Re-read the log file and re-parse it. */
	async load(): Promise<ReviewItem[]> {
		const file = this.file();
		const text = file ? await this.app.vault.cachedRead(file) : "";
		this.items = parseReviewLog(text, (t) => this.resolves(t));
		return this.items;
	}

	/** Append a review, creating the log file on first use. */
	async add(review: NewReview): Promise<void> {
		const file = await this.ensureFile();
		await this.app.vault.process(file, (text) => addReview(text, review));
	}

	/** Mark a review done today. Returns why it didn't, or null when it did. */
	async complete(item: ReviewRef, today: string): Promise<ChangeResult["error"]> {
		const result = await this.change((text) => completeReview(text, item, today));
		return result ? result.error : "changed";
	}

	/** Reschedule and/or replace the memo of a review item in one write. Returns why it didn't, or null when it did. */
	async edit(item: ReviewRef, changes: ReviewItemChanges): Promise<ChangeResult["error"]> {
		const result = await this.change((text) => editReviewItem(text, item, changes));
		return result ? result.error : "changed";
	}

	/** Delete a review item. Returns the deleted line for undo, or null when the log file is gone or changed since it was read. */
	async delete(item: ReviewRef): Promise<DeletedLine | null> {
		const result = await this.change((text) => deleteReviewItem(text, item));
		return result?.error === null ? result.deleted : null;
	}

	/** Undo a delete: put the line back where it was. Returns false when the log file is gone. */
	async restore(deleted: DeletedLine): Promise<boolean> {
		return (await this.change((text) => ({ text: restoreDeleted(text, deleted) }))) !== null;
	}

	/** Apply a change to the log file in one atomic write; null when there's no log file. */
	private async change<R extends { text: string }>(apply: (text: string) => R): Promise<R | null> {
		const file = this.file();
		if (!file) return null;
		let result: R | null = null;
		await this.app.vault.process(file, (text) => (result = apply(text)).text);
		return result;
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
