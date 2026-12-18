import { Notice, TFile, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { dueLabel, shortDate, sinceLabel, today } from "./dates";
import { DatePickerModal } from "./modal";
import { ReviewItem, ReviewStatus, targetLabel, timesReviewed } from "./reviewlog";

const CHANGE_ERRORS = {
	changed: "The review file changed; try again.",
	noDue: "Give this review a date first: click its label to reschedule it.",
} as const;

/** A clickable link to a review's target (Cmd/Ctrl-click opens in a new tab). */
function renderLink(plugin: ReviewLaterPlugin, parent: HTMLElement, entry: ReviewItem): void {
	const a = parent.createEl("a", { text: targetLabel(entry.target), cls: "review-later-title", href: entry.target });
	a.addEventListener("click", (e) => {
		e.preventDefault();
		void plugin.app.workspace.openLinkText(entry.target, plugin.store.path, e.metaKey || e.ctrlKey);
	});
}

function folderName(file: TFile | null): string {
	const parent = file?.parent;
	return !parent || parent.isRoot() ? "" : parent.name;
}

/** Shared row: [checkbox] title / grey memo line ............ folder  date */
function row(plugin: ReviewLaterPlugin, list: HTMLElement, cls: string, entry: ReviewItem): { check: HTMLElement; meta: HTMLElement } {
	const el = list.createDiv({ cls: `review-later-row ${cls}` });
	const check = el.createDiv({ cls: "review-later-check", attr: { role: "checkbox", tabindex: "0" } });
	const body = el.createDiv({ cls: "review-later-body" });
	const meta = el.createDiv({ cls: "review-later-meta" });

	const file = plugin.store.resolveFile(entry.target);
	renderLink(plugin, body, entry);
	if (entry.memo) body.createDiv({ cls: "review-later-memo", text: entry.memo });
	const folder = folderName(file);
	if (folder) meta.createSpan({ cls: "review-later-folder", text: folder });
	return { check, meta };
}

/** Run `action` on click, and on Enter/Space for keyboard users. */
function onActivate(el: HTMLElement, action: () => void): void {
	el.addEventListener("click", (e) => {
		e.preventDefault();
		action();
	});
	el.addEventListener("keydown", (e) => {
		if (e.key !== "Enter" && e.key !== " ") return;
		e.preventDefault();
		action();
	});
}

/** Mark a review done today; with `confirm`, say so in a notice. Problems are shown as notices. */
export function completeEntry(plugin: ReviewLaterPlugin, entry: ReviewItem, { confirm = false } = {}): void {
	void plugin.store
		.complete(entry, today())
		.then((error) => {
			if (error) new Notice(CHANGE_ERRORS[error]);
			else if (confirm) new Notice(`Reviewed “${targetLabel(entry.target)}”`);
		})
		.catch((e: unknown) => new Notice(`Couldn't complete review: ${String(e)}`));
}

function reschedule(plugin: ReviewLaterPlugin, entry: ReviewItem): void {
	new DatePickerModal(plugin.app, `Reschedule “${targetLabel(entry.target)}” to…`, (due) => {
		void plugin.store
			.reschedule(entry, due)
			.then((error) => new Notice(error ? CHANGE_ERRORS[error] : `Review moved to ${due}`))
			.catch((e: unknown) => new Notice(`Couldn't reschedule review: ${String(e)}`));
	}).open();
}

export interface RowOptions {
	/** Show the calendar date next to the relative label ("Dec 20 · 2 Days Left"). */
	showDate?: boolean;
}

/** One review row; `status` comes from the review log's statusOf. */
export function renderRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewItem, status: ReviewStatus, options: RowOptions = {}): void {
	if (status === "completed") renderCompletedRow(plugin, list, entry, options);
	else renderScheduledRow(plugin, list, entry, status, options);
}

function renderDate(meta: HTMLElement, date: string | null | undefined, options: RowOptions): void {
	if (options.showDate && date) meta.createSpan({ cls: "review-later-date", text: shortDate(date) });
}

/** An open (or invalid) review. */
function renderScheduledRow(
	plugin: ReviewLaterPlugin,
	list: HTMLElement,
	entry: ReviewItem,
	status: Exclude<ReviewStatus, "completed">,
	options: RowOptions,
): void {
	const { check, meta } = row(plugin, list, `is-${status}`, entry);
	check.setAttr("aria-checked", "false");
	check.setAttr("aria-label", "Mark reviewed");
	onActivate(check, () => completeEntry(plugin, entry));
	if (!entry.invalid) renderDate(meta, entry.due, options);
	const due = meta.createEl("button", {
		cls: "review-later-due",
		text: entry.invalid || !entry.due ? "Invalid" : dueLabel(entry.due),
		attr: { "aria-label": `${entry.invalid ?? entry.due ?? ""} · click to reschedule` },
	});
	onActivate(due, () => reschedule(plugin, entry));
}

/** A completed review: checked box, greyed title, when it was done. */
function renderCompletedRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewItem, options: RowOptions): void {
	const { check, meta } = row(plugin, list, "is-completed", entry);
	check.addClass("is-checked");
	check.setAttr("aria-checked", "true");
	setIcon(check, "check");
	const done = entry.done ?? "";
	const times = timesReviewed(plugin.store.entries, entry.target);
	renderDate(meta, entry.done, options);
	meta.createSpan({
		cls: "review-later-due",
		text: `${sinceLabel(done)} · ${times}×`,
		attr: { "aria-label": `Reviewed on ${done}, ${times} time${times === 1 ? "" : "s"} in all` },
	});
}
