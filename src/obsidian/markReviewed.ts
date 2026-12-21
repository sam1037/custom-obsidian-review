import { App, SuggestModal, TFile } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { dueLabel } from "./dates";
import { ReviewItem, targetLabel } from "../core/reviewlog";
import { completeItem } from "./ui";

/** "Mark reviewed" for `file`: completes its only open review, or asks which one when there are several. */
export function markReviewed(plugin: ReviewLaterPlugin, file: TFile): void {
	const open = plugin.store.openReviewsFor(file);
	const done = (e: ReviewItem) => completeItem(plugin, e, { confirm: true });
	if (open.length === 1) done(open[0]!);
	else new PickReviewModal(plugin.app, open, done).open();
}

/** Lists a note's open reviews, oldest first; the first (oldest) is preselected. */
class PickReviewModal extends SuggestModal<ReviewItem> {
	constructor(
		app: App,
		private reviews: ReviewItem[],
		private onChoose: (item: ReviewItem) => void,
	) {
		super(app);
		this.setPlaceholder("Which review item did you finish?");
	}

	getSuggestions(query: string): ReviewItem[] {
		const q = query.toLowerCase();
		return this.reviews.filter((e) => `${targetLabel(e.target)} ${e.memo}`.toLowerCase().includes(q));
	}

	renderSuggestion(item: ReviewItem, el: HTMLElement): void {
		const label = targetLabel(item.target);
		el.createDiv({ text: item.memo ? `${label}: ${item.memo}` : label });
		el.createEl("small", { text: `${item.due} · ${dueLabel(item.due!)}`, cls: "review-later-pick-due" });
	}

	onChooseSuggestion(item: ReviewItem): void {
		this.onChoose(item);
	}
}
