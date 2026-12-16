import { TFile, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { relativeLabel } from "./dates";
import type { ScheduledReview } from "./store";

/** A clickable note link that opens the note (Cmd/Ctrl-click opens in a new tab). */
export function renderLink(plugin: ReviewLaterPlugin, parent: HTMLElement, file: TFile): HTMLElement {
	const a = parent.createEl("a", { text: file.basename, cls: "internal-link review-later-link", href: file.path });
	a.addEventListener("click", (e) => {
		e.preventDefault();
		void plugin.app.workspace.getLeaf(e.metaKey || e.ctrlKey).openFile(file);
	});
	return a;
}

/** One row for a scheduled review with Done / Snooze actions. */
export function renderScheduledRow(plugin: ReviewLaterPlugin, list: HTMLElement, item: ScheduledReview): void {
	const row = list.createDiv({ cls: `review-later-row is-${item.status}` });
	const main = row.createDiv({ cls: "review-later-row-main" });
	renderLink(plugin, main, item.file);
	main.createSpan({
		cls: "review-later-date",
		text: item.date ? `${item.date} · ${relativeLabel(item.date)}` : `invalid: ${String(item.raw)}`,
	});

	const actions = row.createDiv({ cls: "review-later-actions" });
	const done = actions.createEl("button", { attr: { "aria-label": "Mark reviewed" } });
	setIcon(done, "check");
	done.onclick = () => void plugin.markReviewed(item.file);

	const snooze = actions.createEl("button", { attr: { "aria-label": item.status === "invalid" ? "Set date" : "Snooze" } });
	setIcon(snooze, item.status === "invalid" ? "calendar" : "alarm-clock");
	snooze.onclick = () => plugin.promptSnooze(item.file);
}
