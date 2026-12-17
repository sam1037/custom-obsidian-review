import { TFile, moment, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { ISO, today } from "./dates";
import type { ReviewEntry } from "./reviewlog";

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

/** A clickable link to a review's target (Cmd/Ctrl-click opens in a new tab). */
function renderLink(plugin: ReviewLaterPlugin, parent: HTMLElement, entry: ReviewEntry, file: TFile | null): void {
	const hash = entry.target.indexOf("#");
	const sub = hash < 0 ? "" : entry.target.slice(hash + 1);
	const name = file ? file.basename : entry.target.slice(0, hash < 0 ? undefined : hash) || entry.target;
	const a = parent.createEl("a", { text: sub ? `${name} › ${sub}` : name, cls: "review-later-title", href: entry.target });
	a.addEventListener("click", (e) => {
		e.preventDefault();
		void plugin.app.workspace.openLinkText(entry.target, plugin.store.path, e.metaKey || e.ctrlKey);
	});
}

function folderName(file: TFile | null): string {
	const parent = file?.parent;
	return !parent || parent.isRoot() ? "" : parent.name;
}

/** Shared row: [checkbox] title / grey why line ............ folder  date */
function row(plugin: ReviewLaterPlugin, list: HTMLElement, cls: string, entry: ReviewEntry): { check: HTMLElement; meta: HTMLElement } {
	const el = list.createDiv({ cls: `review-later-row ${cls}` });
	const check = el.createDiv({ cls: "review-later-check", attr: { role: "checkbox", tabindex: "0" } });
	const body = el.createDiv({ cls: "review-later-body" });
	const meta = el.createDiv({ cls: "review-later-meta" });

	const file = plugin.store.resolveFile(entry.target);
	renderLink(plugin, body, entry, file);
	if (entry.why) body.createDiv({ cls: "review-later-why", text: entry.why });
	const folder = folderName(file);
	if (folder) meta.createSpan({ cls: "review-later-folder", text: folder });
	return { check, meta };
}

export type RowStatus = "overdue" | "due" | "upcoming" | "invalid";

/** An open (or invalid) review. */
export function renderScheduledRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewEntry, status: RowStatus): void {
	const { check, meta } = row(plugin, list, `is-${status}`, entry);
	check.setAttr("aria-checked", "false");
	meta.createSpan({
		cls: "review-later-due",
		text: entry.invalid || !entry.due ? "Invalid" : dueLabel(entry.due),
		attr: { "aria-label": entry.invalid ?? entry.due ?? "" },
	});
}

/** A completed review: checked box, greyed title, when it was done. */
export function renderCompletedRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewEntry): void {
	const { check, meta } = row(plugin, list, "is-completed", entry);
	check.addClass("is-checked");
	check.setAttr("aria-checked", "true");
	setIcon(check, "check");
	const done = entry.done ?? "";
	meta.createSpan({ cls: "review-later-due", text: sinceLabel(done), attr: { "aria-label": `Reviewed on ${done}` } });
}
