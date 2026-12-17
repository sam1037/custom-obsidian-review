import { TFile, moment, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { ISO, today } from "./dates";
import type { ScheduledReview } from "./store";

/** TickTick-style due label: "Today", "1 Day Left", "3 Days Overdue". */
export function dueLabel(date: string, from: string = today()): string {
	const diff = moment(date, ISO).diff(moment(from, ISO), "days");
	if (diff === 0) return "Today";
	if (diff === 1) return "Tomorrow";
	const n = Math.abs(diff);
	return diff > 0 ? `${n} Days Left` : n === 1 ? "Yesterday" : `${n} Days Overdue`;
}

/** "Reviewed 3 days ago" style label for completed items. */
export function sinceLabel(date: string, from: string = today()): string {
	const diff = moment(from, ISO).diff(moment(date, ISO), "days");
	if (diff === 0) return "Today";
	if (diff === 1) return "Yesterday";
	return `${diff} Days Ago`;
}

/** A clickable note link that opens the note (Cmd/Ctrl-click opens in a new tab). */
export function renderLink(plugin: ReviewLaterPlugin, parent: HTMLElement, file: TFile): HTMLElement {
	const a = parent.createEl("a", { text: file.basename, cls: "review-later-title", href: file.path });
	a.addEventListener("click", (e) => {
		e.preventDefault();
		void plugin.app.workspace.getLeaf(e.metaKey || e.ctrlKey).openFile(file);
	});
	return a;
}

function folderName(file: TFile): string {
	const parent = file.parent;
	return !parent || parent.isRoot() ? "" : parent.name;
}

/** Shared row skeleton: [checkbox] title ............ folder  date */
function row(list: HTMLElement, cls: string): { el: HTMLElement; check: HTMLElement; body: HTMLElement; meta: HTMLElement } {
	const el = list.createDiv({ cls: `review-later-row ${cls}` });
	const check = el.createDiv({ cls: "review-later-check", attr: { role: "checkbox", tabindex: "0" } });
	const body = el.createDiv({ cls: "review-later-body" });
	const meta = el.createDiv({ cls: "review-later-meta" });
	return { el, check, body, meta };
}

/** A scheduled review: tick to mark reviewed, click the date to snooze. */
export function renderScheduledRow(plugin: ReviewLaterPlugin, list: HTMLElement, item: ScheduledReview): void {
	const { check, body, meta } = row(list, `is-${item.status}`);

	check.setAttr("aria-label", "Mark reviewed");
	check.setAttr("aria-checked", "false");
	const done = () => {
		check.addClass("is-checked");
		void plugin.markReviewed(item.file);
	};
	check.onclick = done;
	check.onkeydown = (e) => {
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			done();
		}
	};

	renderLink(plugin, body, item.file);

	const folder = folderName(item.file);
	if (folder) meta.createSpan({ cls: "review-later-folder", text: folder });

	const date = meta.createEl("button", {
		cls: "review-later-due",
		text: item.date ? dueLabel(item.date) : "Invalid date",
		attr: { "aria-label": item.date ? `${item.date} · click to snooze` : `Invalid: ${String(item.raw)} · click to set` },
	});
	date.onclick = () => plugin.promptSnooze(item.file);
}

/** A completed review: checked box, greyed title, when it was last reviewed. */
export function renderCompletedRow(plugin: ReviewLaterPlugin, list: HTMLElement, file: TFile, dates: string[]): void {
	const { check, body, meta } = row(list, "is-completed");
	check.addClass("is-checked");
	check.setAttr("aria-checked", "true");
	setIcon(check, "check");

	renderLink(plugin, body, file);

	const folder = folderName(file);
	if (folder) meta.createSpan({ cls: "review-later-folder", text: folder });
	const last = dates[dates.length - 1] ?? "";
	meta.createSpan({
		cls: "review-later-due",
		text: `${sinceLabel(last)}${dates.length > 1 ? ` · ${dates.length}×` : ""}`,
		attr: { "aria-label": `Reviewed on ${dates.join(", ")}` },
	});
}
