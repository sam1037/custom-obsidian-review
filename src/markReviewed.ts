import { App, SuggestModal, TFile } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { dueLabel } from "./dates";
import { ReviewEntry, targetLabel } from "./reviewlog";
import { completeEntry } from "./ui";

/** "Mark reviewed" for `file`: completes its only open review, or asks which one when there are several. */
export function markReviewed(plugin: ReviewLaterPlugin, file: TFile): void {
	const open = plugin.store.openReviewsFor(file);
	const done = (e: ReviewEntry) => completeEntry(plugin, e, { confirm: true });
	if (open.length === 1) done(open[0]!);
	else new PickReviewModal(plugin.app, open, done).open();
}

/** Lists a note's open reviews, oldest first; the first (oldest) is preselected. */
class PickReviewModal extends SuggestModal<ReviewEntry> {
	constructor(
		app: App,
		private reviews: ReviewEntry[],
		private onChoose: (entry: ReviewEntry) => void,
	) {
		super(app);
		this.setPlaceholder("Which review did you finish?");
	}

	getSuggestions(query: string): ReviewEntry[] {
		const q = query.toLowerCase();
		return this.reviews.filter((e) => `${targetLabel(e.target)} ${e.why}`.toLowerCase().includes(q));
	}

	renderSuggestion(entry: ReviewEntry, el: HTMLElement): void {
		const label = targetLabel(entry.target);
		el.createDiv({ text: entry.why ? `${label}: ${entry.why}` : label });
		el.createEl("small", { text: `${entry.due} · ${dueLabel(entry.due!)}`, cls: "review-later-pick-due" });
	}

	onChooseSuggestion(entry: ReviewEntry): void {
		this.onChoose(entry);
	}
}
