import { Menu, Notice, TFile, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { dueLabel, longDate, sinceLabel, today } from "./dates";
import { DatePickerModal, MemoModal } from "./modal";
import { ReviewItem, ReviewStatus, statusOf, targetLabel, timesReviewed } from "./reviewlog";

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
function row(plugin: ReviewLaterPlugin, list: HTMLElement, cls: string, entry: ReviewItem): { el: HTMLElement; check: HTMLElement; meta: HTMLElement } {
	const el = list.createDiv({ cls: `review-later-row ${cls}` });
	const check = el.createDiv({ cls: "review-later-check", attr: { role: "checkbox", tabindex: "0" } });
	const body = el.createDiv({ cls: "review-later-body" });
	const meta = el.createDiv({ cls: "review-later-meta" });

	const file = plugin.store.resolveFile(entry.target);
	renderLink(plugin, body, entry);
	if (entry.memo) body.createDiv({ cls: "review-later-memo", text: entry.memo });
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

function openMemoEditor(plugin: ReviewLaterPlugin, entry: ReviewItem): void {
	new MemoModal(plugin.app, `Memo for “${targetLabel(entry.target)}”`, entry.memo, (memo) => {
		void plugin.store
			.editMemo(entry, memo)
			.then((error) => error && new Notice(CHANGE_ERRORS[error]))
			.catch((e: unknown) => new Notice(`Couldn't save memo: ${String(e)}`));
	}).open();
}

/** Right-click menu: the exact date as a label, then the actions. Invalid review items get none. */
function addRowMenu(el: HTMLElement, label: string, actions: [title: string, icon: string, run: () => void][]): void {
	el.addEventListener("contextmenu", (e) => {
		// Stop here so a row in a daily note doesn't also open the editor's menu.
		e.preventDefault();
		e.stopPropagation();
		const menu = new Menu();
		menu.addItem((i) => i.setTitle(label).setIsLabel(true));
		for (const [title, icon, run] of actions) menu.addItem((i) => i.setTitle(title).setIcon(icon).onClick(run));
		menu.showAtMouseEvent(e);
	});
}

/** One review row, styled by where the review item stands today. */
export function renderRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewItem): void {
	const status = statusOf(entry, today());
	if (status === "completed") renderCompletedRow(plugin, list, entry);
	else renderScheduledRow(plugin, list, entry, status);
}

/** An open (or invalid) review. */
function renderScheduledRow(
	plugin: ReviewLaterPlugin,
	list: HTMLElement,
	entry: ReviewItem,
	status: Exclude<ReviewStatus, "completed">,
): void {
	const { el, check, meta } = row(plugin, list, `is-${status}`, entry);
	check.setAttr("aria-checked", "false");
	check.setAttr("aria-label", "Mark reviewed");
	onActivate(check, () => completeEntry(plugin, entry));
	const due = meta.createEl("button", {
		cls: "review-later-due",
		text: entry.invalid || !entry.due ? "Invalid" : dueLabel(entry.due),
		attr: { "aria-label": `${entry.invalid ?? entry.due ?? ""} · click to reschedule` },
	});
	onActivate(due, () => reschedule(plugin, entry));
	if (status !== "invalid" && entry.due) {
		addRowMenu(el, `Due ${longDate(entry.due)}`, [
			["Reschedule…", "calendar-clock", () => reschedule(plugin, entry)],
			["Edit memo…", "pencil", () => openMemoEditor(plugin, entry)],
			["Mark reviewed", "check", () => completeEntry(plugin, entry)],
		]);
	}
}

/** A completed review: checked box, greyed title, when it was done. */
function renderCompletedRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewItem): void {
	const { el, check, meta } = row(plugin, list, "is-completed", entry);
	check.addClass("is-checked");
	check.setAttr("aria-checked", "true");
	setIcon(check, "check");
	const done = entry.done ?? "";
	const times = timesReviewed(plugin.store.entries, entry.target);
	meta.createSpan({
		cls: "review-later-due",
		text: `${sinceLabel(done)} · ${times}×`,
		attr: { "aria-label": `Reviewed on ${done}, ${times} time${times === 1 ? "" : "s"} in all` },
	});
	addRowMenu(el, `Reviewed ${longDate(done)}`, [["Edit memo…", "pencil", () => openMemoEditor(plugin, entry)]]);
}
