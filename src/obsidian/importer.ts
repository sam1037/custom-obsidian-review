import { App, Modal, Notice, Setting, moment } from "obsidian";
import type ReviewLaterPlugin from "./main";
import { ISO } from "./dates";
import { DailyNote, planImport } from "../core/reviewlog";

/** Daily notes (by filename format) that contain old Review plugin lines. Read only; never modified. */
async function collectDailyNotes(plugin: ReviewLaterPlugin): Promise<DailyNote[]> {
	const format = plugin.dailyNoteFormat();
	const notes: DailyNote[] = [];
	for (const file of plugin.app.vault.getMarkdownFiles()) {
		const m = moment(file.basename, format, true);
		if (!m.isValid()) continue;
		const text = await plugin.app.vault.cachedRead(file);
		if (text.includes("Review: [[")) notes.push({ date: m.format(ISO), text });
	}
	return notes.sort((a, b) => a.date.localeCompare(b.date));
}

/** Settings button action: show "N already imported · M new", then append after confirmation. */
export async function importFromOldPlugin(plugin: ReviewLaterPlugin): Promise<void> {
	const notes = await collectDailyNotes(plugin);
	const file = plugin.store.file();
	const logText = file ? await plugin.app.vault.read(file) : "";
	const plan = planImport(logText, notes);
	const summary = `${plan.alreadyImported} already imported · ${plan.newCount} new`;

	if (!plan.newCount) {
		new Notice(`Import from Review plugin: ${summary}. Nothing to add.`);
		return;
	}
	new ConfirmModal(plugin.app, summary, `Add ${plan.newCount} review${plan.newCount > 1 ? "s" : ""} to ${plugin.store.path}? Daily notes are not changed.`, () => {
		plugin.store
			.importOld(notes)
			.then((done) => new Notice(`Imported ${done.newCount} review${done.newCount === 1 ? "" : "s"}.`))
			.catch((e: unknown) => new Notice(`Import failed: ${String(e)}`));
	}).open();
}

class ConfirmModal extends Modal {
	constructor(
		app: App,
		private heading: string,
		private message: string,
		private onConfirm: () => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText(this.heading);
		this.contentEl.createEl("p", { text: this.message });
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText("Import")
					.setCta()
					.onClick(() => {
						this.close();
						this.onConfirm();
					}),
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
