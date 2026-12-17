/**
 * Import planning for reviews left by the old `review-obsidian` plugin.
 *
 * Pure module (no Obsidian imports). The old plugin wrote `- [ ] Review: [[X]]` lines into the
 * daily note of the review date. Open lines become reviews due on that date; ticked lines become
 * done reviews with done = due. Daily notes are only read, never changed.
 */

import { HEADER, parseReviewLog } from "./reviewlog";

export interface DailyNote {
	/** The daily note's date, YYYY-MM-DD. */
	date: string;
	text: string;
}

export interface ImportPlan {
	/** Old reviews already in the log (same target and due date). */
	alreadyImported: number;
	/** Old reviews that the import adds. */
	newCount: number;
	/** The review log text after the import; equal to the input when nothing is new. */
	text: string;
}

const OLD_LINE = /^\s*[-*+] \[([ xX])\] Review: \[\[([^\]]+)\]\]/;

/** Plan importing old reviews from the given daily notes into the review log text. */
export function planImport(logText: string, notes: DailyNote[]): ImportPlan {
	const seen = new Set(parseReviewLog(logText, () => true).map((e) => `${e.target}\n${e.due ?? ""}`));
	const lines: string[] = [];
	let alreadyImported = 0;

	for (const note of notes) {
		for (const raw of note.text.split("\n")) {
			const m = OLD_LINE.exec(raw);
			const target = m?.[2]?.split("|")[0]?.trim();
			if (!m || !target) continue;
			const key = `${target}\n${note.date}`;
			if (seen.has(key)) {
				alreadyImported++;
				continue;
			}
			seen.add(key);
			const ticked = m[1] !== " ";
			lines.push(`- [${ticked ? "x" : " "}] [[${target}]] due:: ${note.date}${ticked ? ` done:: ${note.date}` : ""}`);
		}
	}

	if (!lines.length) return { alreadyImported, newCount: 0, text: logText };
	const block = `${lines.join("\n")}\n`;
	const text =
		logText.trim() === "" ? `${HEADER}\n${block}` : `${logText}${logText.endsWith("\n") ? "" : "\n"}${block}`;
	return { alreadyImported, newCount: lines.length, text };
}
