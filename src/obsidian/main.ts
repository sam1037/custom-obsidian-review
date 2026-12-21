import { App, Events, EventRef, Notice, Plugin, PluginSettingTab, Setting, TAbstractFile, TFile, debounce } from "obsidian";
import { today } from "./dates";
import { DatePickerModal } from "./modal";
import { reviewCounts } from "../core/reviewlog";
import { ReviewStore } from "../data/store";
import { ReviewDashboardView, VIEW_TYPE } from "./view";
import { registerReviewBlock } from "./codeblock";
import { importFromOldPlugin } from "./importer";
import { blockAtCursor, headingAtCursor } from "./editorTargets";
import { markReviewed } from "./markReviewed";
import { HOVER_SOURCE } from "./ui";

interface Settings {
	/** Vault path of the review log file. */
	reviewFilePath: string;
	/** Toast when Obsidian starts and when the day rolls over. */
	notifyWhenDue: boolean;
	/** Override for the daily-note filename format; empty = use core Daily Notes setting. */
	dailyNoteFormat: string;
}

const DEFAULTS: Settings = { reviewFilePath: "_review_later.md", notifyWhenDue: true, dailyNoteFormat: "" };
const DAY_CHECK_MS = 10 * 60 * 1000;

export default class ReviewLaterPlugin extends Plugin {
	settings: Settings = DEFAULTS;
	store = new ReviewStore(this.app, () => this.settings.reviewFilePath);
	private events = new Events();
	private lastDay = today();
	private statusEl: HTMLElement | null = null;

	async onload(): Promise<void> {
		const saved = ((await this.loadData()) ?? {}) as Partial<Settings> & { notifyOnStartup?: boolean };
		// Settings saved before the rename used notifyOnStartup.
		if (saved.notifyWhenDue === undefined && saved.notifyOnStartup !== undefined) saved.notifyWhenDue = saved.notifyOnStartup;
		delete saved.notifyOnStartup;
		this.settings = Object.assign({}, DEFAULTS, saved);

		this.registerView(VIEW_TYPE, (leaf) => new ReviewDashboardView(leaf, this));
		registerReviewBlock(this);
		this.registerHoverLinkSource(HOVER_SOURCE, { display: this.manifest.name, defaultMod: true });
		this.addRibbonIcon("calendar-check", "Open review dashboard", () => void this.openDashboard());
		this.statusEl = this.addStatusBarItem();
		this.statusEl.addClass("review-later-status");
		this.statusEl.onclick = () => void this.openDashboard();
		this.addSettingTab(new ReviewLaterSettingTab(this.app, this));
		this.addCommands();

		// Re-read the review log when it changes, and re-resolve links when the vault's links change.
		const reload = debounce(() => void this.reload(), 300, true);
		const ifLog = (f: TAbstractFile, oldPath?: string) => {
			if (f.path === this.store.path || oldPath === this.store.path) reload();
		};
		this.registerEvent(this.app.vault.on("modify", ifLog));
		this.registerEvent(this.app.vault.on("create", ifLog));
		this.registerEvent(this.app.vault.on("delete", ifLog));
		this.registerEvent(this.app.vault.on("rename", ifLog));
		this.registerEvent(this.app.metadataCache.on("resolved", reload));

		this.app.workspace.onLayoutReady(async () => {
			await this.reload();
			if (this.settings.notifyWhenDue) this.notifyDue();
		});

		// Day rollover while Obsidian stays open: refresh and toast once.
		this.registerInterval(
			window.setInterval(() => {
				const d = today();
				if (d === this.lastDay) return;
				this.lastDay = d;
				this.refresh();
				if (this.settings.notifyWhenDue) this.notifyDue();
			}, DAY_CHECK_MS),
		);
	}

	private addCommands(): void {
		this.addCommand({
			id: "review-note",
			name: "Review this note…",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || file.extension !== "md") return false;
				if (!checking) this.promptReview(file);
				return true;
			},
		});
		this.addCommand({
			id: "review-block",
			name: "Review this block…",
			editorCheckCallback: (checking, editor, ctx) => {
				const file = ctx.file;
				if (!file || file.extension !== "md") return false;
				if (checking) return true;
				const block = blockAtCursor(editor);
				if (!block) {
					new Notice("Move to a line of text to review its block.");
					return true;
				}
				const { newId } = block;
				this.promptReview(file, {
					subpath: block.subpath,
					label: block.label,
					beforeSave: () => {
						if (newId && !newId.add()) throw new Error("the block's line has changed");
					},
					onSaveFailed: () => newId?.remove(),
				});
				return true;
			},
		});
		this.addCommand({
			id: "review-heading",
			name: "Review this heading…",
			editorCheckCallback: (checking, editor, ctx) => {
				const file = ctx.file;
				if (!file || file.extension !== "md") return false;
				if (checking) return true;
				const heading = headingAtCursor(editor);
				if (!heading) {
					new Notice("No heading above this line.");
					return true;
				}
				this.promptReview(file, { subpath: heading.subpath, label: heading.label });
				return true;
			},
		});
		this.addCommand({
			id: "mark-reviewed",
			name: "Mark reviewed",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || this.store.openReviewsFor(file).length === 0) return false;
				if (!checking) markReviewed(this, file);
				return true;
			},
		});
		this.addCommand({
			id: "open-dashboard",
			name: "Open review dashboard",
			callback: () => void this.openDashboard(),
		});
	}

	/**
	 * Ask for a date, then schedule a review of `file` (or of a block or heading in it, via `subpath`).
	 * `beforeSave` runs once the date is picked, e.g. to write a new block ID into the note;
	 * `onSaveFailed` runs if the review then can't be saved, e.g. to take that ID out again.
	 */
	promptReview(file: TFile, options: { subpath?: string; label?: string; beforeSave?: () => void; onSaveFailed?: () => void } = {}): void {
		const { subpath = "", label = file.basename, beforeSave, onSaveFailed } = options;
		new DatePickerModal(
			this.app,
			`Review “${label}” in…`,
			(due, memo) => {
				let prepared = false;
				void Promise.resolve()
					.then(() => {
						beforeSave?.();
						prepared = true;
					})
					.then(() => this.store.add({ target: this.store.linkTarget(file, subpath), due, memo }))
					.then(() => new Notice(`Review item due ${due}`))
					.catch((e: unknown) => {
						if (prepared) onSaveFailed?.();
						new Notice(`Couldn't save review item: ${String(e)}`);
					});
			},
			{ askMemo: true },
		).open();
	}

	/** Subscribe to "the review list may have changed". */
	onReviewsChanged(cb: () => void): EventRef {
		return this.events.on("reviews-changed", cb);
	}

	private async reload(): Promise<void> {
		await this.store.load();
		this.refresh();
	}

	private refresh(): void {
		this.events.trigger("reviews-changed");
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
			if (leaf.view instanceof ReviewDashboardView) leaf.view.render();
		}
		const { due } = reviewCounts(this.store.items, today());
		this.statusEl?.setText(`${due} due for review`);
	}

	private notifyDue(): void {
		const { dueToday: due, overdue, invalid } = reviewCounts(this.store.items, today());
		if (!overdue && !due && !invalid) return;

		const parts = [due && `${due} due today`, overdue && `${overdue} overdue`, invalid && `${invalid} invalid`].filter(Boolean);
		const notice = new Notice(`📅 Review items: ${parts.join(", ")}. Click to open.`, 10000);
		notice.noticeEl.addEventListener("click", () => void this.openDashboard());
	}

	async openDashboard(): Promise<void> {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
		if (!leaf) {
			// Open as a normal tab in the main area; the sidebar is too narrow.
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE, active: true });
		}
		await workspace.revealLeaf(leaf);
	}

	/** Daily-note filename format: setting override, else core Daily Notes config, else YYYY-MM-DD. */
	dailyNoteFormat(): string {
		if (this.settings.dailyNoteFormat.trim()) return this.settings.dailyNoteFormat.trim();
		// Undocumented internal API; fine for a personal plugin, falls back safely.
		const internal = (this.app as unknown as {
			internalPlugins?: { getPluginById?: (id: string) => { instance?: { options?: { format?: string } } } | undefined };
		}).internalPlugins;
		return internal?.getPluginById?.("daily-notes")?.instance?.options?.format || "YYYY-MM-DD";
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		await this.reload();
	}
}

class ReviewLaterSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: ReviewLaterPlugin,
	) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Review file")
			.setDesc("Vault path of the Markdown file that stores your review items. Created on first use.")
			.addText((t) =>
				t.setPlaceholder(DEFAULTS.reviewFilePath).setValue(this.plugin.settings.reviewFilePath).onChange(async (v) => {
					this.plugin.settings.reviewFilePath = v.trim() || DEFAULTS.reviewFilePath;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Notify when review items are due")
			.setDesc("Show a notice on startup and when the day changes.")
			.addToggle((t) =>
				t.setValue(this.plugin.settings.notifyWhenDue).onChange(async (v) => {
					this.plugin.settings.notifyWhenDue = v;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Daily note format")
			.setDesc(`Moment format of daily-note filenames, used by the review block. Empty = core Daily Notes setting (currently ${this.plugin.dailyNoteFormat()}).`)
			.addText((t) =>
				t.setPlaceholder("DD-MM-YY").setValue(this.plugin.settings.dailyNoteFormat).onChange(async (v) => {
					this.plugin.settings.dailyNoteFormat = v;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Import from Review plugin")
			.setDesc("Add the review items that the old review-obsidian plugin wrote into daily notes. Shows what's new and asks before writing; daily notes are never changed.")
			.addButton((b) => b.setButtonText("Import…").onClick(() => void importFromOldPlugin(this.plugin)));
	}
}
