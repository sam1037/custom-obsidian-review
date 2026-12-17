import type { Editor } from "obsidian";

/** A block or heading in the editor that a review can target. */
export interface EditorTarget {
	/** Link subpath, e.g. "#^abc1234" or "#Lessons learnt". */
	subpath: string;
	/** Short label for the date picker's title. */
	label: string;
}

const BLOCK_ID = /(?:^|\s)\^([A-Za-z0-9-]+)\s*$/;
const HEADING = /^#{1,6}\s+(.*?)(?:\s+#+)?\s*$/;
const FENCE = /^\s*(```|~~~)/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;

/** Line indexes inside fenced code blocks (fence lines included), scanning down to `upTo`. */
function fencedLines(editor: Editor, upTo: number): Set<number> {
	const fenced = new Set<number>();
	let open: string | null = null;
	for (let i = 0; i <= upTo; i++) {
		const m = FENCE.exec(editor.getLine(i));
		if (open) {
			fenced.add(i);
			if (m && m[1] === open) open = null;
		} else if (m) {
			open = m[1] ?? null;
			fenced.add(i);
		}
	}
	return fenced;
}

/** Heading text as written in a link: characters Obsidian can't keep in a link become spaces. */
function headingLinkText(heading: string): string {
	return heading.replace(/[[\]|#^]/g, " ").replace(/\s+/g, " ").trim();
}

/** The nearest heading at or above the cursor, or null if there's none. */
export function headingAtCursor(editor: Editor): EditorTarget | null {
	const cursor = editor.getCursor().line;
	const fenced = fencedLines(editor, cursor);
	for (let i = cursor; i >= 0; i--) {
		if (fenced.has(i)) continue;
		const text = headingLinkText(HEADING.exec(editor.getLine(i))?.[1] ?? "");
		if (text) return { subpath: `#${text}`, label: text };
	}
	return null;
}

/**
 * The block under the cursor. Returns its existing ID, or a new one plus a function that writes it
 * to the end of the block (call it only once the review is confirmed). Null on a blank, heading or code line.
 */
export function blockAtCursor(editor: Editor): (EditorTarget & { addId: (() => boolean) | null }) | null {
	const start = editor.getCursor().line;
	const line = editor.getLine(start);
	if (!line.trim() || HEADING.test(line) || fencedLines(editor, start).has(start)) return null;

	// A paragraph's ID goes on its last line; a list item is its own block.
	let end = start;
	if (!LIST_ITEM.test(line)) {
		while (end + 1 < editor.lineCount()) {
			const next = editor.getLine(end + 1);
			if (!next.trim() || HEADING.test(next) || LIST_ITEM.test(next) || FENCE.test(next)) break;
			end++;
		}
	}
	const endText = editor.getLine(end);
	const label = line.trim().slice(0, 40);

	const existing = BLOCK_ID.exec(endText)?.[1];
	if (existing) return { subpath: `#^${existing}`, label, addId: null };

	const id = newBlockId(editor.getValue());
	const addId = () => {
		// The note may have changed while the picker was open: find the line again by its text.
		const at = editor.getLine(end) === endText ? end : findLine(editor, endText);
		if (at < 0) return false;
		const text = editor.getLine(at);
		const trimmed = text.replace(/\s+$/, "");
		editor.replaceRange(` ^${id}`, { line: at, ch: trimmed.length }, { line: at, ch: text.length });
		return true;
	};
	return { subpath: `#^${id}`, label, addId };
}

function findLine(editor: Editor, text: string): number {
	for (let i = 0; i < editor.lineCount(); i++) if (editor.getLine(i) === text) return i;
	return -1;
}

function newBlockId(noteText: string): string {
	const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
	for (;;) {
		let id = "";
		for (let i = 0; i < 7; i++) id += chars[Math.floor(Math.random() * chars.length)];
		if (!noteText.includes(`^${id}`)) return id;
	}
}
