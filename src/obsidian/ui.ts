import { Notice, TFile, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { dueLabel, longDate, sinceLabel, today } from "./dates";
import { DatePickerModal, MemoModal } from "./modal";
import { ReviewItem, ReviewItemChanges, ReviewStatus, statusOf, targetLabel, timesReviewed } from "../core/reviewlog";

const CHANGE_ERRORS = {
	changed: "The review file changed; try again.",
	noDue: "Give this review item a date first: click its label to reschedule it.",
} as const;

/** A clickable link to a review's target (Cmd/Ctrl-click opens in a new tab). */
function renderLink(plugin: ReviewLaterPlugin, parent: HTMLElement, item: ReviewItem): void {
	const a = parent.createEl("a", { text: targetLabel(item.target), cls: "review-later-title", href: item.target });
	a.addEventListener("click", (e) => {
		e.preventDefault();
		void plugin.app.workspace.openLinkText(item.target, plugin.store.path, e.metaKey || e.ctrlKey);
	});
}

function folderName(file: TFile | null): string {
	const parent = file?.parent;
	return !parent || parent.isRoot() ? "" : parent.name;
}

/** Shared row: [checkbox] title / grey memo line ............ folder  date */
function row(plugin: ReviewLaterPlugin, list: HTMLElement, cls: string, item: ReviewItem): { el: HTMLElement; check: HTMLElement; meta: HTMLElement } {
	const el = list.createDiv({ cls: `review-later-row ${cls}` });
	const check = el.createDiv({ cls: "review-later-check", attr: { role: "checkbox", tabindex: "0" } });
	const body = el.createDiv({ cls: "review-later-body" });
	const meta = el.createDiv({ cls: "review-later-meta" });

	const file = plugin.store.resolveFile(item.target);
	renderLink(plugin, body, item);
	if (item.memo) body.createDiv({ cls: "review-later-memo", text: item.memo });
	const folder = folderName(file);
	if (folder) meta.createSpan({ cls: "review-later-folder", text: folder });
	return { el, check, meta };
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
export function completeItem(plugin: ReviewLaterPlugin, item: ReviewItem, { confirm = false } = {}): void {
	void plugin.store
		.complete(item, today())
		.then((error) => {
			if (error) new Notice(CHANGE_ERRORS[error]);
			else if (confirm) new Notice(`Reviewed “${targetLabel(item.target)}”`);
		})
		.catch((e: unknown) => new Notice(`Couldn't mark reviewed: ${String(e)}`));
}

/** Save edits to a review item; a notice reports a new date or a problem. */
function save(plugin: ReviewLaterPlugin, item: ReviewItem, changes: ReviewItemChanges): void {
	void plugin.store
		.edit(item, changes)
		.then((error) => {
			if (error) new Notice(CHANGE_ERRORS[error]);
			else if (changes.due && changes.due !== item.due) new Notice(`Rescheduled to ${changes.due}`);
		})
		.catch((e: unknown) => new Notice(`Couldn't save review item: ${String(e)}`));
}

/** Due label click: pick a new date only. */
function reschedule(plugin: ReviewLaterPlugin, item: ReviewItem): void {
	new DatePickerModal(plugin.app, `Reschedule “${targetLabel(item.target)}” to…`, (due) => save(plugin, item, { due })).open();
}

/** Right-click on an open row: the "Review … in…" window, starting from the item's date and memo. */
function editOpenItem(plugin: ReviewLaterPlugin, item: ReviewItem, due: string): void {
	new DatePickerModal(plugin.app, `Review “${targetLabel(item.target)}” in…`, (newDue, memo) => save(plugin, item, { due: newDue, memo }), {
		askMemo: true,
		current: { due, memo: item.memo },
	}).open();
}

/** Right-click on a done row: only the memo can change. */
function editDoneItem(plugin: ReviewLaterPlugin, item: ReviewItem, done: string): void {
	new MemoModal(plugin.app, `Memo for “${targetLabel(item.target)}”`, `Reviewed ${longDate(done)}`, item.memo, (memo) => save(plugin, item, { memo })).open();
}

/** Open `edit` on right-click (long-press on Android), instead of any other context menu. */
function onRightClick(el: HTMLElement, edit: () => void): void {
	el.addEventListener("contextmenu", (e) => {
		// Stop here so a row in a daily note doesn't also open the editor's menu.
		e.preventDefault();
		e.stopPropagation();
		edit();
	});
}

/** One review row, styled by where the review item stands today. */
export function renderRow(plugin: ReviewLaterPlugin, list: HTMLElement, item: ReviewItem): void {
	const status = statusOf(item, today());
	if (status === "completed") renderCompletedRow(plugin, list, item);
	else renderScheduledRow(plugin, list, item, status);
}

/** An open (or invalid) review. */
function renderScheduledRow(
	plugin: ReviewLaterPlugin,
	list: HTMLElement,
	item: ReviewItem,
	status: Exclude<ReviewStatus, "completed">,
): void {
	const { el, check, meta } = row(plugin, list, `is-${status}`, item);
	check.setAttr("aria-checked", "false");
	check.setAttr("aria-label", "Mark reviewed");
	onActivate(check, () => completeItem(plugin, item));
	const due = meta.createEl("button", {
		cls: "review-later-due",
		text: item.invalid || !item.due ? "Invalid" : dueLabel(item.due),
		attr: { "aria-label": `${item.invalid ?? item.due ?? ""} · click to reschedule` },
	});
	onActivate(due, () => reschedule(plugin, item));
	const itemDue = item.due;
	if (status !== "invalid" && itemDue) onRightClick(el, () => editOpenItem(plugin, item, itemDue));
}

/** A completed review: checked box, greyed title, when it was done. */
function renderCompletedRow(plugin: ReviewLaterPlugin, list: HTMLElement, item: ReviewItem): void {
	const { el, check, meta } = row(plugin, list, "is-completed", item);
	check.addClass("is-checked");
	check.setAttr("aria-checked", "true");
	setIcon(check, "check");
	const done = item.done ?? "";
	const times = timesReviewed(plugin.store.items, item.target);
	meta.createSpan({
		cls: "review-later-due",
		text: `${sinceLabel(done)} · ${times}×`,
		attr: { "aria-label": `Reviewed on ${done}, ${times} time${times === 1 ? "" : "s"} in all` },
	});
	if (done) onRightClick(el, () => editDoneItem(plugin, item, done));
}
