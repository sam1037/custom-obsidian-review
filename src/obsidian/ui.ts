import { HoverParent, Notice, TFile, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { dueLabel, longDate, sinceLabel, today } from "./dates";
import { DatePickerModal, MemoModal } from "./modal";
import { ReviewItem, ReviewItemChanges, ReviewStatus, statusOf, targetLabel, timesReviewed } from "../core/reviewlog";

const CHANGE_ERRORS = {
	changed: "The review file changed; try again.",
	noDue: "Give this review item a date first: click its label to reschedule it.",
} as const;

/** This plugin's ID as a source of link hovers for the core Page preview plugin. */
export const HOVER_SOURCE = "review-later";

/** The parts of a row that the dashboard's find bar searches, in reading order. Each must hold plain text only: find rebuilds them to highlight matches. */
export const ROW_TEXT = ".review-later-title, .review-later-memo, .review-later-folder";

/** A clickable link to a review's target (Cmd/Ctrl-click opens in a new tab, Cmd/Ctrl-hover shows the page preview). */
function renderLink(plugin: ReviewLaterPlugin, parent: HTMLElement, item: ReviewItem, hoverParent: HoverParent): void {
	const a = parent.createEl("a", { text: targetLabel(item.target), cls: "review-later-title", href: item.target });
	a.addEventListener("click", (e) => {
		e.preventDefault();
		void plugin.app.workspace.openLinkText(item.target, plugin.store.path, e.metaKey || e.ctrlKey);
	});
	a.addEventListener("mouseover", (event) => {
		// Page preview would show an empty popover for a link that doesn't resolve.
		if (!plugin.store.resolves(item.target)) return;
		plugin.app.workspace.trigger("hover-link", {
			event,
			source: HOVER_SOURCE,
			hoverParent,
			targetEl: a,
			linktext: item.target,
			sourcePath: plugin.store.path,
		});
	});
}

function folderName(file: TFile | null): string {
	const parent = file?.parent;
	return !parent || parent.isRoot() ? "" : parent.name;
}

/** Shared row: [checkbox] title / grey memo line ............ folder  date */
function row(plugin: ReviewLaterPlugin, list: HTMLElement, cls: string, item: ReviewItem, hoverParent: HoverParent): { el: HTMLElement; check: HTMLElement; meta: HTMLElement } {
	const el = list.createDiv({ cls: `review-later-row ${cls}` });
	const check = el.createDiv({ cls: "review-later-check", attr: { role: "checkbox", tabindex: "0" } });
	const body = el.createDiv({ cls: "review-later-body" });
	const meta = el.createDiv({ cls: "review-later-meta" });

	const file = plugin.store.resolveFile(item.target);
	renderLink(plugin, body, item, hoverParent);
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

/** How long the "Deleted …" notice, with its Undo button, stays up. */
const UNDO_MS = 8000;

/** Delete a review item, then offer Undo in a notice. */
function deleteItem(plugin: ReviewLaterPlugin, item: ReviewItem): void {
	void plugin.store
		.delete(item)
		.then((deleted) => {
			if (!deleted) return void new Notice(CHANGE_ERRORS.changed);
			const message = createFragment((f) => {
				const row = f.createDiv({ cls: "review-later-undo-notice" });
				row.createSpan({ cls: "review-later-undo-message", text: `Deleted “${itemLabel(item)}”` });
				const undo = row.createEl("button", { text: "Undo", cls: "review-later-undo" });
				undo.addEventListener("click", (e) => {
					e.stopPropagation();
					notice.hide();
					plugin.store
						.restore(deleted)
						.then((ok) => ok || new Notice("Couldn't undo: the review file is gone."))
						.catch((err: unknown) => new Notice(`Couldn't undo: ${String(err)}`));
				});
			});
			const notice = new Notice(message, UNDO_MS);
		})
		.catch((e: unknown) => new Notice(`Couldn't delete review item: ${String(e)}`));
}

/** A review item's name in a window title or notice; a line without a link has no target to name. */
function itemLabel(item: ReviewItem): string {
	return targetLabel(item.target) || "review item";
}

/** Due label click: pick a new date only. */
function reschedule(plugin: ReviewLaterPlugin, item: ReviewItem): void {
	new DatePickerModal(plugin.app, `Reschedule “${itemLabel(item)}” to…`, (due) => save(plugin, item, { due })).open();
}

/** Right-click on an open or invalid row: the "Review … in…" window, starting from the item's date (if any) and memo, with Delete. */
function editOpenItem(plugin: ReviewLaterPlugin, item: ReviewItem): void {
	new DatePickerModal(plugin.app, `Review “${itemLabel(item)}” in…`, (newDue, memo) => save(plugin, item, { due: newDue, memo }), {
		askMemo: true,
		current: { due: item.due ?? "", memo: item.memo },
		onDelete: () => deleteItem(plugin, item),
	}).open();
}

/** Right-click on a done row: only the memo can change. */
function editDoneItem(plugin: ReviewLaterPlugin, item: ReviewItem, done: string): void {
	new MemoModal(
		plugin.app,
		`Memo for “${itemLabel(item)}”`,
		`Reviewed ${longDate(done)}`,
		item.memo,
		(memo) => save(plugin, item, { memo }),
		() => deleteItem(plugin, item),
	).open();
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

/** One review row, styled by where the review item stands today. `hoverParent` owns the page preview of its link. */
export function renderRow(plugin: ReviewLaterPlugin, list: HTMLElement, item: ReviewItem, hoverParent: HoverParent): void {
	const status = statusOf(item, today());
	if (status === "completed") renderCompletedRow(plugin, list, item, hoverParent);
	else renderScheduledRow(plugin, list, item, status, hoverParent);
}

/** An open (or invalid) review. */
function renderScheduledRow(
	plugin: ReviewLaterPlugin,
	list: HTMLElement,
	item: ReviewItem,
	status: Exclude<ReviewStatus, "completed">,
	hoverParent: HoverParent,
): void {
	const { el, check, meta } = row(plugin, list, `is-${status}`, item, hoverParent);
	check.setAttr("aria-checked", "false");
	check.setAttr("aria-label", "Mark reviewed");
	onActivate(check, () => completeItem(plugin, item));
	const due = meta.createEl("button", {
		cls: "review-later-due",
		text: item.invalid || !item.due ? "Invalid" : dueLabel(item.due),
		attr: { "aria-label": `${item.invalid ?? item.due ?? ""} · click to reschedule` },
	});
	onActivate(due, () => reschedule(plugin, item));
	// A ticked line that's invalid (say, its link broke) is still done: only its memo can change.
	const done = item.isDone ? item.done : null;
	onRightClick(el, () => (done ? editDoneItem(plugin, item, done) : editOpenItem(plugin, item)));
}

/** A completed review: checked box, greyed title, when it was done. */
function renderCompletedRow(plugin: ReviewLaterPlugin, list: HTMLElement, item: ReviewItem, hoverParent: HoverParent): void {
	const { el, check, meta } = row(plugin, list, "is-completed", item, hoverParent);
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
