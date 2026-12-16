import { ItemView, WorkspaceLeaf } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { relativeLabel } from "./dates";
import { collectReviews, ScheduledReview, Status } from "./store";
import { renderLink, renderScheduledRow } from "./ui";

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

		const { scheduled, reviewed } = collectReviews(this.app);
		const by = (s: Status) => scheduled.filter((r) => r.status === s);

		for (const { status, title } of SECTIONS) {
			const items = by(status);
			if (status === "invalid" && items.length === 0) continue;
			this.section(root, title, items.length, (list) => {
				if (!items.length) list.createDiv({ cls: "review-later-empty", text: "Nothing here" });
				items.forEach((i: ScheduledReview) => renderScheduledRow(this.plugin, list, i));
			});
		}

		this.section(root, "Completed", reviewed.length, (list) => {
			if (!reviewed.length) list.createDiv({ cls: "review-later-empty", text: "Nothing reviewed yet" });
			for (const r of reviewed.slice(0, COMPLETED_LIMIT)) {
				const last = r.dates[r.dates.length - 1] ?? "";
				const row = list.createDiv({ cls: "review-later-row is-completed" });
				const main = row.createDiv({ cls: "review-later-row-main" });
				renderLink(this.plugin, main, r.file);
				main.createSpan({
					cls: "review-later-date",
					text: `reviewed ${relativeLabel(last)}${r.dates.length > 1 ? ` · ${r.dates.length}×` : ""}`,
				});
			}
		}, true);
	}

	private section(root: HTMLElement, title: string, count: number, fill: (list: HTMLElement) => void, collapsed = false): void {
		const details = root.createEl("details", { cls: "review-later-section" });
		details.open = !collapsed;
		details.createEl("summary", { text: `${title} (${count})` });
		fill(details.createDiv({ cls: "review-later-list" }));
	}
}
