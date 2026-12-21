import { App, Scope, setIcon, setTooltip } from "obsidian";
import { findMatches } from "../core/reviewlog";

/** The parts of a row that can be searched, in reading order. Each holds plain text only. */
const FIELDS = ".review-later-title, .review-later-memo, .review-later-folder";

/**
 * Find bar for the review dashboard, built like Obsidian's own find-in-note bar.
 * Its markup and `document-search-*` classes are Obsidian's and undocumented; Obsidian's CSS styles them.
 * The bar sits above `listEl`, outside it, so its text and focus survive a redraw of the list.
 */
export class FindBar {
	/** The bar's shortcuts, active while the view uses this scope. */
	readonly scope: Scope;
	private barEl: HTMLElement;
	private inputEl: HTMLInputElement;
	private countEl: HTMLElement;
	/** One highlighted element per match, in reading order. */
	private matches: HTMLElement[] = [];
	private current = 0;

	constructor(
		app: App,
		private listEl: HTMLElement,
		private onClose: () => void,
	) {
		this.barEl = createDiv({ cls: "document-search-container" });
		listEl.before(this.barEl);
		const bar = this.barEl.createDiv({ cls: "document-search" });
		const field = bar.createDiv({ cls: "search-input-container document-search-input" });
		this.inputEl = field.createEl("input", { type: "text", placeholder: "Find..." });
		this.inputEl.addEventListener("input", () => {
			this.highlight();
			this.goTo(0);
		});
		this.countEl = field.createDiv({ cls: "document-search-count" });

		const buttons = bar.createDiv({ cls: "document-search-buttons" });
		this.button(buttons, "document-search-button", "lucide-arrow-up", "Previous\nShift+F3", () => this.previous());
		this.button(buttons, "document-search-button", "lucide-arrow-down", "Next\nF3", () => this.next());
		this.button(buttons, "document-search-close-button", "lucide-x", "Exit search", () => this.close());

		this.scope = new Scope(app.scope);
		// Enter counts only while typing in the bar, so it still activates a focused button or checkbox.
		const whileTyping = (action: () => void) => (e: KeyboardEvent) => {
			if (e.isComposing || !this.inputEl.isActiveElement()) return;
			action();
			return false;
		};
		const always = (action: () => void) => () => {
			action();
			return false;
		};
		this.scope.register([], "Enter", whileTyping(() => this.next()));
		this.scope.register(["Shift"], "Enter", whileTyping(() => this.previous()));
		this.scope.register([], "F3", always(() => this.next()));
		this.scope.register(["Shift"], "F3", always(() => this.previous()));
		this.scope.register(["Mod"], "G", always(() => this.next()));
		this.scope.register(["Mod", "Shift"], "G", always(() => this.previous()));
		this.scope.register([], "Escape", always(() => this.close()));

		this.showCurrent();
	}

	/** Put the cursor in the bar with its text selected, ready to be replaced. */
	focus(): void {
		this.inputEl.focus();
		this.inputEl.select();
	}

	/** Search again after the list was redrawn, staying at the same position without scrolling. */
	refresh(): void {
		this.highlight();
		this.current = Math.min(this.current, Math.max(this.matches.length - 1, 0));
		this.showCurrent();
	}

	close(): void {
		this.clearHighlights();
		this.barEl.remove();
		this.onClose();
	}

	/** A bar button. Pressing it leaves the focus (and a phone's keyboard) where it is. */
	private button(parent: HTMLElement, cls: string, icon: string, tooltip: string, action: () => void): void {
		const el = parent.createEl("button", { cls: `clickable-icon ${cls}` });
		setIcon(el, icon);
		setTooltip(el, tooltip, { placement: "top" });
		el.addEventListener("mousedown", (e) => e.preventDefault());
		el.addEventListener("click", action);
	}

	private next(): void {
		this.goTo(this.current + 1);
	}

	private previous(): void {
		this.goTo(this.current - 1);
	}

	/** Make a match the current one, wrapping around at the ends, and bring it into view. */
	private goTo(index: number): void {
		const count = this.matches.length;
		this.current = count ? (index + count) % count : 0;
		this.showCurrent();
		const match = this.matches[this.current];
		if (!match) return;
		const section = match.closest("details");
		if (section) section.open = true;
		match.scrollIntoView({ block: "center" });
	}

	/** Outline the current match and show "1 / 3". */
	private showCurrent(): void {
		this.matches.forEach((el, i) => el.toggleClass("is-active", i === this.current));
		for (const el of this.fields()) el.toggleClass("has-current-match", !!el.querySelector(".is-active"));
		this.countEl.toggle(this.inputEl.value !== "");
		this.countEl.setText(`${this.matches.length ? this.current + 1 : 0} / ${this.matches.length}`);
	}

	private highlight(): void {
		this.clearHighlights();
		for (const el of this.fields()) {
			const text = el.getText();
			const found = findMatches(text, this.inputEl.value);
			if (!found.length) continue;
			el.empty();
			let end = 0;
			for (const match of found) {
				el.appendText(text.slice(end, match.start));
				this.matches.push(el.createSpan({ cls: "review-later-match", text: text.slice(match.start, match.end) }));
				end = match.end;
			}
			el.appendText(text.slice(end));
		}
	}

	private clearHighlights(): void {
		for (const el of this.fields()) {
			el.removeClass("has-current-match");
			if (el.querySelector(".review-later-match")) el.setText(el.getText());
		}
		this.matches = [];
	}

	private fields(): HTMLElement[] {
		return this.listEl.findAll(FIELDS);
	}
}
