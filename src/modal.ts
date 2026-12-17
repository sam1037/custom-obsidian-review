import { App, Modal } from "obsidian";
import { parseReviewInput, relativeLabel } from "./dates";

const PRESETS = ["1d", "1w", "1m", "3m", "6m", "1y"];

/** Ask for a review date: quick-pick buttons plus a free-text field ("45d", "2027-06-01"). */
export class DurationModal extends Modal {
	private submitted = false;
	private whyInput: HTMLInputElement | null = null;

	constructor(
		app: App,
		private heading: string,
		private onPick: (date: string, why: string) => void,
		private askWhy = false,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText(this.heading);
		contentEl.addClass("review-later-modal");

		const presets = contentEl.createDiv({ cls: "review-later-presets" });
		for (const p of PRESETS) {
			const btn = presets.createEl("button", { text: p });
			btn.onclick = () => this.submit(p);
		}

		const input = contentEl.createEl("input", {
			type: "text",
			placeholder: "e.g. 45d, 2w, 3m, 2027-06-01",
			cls: "review-later-input",
		});
		const preview = contentEl.createDiv({ cls: "review-later-preview" });
		const update = () => {
			const d = parseReviewInput(input.value);
			preview.setText(input.value.trim() === "" ? "" : d ? `${d} (${relativeLabel(d)})` : "Not a valid date or duration");
			preview.toggleClass("is-invalid", !!input.value.trim() && !d);
		};
		input.addEventListener("input", update);
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				this.submit(input.value);
			}
		});

		if (this.askWhy) {
			this.whyInput = contentEl.createEl("input", {
				type: "text",
				placeholder: "Why? (optional)",
				cls: "review-later-input review-later-why-input",
			});
			this.whyInput.addEventListener("keydown", (e) => {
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
		const date = parseReviewInput(value);
		if (!date || this.submitted) return;
		this.submitted = true;
		this.close();
		this.onPick(date, this.whyInput?.value.trim() ?? "");
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
