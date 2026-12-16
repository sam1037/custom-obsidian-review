import { MarkdownPostProcessorContext, MarkdownRenderChild, moment } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { ISO, today } from "./dates";
import { collectReviews } from "./store";
import { renderLink, renderScheduledRow } from "./ui";

/**
 * ```review``` block for the daily note template.
 * - Today's note: live list of due + overdue reviews with actions.
 * - Past note: log of notes reviewed that day.
 * - Future note: reviews scheduled for that day.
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
		const { scheduled, reviewed } = collectReviews(this.plugin.app, now);

		if (date === now) {
			const items = scheduled.filter((r) => r.status === "overdue" || r.status === "due" || r.status === "invalid");
			el.createDiv({ cls: "review-later-block-title", text: `Reviews due (${items.length})` });
			const list = el.createDiv({ cls: "review-later-list" });
			if (!items.length) list.createDiv({ cls: "review-later-empty", text: "Nothing to review today 🎉" });
			items.forEach((i) => renderScheduledRow(this.plugin, list, i));
		} else if (date < now) {
			const done = reviewed.filter((r) => r.dates.includes(date));
			el.createDiv({ cls: "review-later-block-title", text: `Reviewed this day (${done.length})` });
			const list = el.createDiv({ cls: "review-later-list" });
			if (!done.length) list.createDiv({ cls: "review-later-empty", text: "No reviews recorded" });
			for (const r of done) renderLink(this.plugin, list.createDiv({ cls: "review-later-row is-completed" }), r.file);
		} else {
			const items = scheduled.filter((r) => r.date === date);
			el.createDiv({ cls: "review-later-block-title", text: `Reviews scheduled (${items.length})` });
			const list = el.createDiv({ cls: "review-later-list" });
			if (!items.length) list.createDiv({ cls: "review-later-empty", text: "None scheduled" });
			items.forEach((i) => renderScheduledRow(this.plugin, list, i));
		}
	}
}
