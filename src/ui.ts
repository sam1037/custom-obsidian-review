import { Notice, TFile, moment, setIcon } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { ISO, today } from "./dates";
import { DurationModal } from "./modal";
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

function complete(plugin: ReviewLaterPlugin, entry: ReviewEntry): void {
	if (!entry.due) {
		new Notice("Give this review a date first: click its label to snooze it.");
		return;
	}
	void plugin.store
		.complete(entry, today())
		.then((ok) => {
			if (!ok) new Notice("The review file changed; try again.");
		})
		.catch((e: unknown) => new Notice(`Couldn't complete review: ${String(e)}`));
}

function snooze(plugin: ReviewLaterPlugin, entry: ReviewEntry): void {
	const name = entry.target.split("/").pop() || "review";
	new DurationModal(plugin.app, `Snooze “${name}” to…`, (due) => {
		void plugin.store
			.snooze(entry, due)
			.then((ok) => new Notice(ok ? `Review moved to ${due}` : "The review file changed; try again."))
			.catch((e: unknown) => new Notice(`Couldn't snooze review: ${String(e)}`));
	}).open();
}

export type RowStatus = "overdue" | "due" | "upcoming" | "invalid";

/** An open (or invalid) review. */
export function renderScheduledRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewEntry, status: RowStatus): void {
	const { check, meta } = row(plugin, list, `is-${status}`, entry);
	check.setAttr("aria-checked", "false");
	check.setAttr("aria-label", "Mark reviewed");
	onActivate(check, () => complete(plugin, entry));
	const due = meta.createEl("button", {
		cls: "review-later-due",
		text: entry.invalid || !entry.due ? "Invalid" : dueLabel(entry.due),
		attr: { "aria-label": `${entry.invalid ?? entry.due ?? ""} · click to snooze` },
	});
	onActivate(due, () => snooze(plugin, entry));
}

/** A completed review: checked box, greyed title, when it was done. */
export function renderCompletedRow(plugin: ReviewLaterPlugin, list: HTMLElement, entry: ReviewEntry): void {
	const { check, meta } = row(plugin, list, "is-completed", entry);
	check.addClass("is-checked");
	check.setAttr("aria-checked", "true");
	setIcon(check, "check");
	const done = entry.done ?? "";
	const times = plugin.store.entries.filter((e) => e.isDone && e.target === entry.target).length;
	meta.createSpan({
		cls: "review-later-due",
		text: `${sinceLabel(done)} · ${times}×`,
		attr: { "aria-label": `Reviewed on ${done}, ${times} time${times === 1 ? "" : "s"} in all` },
	});
}
