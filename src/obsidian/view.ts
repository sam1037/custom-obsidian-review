import { HoverParent, HoverPopover, ItemView, WorkspaceLeaf, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { today } from "./dates";
import { DashboardGroups, dashboardGroups } from "../core/reviewlog";
import { FindBar } from "./find";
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
	private findBar: FindBar | null = null;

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

	/** Open the find bar, or focus it if it's open. Obsidian's "Search current file" command calls this (undocumented). */
	showSearch(): void {
		if (!this.findBar) {
			this.findBar = new FindBar(this.app, this.contentEl, () => {
				this.findBar = null;
				this.scope = null;
			});
			this.scope = this.findBar.scope;
		}
		this.findBar.focus();
	}

	render(): void {
		const root = this.contentEl;
		// Sections stay as they were, so a redraw doesn't fold away the match being looked at.
		const wasOpen = new Map<string, boolean>();
		root.querySelectorAll("details").forEach((el) => wasOpen.set(el.dataset.section ?? "", el.open));
		root.empty();
		root.addClass("review-later-dashboard");
		const page = root.createDiv({ cls: "review-later-page" });
		page.createEl("h2", { cls: "review-later-heading", text: "Reviews" });

		const groups = dashboardGroups(this.plugin.store.items, today());

		// Like TickTick: empty sections are hidden entirely.
		for (const { group, title } of SECTIONS) {
			const items = groups[group];
			if (!items.length) continue;
			this.section(page, title, items.length, wasOpen.get(title) ?? true, (list) => {
				for (const e of items) renderRow(this.plugin, list, e, this);
			});
		}
		if (!this.plugin.store.items.length) {
			page.createDiv({ cls: "review-later-empty", text: "No reviews yet. Run “Review this note…” on a note." });
		}

		const { completed } = groups;
		if (completed.length) this.section(page, "Completed", completed.length, wasOpen.get("Completed") ?? false, (list) => {
			for (const e of completed) renderRow(this.plugin, list, e, this);
		});

		this.findBar?.refresh();
	}

	private section(root: HTMLElement, title: string, count: number, open: boolean, fill: (list: HTMLElement) => void): void {
		const details = root.createEl("details", { cls: "review-later-section", attr: { "data-section": title } });
		details.open = open;
		const summary = details.createEl("summary", { cls: "review-later-section-header" });
		setIcon(summary.createSpan({ cls: "review-later-chevron" }), "chevron-right");
		summary.createSpan({ cls: "review-later-section-title", text: title });
		summary.createSpan({ cls: "review-later-count", text: String(count) });
		fill(details.createDiv({ cls: "review-later-list" }));
	}
}
