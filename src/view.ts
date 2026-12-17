import { ItemView, WorkspaceLeaf, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { today } from "./dates";
import { DashboardGroups, ReviewEntry, dashboardGroups } from "./reviewlog";
import { RowStatus, renderCompletedRow, renderScheduledRow } from "./ui";

export const VIEW_TYPE = "review-later-dashboard";

const SECTIONS: { key: Exclude<keyof DashboardGroups, "completed">; status: RowStatus; title: string }[] = [
	{ key: "overdue", status: "overdue", title: "Overdue" },
	{ key: "dueToday", status: "due", title: "Due today" },
	{ key: "upcoming", status: "upcoming", title: "Upcoming" },
	{ key: "invalid", status: "invalid", title: "Invalid" },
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

		const groups = dashboardGroups(this.plugin.store.entries, today());

		// Like TickTick: empty sections are hidden entirely.
		for (const { key, status, title } of SECTIONS) {
			const items = groups[key];
			if (!items.length) continue;
			this.section(page, title, items.length, (list) => {
				items.forEach((e: ReviewEntry) => renderScheduledRow(this.plugin, list, e, status));
			});
		}
		if (!this.plugin.store.entries.length) {
			page.createDiv({ cls: "review-later-empty", text: "No reviews yet. Run “Review this note…” on a note." });
		}

		const { completed } = groups;
		if (completed.length) this.section(page, "Completed", completed.length, (list) => {
			for (const e of completed.slice(0, COMPLETED_LIMIT)) renderCompletedRow(this.plugin, list, e);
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
