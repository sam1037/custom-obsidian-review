import { MarkdownPostProcessorContext, MarkdownRenderChild, moment } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { ISO, today } from "./dates";
import { itemsForDate } from "./reviewlog";
import { renderCompletedRow, renderScheduledRow } from "./ui";

/**
 * ```review``` block for the daily note template: the reviews due on the note's date,
 * open and done. Overdue reviews aren't carried forward (the dashboard has them).
 * Nothing is written into the note, so it can't go stale.
 */
export function registerReviewBlock(plugin: ReviewLaterPlugin): void {
	plugin.registerMarkdownCodeBlockProcessor("review", (_src, el, ctx) => {
		ctx.addChild(new ReviewBlock(plugin, el, ctx));
	});
}

class ReviewBlock extends MarkdownRenderChild {
	constructor(
		private plugin: ReviewLaterPlugin,
		el: HTMLElement,
		private ctx: MarkdownPostProcessorContext,
	) {
		super(el);
	}

	onload(): void {
		this.render();
		this.registerEvent(this.plugin.onIndexChanged(() => this.render()));
	}

	private noteDate(): string {
		const basename = this.ctx.sourcePath.split("/").pop()?.replace(/\.md$/, "") ?? "";
		const m = moment(basename, this.plugin.dailyNoteFormat(), true);
		return m.isValid() ? m.format(ISO) : today();
	}

	private render(): void {
		const el = this.containerEl;
		el.empty();
		el.addClass("review-later-block");

		const date = this.noteDate();
		const now = today();
		const items = itemsForDate(this.plugin.store.entries, date);
		el.createDiv({ cls: "review-later-block-title", text: `Reviews (${items.length})` });
		const list = el.createDiv({ cls: "review-later-list" });
		if (!items.length) list.createDiv({ cls: "review-later-empty", text: "No reviews due this day" });
		for (const e of items) {
			if (e.invalid) renderScheduledRow(this.plugin, list, e, "invalid");
			else if (e.isDone) renderCompletedRow(this.plugin, list, e);
			else renderScheduledRow(this.plugin, list, e, date < now ? "overdue" : date === now ? "due" : "upcoming");
		}
	}
}
