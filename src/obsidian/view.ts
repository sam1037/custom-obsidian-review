import { HoverParent, HoverPopover, ItemView, WorkspaceLeaf, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { today } from "./dates";
import { DashboardGroups, dashboardGroups } from "../core/reviewlog";
import { renderRow } from "./ui";

export const VIEW_TYPE = "review-later-dashboard";

const SECTIONS: { group: Exclude<keyof DashboardGroups, "completed">; title: string }[] = [
	{ group: "overdue", title: "Overdue" },
	{ group: "next7Days", title: "Next 7 days" },
	{ group: "upcoming", title: "Upcoming" },
	{ group: "invalid", title: "Invalid" },
];

export class ReviewDashboardView extends ItemView implements HoverParent {
	// Navigable, so a plain click on a row opens its target in this tab and Back returns here.
	navigation = true;
	hoverPopover: HoverPopover | null = null;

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

		const groups = dashboardGroups(this.plugin.store.items, today());

		// Like TickTick: empty sections are hidden entirely.
		for (const { group, title } of SECTIONS) {
			const items = groups[group];
			if (!items.length) continue;
			this.section(page, title, items.length, (list) => {
				for (const e of items) renderRow(this.plugin, list, e, this);
			});
		}
		if (!this.plugin.store.items.length) {
			page.createDiv({ cls: "review-later-empty", text: "No reviews yet. Run “Review this note…” on a note." });
		}

		const { completed } = groups;
		if (completed.length) this.section(page, "Completed", completed.length, (list) => {
			for (const e of completed) renderRow(this.plugin, list, e, this);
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
