import { App, Modal, moment, setIcon } from "obsidian";
import { DateInputResult, parseDateInput } from "../core/reviewlog";
import { dueLabel, longDate, today } from "./dates";

/** Resolve picker input against today, using the locale's week start. */
function resolve(value: string): DateInputResult {
	return parseDateInput(value, today(), { weekStart: moment.localeData().firstDayOfWeek() });
}

const ERRORS = {
	empty: "",
	unrecognised: "Not a valid date or duration",
	past: "That date is in the past",
} as const;

const PRESETS = ["1d", "1w", "1m", "3m", "6m", "1y"];

/** Select a field's whole value the first time it gets focus, so typing replaces it. Later focuses behave normally. */
function selectOnFirstFocus(input: HTMLInputElement): void {
	let fresh = true;
	let byPointer = false;
	input.addEventListener("pointerdown", () => (byPointer = true));
	input.addEventListener("focus", () => {
		if (!fresh) return;
		fresh = false;
		input.select();
		// A click would otherwise drop a caret into the selection on mouseup.
		if (byPointer) input.addEventListener("mouseup", (e) => e.preventDefault(), { once: true });
	});
}

/** A red bin + "Delete" button on the far left of a footer; one click closes the window and deletes. */
function addDeleteButton(modal: Modal, footer: HTMLElement, onDelete: () => void): void {
	const btn = footer.createEl("button", { cls: "mod-warning review-later-delete" });
	setIcon(btn.createSpan({ cls: "review-later-delete-icon" }), "trash-2");
	btn.createSpan({ text: "Delete" });
	btn.onclick = () => {
		modal.close();
		onDelete();
	};
}

export interface DatePickerOptions {
	/** Also ask for a memo (optional free text). */
	askMemo?: boolean;
	/** Editing an existing review item: start from its values. Its own due date is accepted even when past. */
	current?: { due: string; memo: string };
	/** Editing an existing review item: show a Delete button. */
	onDelete?: () => void;
}

/** Ask for a review date: quick-pick buttons plus a free-text field ("45d", "next friday", "2027-06-01"), and optionally a memo. */
export class DatePickerModal extends Modal {
	private submitted = false;
	private memoInput: HTMLInputElement | null = null;

	constructor(
		app: App,
		private heading: string,
		private onPick: (date: string, memo: string) => void,
		private options: DatePickerOptions = {},
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText(this.heading);
		contentEl.addClass("review-later-modal");

		const presets = contentEl.createDiv({ cls: "review-later-presets" });
		const input = contentEl.createEl("input", {
			type: "text",
			placeholder: "e.g. 45d, next friday, mid march, 2027-06-01",
			cls: "review-later-input",
		});
		const preview = contentEl.createDiv({ cls: "review-later-preview" });
		const update = () => {
			const r = this.resolve(input.value);
			preview.setText(r.ok ? `${longDate(r.date)} (${dueLabel(r.date)})` : ERRORS[r.reason]);
			preview.toggleClass("is-invalid", !r.ok && r.reason !== "empty");
		};
		input.addEventListener("input", update);
		// A quick pick only fills the date field, so the memo can still be typed before Set.
		for (const p of PRESETS) {
			const btn = presets.createEl("button", { text: p });
			btn.onclick = () => {
				input.value = p;
				update();
				(this.memoInput ?? input).focus();
			};
		}
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				this.submit(input.value);
			}
		});

		if (this.options.askMemo) {
			this.memoInput = contentEl.createEl("input", {
				type: "text",
				placeholder: "Memo (optional)",
				cls: "review-later-input review-later-memo-input",
			});
			this.memoInput.value = this.options.current?.memo ?? "";
			selectOnFirstFocus(this.memoInput);
			this.memoInput.addEventListener("keydown", (e) => {
				if (e.key === "Enter") {
					e.preventDefault();
					this.submit(input.value);
				}
			});
		}

		const footer = contentEl.createDiv({ cls: "review-later-footer" });
		if (this.options.onDelete) addDeleteButton(this, footer, this.options.onDelete);
		const ok = footer.createEl("button", { text: "Set", cls: "mod-cta" });
		ok.onclick = () => this.submit(input.value);

		input.value = this.options.current?.due ?? "";
		selectOnFirstFocus(input);
		update();
		window.setTimeout(() => input.focus(), 0);
	}

	/** Resolve the date field; the review item's own due date stays valid even when it's past. */
	private resolve(value: string): DateInputResult {
		const keep = this.options.current?.due;
		return keep && value.trim() === keep ? { ok: true, date: keep } : resolve(value);
	}

	private submit(value: string): void {
		const r = this.resolve(value);
		if (!r.ok || this.submitted) return;
		this.submitted = true;
		this.close();
		this.onPick(r.date, this.memoInput?.value.trim() ?? "");
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/** Edit a done review item's memo: a note line, then the prefilled memo; Enter or Save saves, and empty text removes it. Delete deletes the item. */
export class MemoModal extends Modal {
	constructor(
		app: App,
		private heading: string,
		private note: string,
		private memo: string,
		private onSave: (memo: string) => void,
		private onDelete: () => void,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText(this.heading);
		contentEl.addClass("review-later-modal");

		contentEl.createDiv({ cls: "review-later-preview", text: this.note });
		const input = contentEl.createEl("input", { type: "text", placeholder: "Memo (optional)", cls: "review-later-input" });
		input.value = this.memo;
		selectOnFirstFocus(input);
		const save = () => {
			this.close();
			this.onSave(input.value);
		};
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				save();
			}
		});

		const footer = contentEl.createDiv({ cls: "review-later-footer" });
		addDeleteButton(this, footer, this.onDelete);
		footer.createEl("button", { text: "Save", cls: "mod-cta" }).onclick = save;

		window.setTimeout(() => input.focus(), 0);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
