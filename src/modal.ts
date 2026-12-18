import { App, Modal, moment } from "obsidian";
import { DateInputResult, parseDateInput } from "./reviewlog";
import { dueLabel, today } from "./dates";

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

export interface DatePickerOptions {
	/** Also ask for a memo (optional free text). */
	askMemo?: boolean;
}

/** Ask for a review date: quick-pick buttons plus a free-text field ("45d", "next friday", "2027-06-01"). */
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
			const r = resolve(input.value);
			preview.setText(r.ok ? `${r.date} (${dueLabel(r.date)})` : ERRORS[r.reason]);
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
			this.memoInput.addEventListener("keydown", (e) => {
				if (e.key === "Enter") {
					e.preventDefault();
					this.submit(input.value);
				}
			});
		}

		const footer = contentEl.createDiv({ cls: "review-later-footer" });
		const ok = footer.createEl("button", { text: "Set", cls: "mod-cta" });
		ok.onclick = () => this.submit(input.value);

		window.setTimeout(() => input.focus(), 0);
	}

	private submit(value: string): void {
		const r = resolve(value);
		if (!r.ok || this.submitted) return;
		this.submitted = true;
		this.close();
		this.onPick(r.date, this.memoInput?.value.trim() ?? "");
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/** Edit a review item's memo: prefilled text field; Enter or Save saves, and empty text removes the memo. */
export class MemoModal extends Modal {
	constructor(
		app: App,
		private heading: string,
		private memo: string,
		private onSave: (memo: string) => void,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText(this.heading);
		contentEl.addClass("review-later-modal");

		const input = contentEl.createEl("input", { type: "text", placeholder: "Memo (optional)", cls: "review-later-input" });
		input.value = this.memo;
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
		footer.createEl("button", { text: "Save", cls: "mod-cta" }).onclick = save;

		window.setTimeout(() => input.select(), 0);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
