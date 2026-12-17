import { ItemView, WorkspaceLeaf, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { collectReviews, ScheduledReview, Status } from "./store";
import { renderCompletedRow, renderScheduledRow } from "./ui";

export const VIEW_TYPE = "review-later-dashboard";

const SECTIONS: { status: Status; title: string }[] = [
	{ status: "overdue", title: "Overdue" },
	{ status: "due", title: "Due today" },
	{ status: "invalid", title: "Invalid date" },
	{ status: "upcoming", title: "Upcoming" },
];

const COMPLETED_LIMIT = 30;

export class ReviewDashboardView extends ItemView {
	constructor(
		leaf: WorkspaceLeaf,
		private plugin: ReviewLaterPlugin,
	) {
		super(leaf);
	}

	getViewType(): string {
		return VIEW_TYPE;
	}

	getDisplayText(): string {
		return "Reviews";
	}

	getIcon(): string {
		return "calendar-check";
	}

	async onOpen(): Promise<void> {
		this.render();
	}

	render(): void {
		const root = this.contentEl;
		root.empty();
		root.addClass("review-later-dashboard");
		const page = root.createDiv({ cls: "review-later-page" });
		page.createEl("h2", { cls: "review-later-heading", text: "Reviews" });

		const { scheduled, reviewed } = collectReviews(this.app);
		const by = (s: Status) => scheduled.filter((r) => r.status === s);

		// Like TickTick: empty sections are hidden entirely.
		for (const { status, title } of SECTIONS) {
			const items = by(status);
			if (!items.length) continue;
			this.section(page, title, items.length, (list) => {
				items.forEach((i: ScheduledReview) => renderScheduledRow(this.plugin, list, i));
			});
		}
		if (!scheduled.length) page.createDiv({ cls: "review-later-empty", text: "No reviews scheduled. Run “Set review date…” on a note." });

		if (reviewed.length) this.section(page, "Completed", reviewed.length, (list) => {
			for (const r of reviewed.slice(0, COMPLETED_LIMIT)) renderCompletedRow(this.plugin, list, r.file, r.dates);
		}, true);
	}

	private section(root: HTMLElement, title: string, count: number, fill: (list: HTMLElement) => void, collapsed = false): void {
		const details = root.createEl("details", { cls: "review-later-section" });
		details.open = !collapsed;
		const summary = details.createEl("summary", { cls: "review-later-section-header" });
		setIcon(summary.createSpan({ cls: "review-later-chevron" }), "chevron-right");
		summary.createSpan({ cls: "review-later-section-title", text: title });
		summary.createSpan({ cls: "review-later-count", text: String(count) });
		fill(details.createDiv({ cls: "review-later-list" }));
	}
}
