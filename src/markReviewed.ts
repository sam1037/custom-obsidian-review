import { App, Notice, SuggestModal, TFile } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { today } from "./dates";
import type { ReviewEntry } from "./reviewlog";
import { dueLabel } from "./ui";

/** "Mark reviewed" for `file`: completes its only open review, or asks which one when there are several. */
export function markReviewed(plugin: ReviewLaterPlugin, file: TFile): void {
	const open = plugin.store.openReviewsFor(file);
	if (open.length === 0) {
		new Notice("This note has no open reviews.");
		return;
	}
	if (open.length === 1) complete(plugin, open[0]!);
	else new PickReviewModal(plugin.app, open, (e) => complete(plugin, e)).open();
}

function complete(plugin: ReviewLaterPlugin, entry: ReviewEntry): void {
	void plugin.store
		.complete(entry, today())
		.then((ok) => new Notice(ok ? `Reviewed “${label(entry)}”` : "The review file changed; try again."))
		.catch((e: unknown) => new Notice(`Couldn't complete review: ${String(e)}`));
}

/** The target as shown to the user: "note", "note › Heading" or "note › ^block". */
function label(entry: ReviewEntry): string {
	const [path = "", sub] = entry.target.split(/#(.*)/);
	const name = path.split("/").pop() || entry.target;
	return sub ? `${name} › ${sub}` : name;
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
		return this.reviews.filter((e) => `${label(e)} ${e.why}`.toLowerCase().includes(q));
	}

	renderSuggestion(entry: ReviewEntry, el: HTMLElement): void {
		el.createDiv({ text: entry.why ? `${label(entry)}: ${entry.why}` : label(entry) });
		el.createEl("small", { text: `${entry.due} · ${dueLabel(entry.due!)}`, cls: "review-later-pick-due" });
	}

	onChooseSuggestion(entry: ReviewEntry): void {
		this.onChoose(entry);
	}
}
