import { App, Events, EventRef, Notice, Plugin, PluginSettingTab, Setting, TFile, debounce } from "obsidian";
import { today } from "./dates";
import { DurationModal } from "./modal";
import { collectReviews, hasReview, markReviewed, setReview } from "./store";
import { ReviewDashboardView, VIEW_TYPE } from "./view";
import { registerReviewBlock } from "./codeblock";

interface Settings {
	/** Toast when Obsidian starts and when the day rolls over. */
	notifyOnStartup: boolean;
	/** Override for the daily-note filename format; empty = use core Daily Notes setting. */
	dailyNoteFormat: string;
}

const DEFAULTS: Settings = { notifyOnStartup: true, dailyNoteFormat: "" };
const DAY_CHECK_MS = 10 * 60 * 1000;

export default class ReviewLaterPlugin extends Plugin {
	settings: Settings = DEFAULTS;
	private events = new Events();
	private lastDay = today();
	private statusEl: HTMLElement | null = null;

	async onload(): Promise<void> {
		this.settings = Object.assign({}, DEFAULTS, (await this.loadData()) as Partial<Settings>);

		this.registerView(VIEW_TYPE, (leaf) => new ReviewDashboardView(leaf, this));
		registerReviewBlock(this);
		this.addRibbonIcon("calendar-check", "Open review dashboard", () => void this.openDashboard());
		this.statusEl = this.addStatusBarItem();
		this.statusEl.addClass("review-later-status");
		this.statusEl.onclick = () => void this.openDashboard();
		this.addSettingTab(new ReviewLaterSettingTab(this.app, this));
		this.addCommands();

		// Keep views fresh whenever frontmatter or files change.
		const changed = debounce(() => this.refresh(), 300, true);
		this.registerEvent(this.app.metadataCache.on("changed", changed));
		this.registerEvent(this.app.vault.on("delete", changed));
		this.registerEvent(this.app.vault.on("rename", changed));

		this.app.workspace.onLayoutReady(() => {
			this.refresh();
			if (this.settings.notifyOnStartup) this.notifyDue();
		});

		// Day rollover while Obsidian stays open: refresh and toast once.
		this.registerInterval(
			window.setInterval(() => {
				const d = today();
				if (d === this.lastDay) return;
				this.lastDay = d;
				this.refresh();
				if (this.settings.notifyOnStartup) this.notifyDue();
			}, DAY_CHECK_MS),
		);
	}

	private addCommands(): void {
		this.addCommand({
			id: "set-review",
			name: "Set review date…",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || file.extension !== "md") return false;
				if (!checking) this.promptSet(file);
				return true;
			},
		});
		this.addCommand({
			id: "snooze-review",
			name: "Snooze review…",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || !hasReview(this.app, file)) return false;
				if (!checking) this.promptSnooze(file);
				return true;
			},
		});
		this.addCommand({
			id: "mark-reviewed",
			name: "Mark note as reviewed",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || file.extension !== "md") return false;
				if (!checking) void this.markReviewed(file);
				return true;
			},
		});
		this.addCommand({
			id: "open-dashboard",
			name: "Open review dashboard",
			callback: () => void this.openDashboard(),
		});
	}

	promptSet(file: TFile): void {
		new DurationModal(this.app, `Review “${file.basename}” in…`, (date) => {
			void setReview(this.app, file, date).then(() => new Notice(`Review set for ${date}`));
		}).open();
	}

	promptSnooze(file: TFile): void {
		new DurationModal(this.app, `Snooze “${file.basename}” until…`, (date) => {
			void setReview(this.app, file, date).then(() => new Notice(`Snoozed to ${date}`));
		}).open();
	}

	async markReviewed(file: TFile): Promise<void> {
		await markReviewed(this.app, file);
		new Notice(`Marked “${file.basename}” reviewed`);
	}

	/** Subscribe to "the review list may have changed". */
	onIndexChanged(cb: () => void): EventRef {
		return this.events.on("changed", cb);
	}

	private refresh(): void {
		this.events.trigger("changed");
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
			if (leaf.view instanceof ReviewDashboardView) leaf.view.render();
		}
		const { scheduled } = collectReviews(this.app);
		const due = scheduled.filter((r) => r.status === "overdue" || r.status === "due").length;
		this.statusEl?.setText(due ? `${due} review${due > 1 ? "s" : ""} due` : "");
	}

	private notifyDue(): void {
		const { scheduled } = collectReviews(this.app);
		const overdue = scheduled.filter((r) => r.status === "overdue").length;
		const due = scheduled.filter((r) => r.status === "due").length;
		const invalid = scheduled.filter((r) => r.status === "invalid").length;
		if (!overdue && !due && !invalid) return;

		const parts = [due && `${due} due today`, overdue && `${overdue} overdue`, invalid && `${invalid} with invalid date`].filter(Boolean);
		const notice = new Notice(`📅 Reviews: ${parts.join(", ")}. Click to open.`, 10000);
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
			.setName("Notify when reviews are due")
			.setDesc("Show a notice on startup and when the day changes.")
			.addToggle((t) =>
				t.setValue(this.plugin.settings.notifyOnStartup).onChange(async (v) => {
					this.plugin.settings.notifyOnStartup = v;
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
	}
}
