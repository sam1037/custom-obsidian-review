import { HoverParent, HoverPopover, MarkdownPostProcessorContext, MarkdownRenderChild, moment } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { ISO, today } from "./dates";
import { itemsForDate } from "../core/reviewlog";
import { renderRow } from "./ui";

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

class ReviewBlock extends MarkdownRenderChild implements HoverParent {
	hoverPopover: HoverPopover | null = null;

	constructor(
		private plugin: ReviewLaterPlugin,
		el: HTMLElement,
		private ctx: MarkdownPostProcessorContext,
	) {
		super(el);
	}

	onload(): void {
		this.render();
		this.registerEvent(this.plugin.onReviewsChanged(() => this.render()));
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
		const items = itemsForDate(this.plugin.store.items, date);
		el.createDiv({ cls: "review-later-block-title", text: `Reviews (${items.length})` });
		const list = el.createDiv({ cls: "review-later-list" });
		if (!items.length) list.createDiv({ cls: "review-later-empty", text: "No reviews due this day" });
		for (const e of items) renderRow(this.plugin, list, e, this);
	}
}
