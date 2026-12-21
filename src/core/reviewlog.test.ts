import { describe, expect, it } from "vitest";
import {
	HEADER,
	addReview,
	completeReview,
	editReviewItem,
	findMatches,
	deleteReviewItem,
	restoreDeleted,
	dashboardGroups,
	itemsForDate,
	openReviewsForNote,
	parseReviewLog,
	reviewCounts,
	statusOf,
	targetLabel,
	timesReviewed,
} from "./reviewlog";

const TODAY = "2026-12-18";
const allResolve = () => true;

/** The review on `line` as the UI would hand it back for a change (a placeholder for a non-review line). */
const at = (text: string, line: number) =>
	parseReviewLog(text, allResolve).find((e) => e.line === line) ?? { line, target: "", due: null, isDone: false };
/** Complete or reschedule the review on `line`, as it currently reads. */
const complete = (text: string, line: number) => completeReview(text, at(text, line), TODAY).text;
const reschedule = (text: string, line: number, due: string) => editReviewItem(text, at(text, line), { due }).text;

const FILE = [
	HEADER,
	"",
	"- [ ] [[lighthouse]] due:: 2025-05-23",
	"Some free text the user wrote.",
	"- [ ] [[New laptop]] was it worth it? due:: 2027-03-15",
	"- [x] [[reading MOC#^a1b2c3d]] due:: 2025-06-02 done:: 2025-06-04",
	"- [ ] [[website project#Lessons learnt]] due:: 2026-12-18",
	"",
].join("\n");

describe("parsing", () => {
	it("an open line yields its target, kind, due date and memo", () => {
		const [, mba] = parseReviewLog(FILE, allResolve);
		expect(mba).toMatchObject({
			target: "New laptop",
			kind: "note",
			memo: "was it worth it?",
			due: "2027-03-15",
			done: null,
			isDone: false,
			invalid: null,
		});
	});

	it("an open line without a memo has an empty memo", () => {
		expect(parseReviewLog(FILE, allResolve)[0]).toMatchObject({ target: "lighthouse", memo: "", due: "2025-05-23" });
	});

	it("a done line yields both due and done dates", () => {
		const done = parseReviewLog(FILE, allResolve)[2];
		expect(done).toMatchObject({ target: "reading MOC#^a1b2c3d", kind: "block", due: "2025-06-02", done: "2025-06-04", isDone: true });
	});

	it("recognises heading targets", () => {
		expect(parseReviewLog(FILE, allResolve)[3]).toMatchObject({ target: "website project#Lessons learnt", kind: "heading" });
	});

	it("ignores non-review lines", () => {
		expect(parseReviewLog(FILE, allResolve)).toHaveLength(4);
	});

	it("a hand-ticked line without done:: counts as done on its due date", () => {
		const [e] = parseReviewLog("- [x] [[a]] due:: 2026-01-02", allResolve);
		expect(e).toMatchObject({ isDone: true, done: "2026-01-02", invalid: null });
	});

	it("a missing due date makes the line invalid with a reason", () => {
		const [e] = parseReviewLog("- [ ] [[a]] no date here", allResolve);
		expect(e?.invalid).toMatch(/due/i);
		expect(e?.due).toBeNull();
	});

	it.each(["2026-13-01", "2026-02-30", "soon", "18-12-26"])("an unreadable due date (%s) makes the line invalid", (d) => {
		const [e] = parseReviewLog(`- [ ] [[a]] due:: ${d}`, allResolve);
		expect(e?.invalid).toContain(d);
		expect(e?.due).toBeNull();
	});

	it("an unresolved link makes the line invalid with a reason", () => {
		const [e] = parseReviewLog("- [ ] [[gone]] due:: 2027-01-01", (t) => t !== "gone");
		expect(e?.invalid).toMatch(/gone/);
		expect(e?.due).toBe("2027-01-01");
	});

	it("a checkbox line without a link is invalid, not dropped", () => {
		const [e] = parseReviewLog("- [ ] buy milk due:: 2027-01-01", allResolve);
		expect(e?.invalid).toMatch(/link/i);
	});

	it.each([
		["[[reading MOC#^a1b2c3d|that idea]]", "reading MOC#^a1b2c3d", "block"],
		["[[projects/website project#Lessons learnt|lessons]]", "projects/website project#Lessons learnt", "heading"],
		["[[a#Part one#Detail]]", "a#Part one#Detail", "heading"],
	])("parses %s as a %3$s target", (link, target, kind) => {
		const [e] = parseReviewLog(`- [ ] ${link} due:: 2027-01-01`, allResolve);
		expect(e).toMatchObject({ target, kind, invalid: null });
	});

	it.each(["reading MOC#^gone", "website project#Renamed heading"])(
		"a block or heading target that doesn't resolve (%s) is invalid with a reason",
		(target) => {
			const resolvesNoteOnly = (t: string) => !t.includes("#");
			const [e] = parseReviewLog(`- [ ] [[${target}]] why due:: 2027-01-01`, resolvesNoteOnly);
			expect(e?.invalid).toContain(target);
			expect(e).toMatchObject({ target, due: "2027-01-01", memo: "why" });
		},
	);

	it("uses the link target, not its alias", () => {
		const [e] = parseReviewLog("- [ ] [[notes/a|Alias]] due:: 2027-01-01", allResolve);
		expect(e?.target).toBe("notes/a");
	});
});

describe("dashboard groups", () => {
	const groups = () =>
		dashboardGroups(
			parseReviewLog(
				[
					"- [ ] [[late2]] due:: 2026-12-10",
					"- [ ] [[later]] due:: 2027-02-01",
					"- [ ] [[late1]] due:: 2026-11-01",
					"- [x] [[old]] due:: 2026-01-01 done:: 2026-01-05",
					"- [ ] [[today]] due:: 2026-12-18",
					"- [ ] [[soon]] due:: 2026-12-19",
					"- [ ] [[nextweek]] due:: 2026-12-25",
					"- [ ] [[week]] due:: 2026-12-24",
					"- [ ] [[broken]] due:: never",
					"- [x] [[recent]] due:: 2026-12-01 done:: 2026-12-17",
				].join("\n"),
				allResolve,
			),
			TODAY,
		);
	const targets = (xs: { target: string }[]) => xs.map((x) => x.target);

	it("puts open reviews due before today in overdue, oldest first", () => {
		expect(targets(groups().overdue)).toEqual(["late1", "late2"]);
	});
	it("puts open reviews due today through six days from now in next 7 days, soonest first", () => {
		expect(targets(groups().next7Days)).toEqual(["today", "soon", "week"]);
	});
	it("puts open reviews due seven or more days from now in upcoming, soonest first", () => {
		expect(targets(groups().upcoming)).toEqual(["nextweek", "later"]);
	});
	it("keeps the next 7 days right across a year end", () => {
		const log = parseReviewLog("- [ ] [[in]] due:: 2027-01-02\n- [ ] [[out]] due:: 2027-01-03", allResolve);
		const g = dashboardGroups(log, "2026-12-27");
		expect([targets(g.next7Days), targets(g.upcoming)]).toEqual([["in"], ["out"]]);
	});
	it("puts invalid lines in invalid", () => {
		expect(targets(groups().invalid)).toEqual(["broken"]);
	});
	it("puts done reviews in completed, most recently done first", () => {
		expect(targets(groups().completed)).toEqual(["recent", "old"]);
	});
});

describe("status of one review", () => {
	const status = (line: string, resolve = allResolve) => statusOf(parseReviewLog(line, resolve)[0]!, TODAY);

	it("an open review due before today is overdue", () => {
		expect(status("- [ ] [[a]] due:: 2026-12-17")).toBe("overdue");
	});
	it("an open review due today is due today", () => {
		expect(status("- [ ] [[a]] due:: 2026-12-18")).toBe("dueToday");
	});
	it("an open review due after today is due later", () => {
		expect(status("- [ ] [[a]] due:: 2026-12-19")).toBe("dueLater");
	});
	it("a done review is completed, whatever its due date", () => {
		expect(status("- [x] [[a]] due:: 2026-12-19 done:: 2026-12-18")).toBe("completed");
	});
	it("an unreadable date or unresolved link is invalid, even when ticked", () => {
		expect(status("- [ ] [[a]] due:: someday")).toBe("invalid");
		expect(status("- [x] [[a]] due:: 2026-12-01", () => false)).toBe("invalid");
	});
});

describe("times reviewed", () => {
	const log = [
		"- [x] [[a]] due:: 2026-01-01 done:: 2026-01-02",
		"- [x] [[a]] due:: 2026-02-01",
		"- [ ] [[a]] due:: 2027-01-01",
		"- [x] [[a#Heading]] due:: 2026-01-01 done:: 2026-01-02",
		"- [x] [[b]] due:: 2026-01-01 done:: 2026-01-02",
	].join("\n");

	it("counts the done reviews of exactly that target", () => {
		const items = parseReviewLog(log, allResolve);
		expect(timesReviewed(items, "a")).toBe(2);
		expect(timesReviewed(items, "a#Heading")).toBe(1);
		expect(timesReviewed(items, "c")).toBe(0);
	});
});

describe("target label", () => {
	it.each([
		["note", "note"],
		["folder/note", "note"],
		["folder/note.md", "note"],
		["note#Heading", "note › Heading"],
		["folder/note#^abc123", "note › ^abc123"],
	])("%s reads as %s", (target, label) => {
		expect(targetLabel(target)).toBe(label);
	});
});

describe("counts for notices and the status bar", () => {
	const file = [
		HEADER,
		"- [ ] [[a]] due:: 2026-12-01",
		"- [ ] [[b]] due:: 2026-12-17",
		"- [ ] [[c]] due:: 2026-12-18",
		"- [ ] [[d]] due:: 2026-12-19",
		"- [x] [[e]] due:: 2026-12-18 done:: 2026-12-18",
		"- [x] [[f]] due:: 2026-11-01",
		"- [ ] [[gone]] due:: 2026-12-18",
		"- [ ] [[g]] due:: someday",
	].join("\n");
	const counts = reviewCounts(parseReviewLog(file, (t) => t !== "gone"), TODAY);

	it("counts open reviews due today, not done or invalid ones", () => {
		expect(counts.dueToday).toBe(1);
	});
	it("counts open reviews due before today as overdue", () => {
		expect(counts.overdue).toBe(2);
	});
	it("counts invalid lines", () => {
		expect(counts.invalid).toBe(2);
	});
	it("the status-bar count is due today plus overdue", () => {
		expect(counts.due).toBe(3);
	});
	it("an empty log has nothing to count", () => {
		expect(reviewCounts(parseReviewLog("", allResolve), TODAY)).toEqual({ dueToday: 0, overdue: 0, due: 0, invalid: 0 });
	});
});

describe("items for a date", () => {
	it("returns open and done items due on that date, without overdue ones", () => {
		const items = parseReviewLog(
			[
				"- [ ] [[a]] due:: 2026-12-18",
				"- [ ] [[overdue]] due:: 2026-12-01",
				"- [x] [[b]] due:: 2026-12-18 done:: 2026-12-20",
				"- [ ] [[c]] due:: 2026-12-19",
			].join("\n"),
			allResolve,
		);
		expect(itemsForDate(items, "2026-12-18").map((e) => e.target)).toEqual(["a", "b"]);
	});

	it("an item ticked today in a past day's list stays listed, shown as done", () => {
		const file = "- [ ] [[late]] due:: 2026-12-01\n";
		const after = parseReviewLog(complete(file, 0), allResolve);
		expect(itemsForDate(after, "2026-12-01")).toEqual([
			expect.objectContaining({ target: "late", isDone: true, done: TODAY, due: "2026-12-01" }),
		]);
		expect(itemsForDate(after, TODAY)).toEqual([]);
	});

	it("lists a hand-ticked line without done:: as done on its date", () => {
		const items = parseReviewLog("- [x] [[hand]] due:: 2026-12-10\n", allResolve);
		expect(itemsForDate(items, "2026-12-10")).toEqual([expect.objectContaining({ isDone: true, done: "2026-12-10" })]);
	});

	it("leaves out lines whose due date can't be read", () => {
		const items = parseReviewLog("- [ ] [[bad]] due:: 2026-13-45\n", allResolve);
		expect(itemsForDate(items, "2026-13-45")).toEqual([]);
	});

	it("is empty for a date with nothing due", () => {
		expect(itemsForDate(parseReviewLog(FILE, allResolve), "2030-01-01")).toEqual([]);
	});
});

describe("add", () => {
	it("creates the header in an empty file", () => {
		expect(addReview("", { target: "lighthouse", due: "2027-01-01" })).toBe(`${HEADER}\n- [ ] [[lighthouse]] due:: 2027-01-01\n`);
	});

	it("keeps field-like text in the memo from changing the dates", () => {
		const text = addReview("", { target: "a", memo: "due:: 2020-01-01", due: "2027-01-01" });
		expect(parseReviewLog(text, allResolve)[0]).toMatchObject({ due: "2027-01-01", invalid: null });
	});
	it("writes the memo between the link and due::", () => {
		expect(addReview("", { target: "New laptop", memo: "worth it?", due: "2027-01-01" })).toContain("- [ ] [[New laptop]] worth it? due:: 2027-01-01\n");
	});

	it("appends at the end and preserves every other line byte-for-byte", () => {
		const out = addReview(FILE, { target: "new", due: "2027-01-01" });
		expect(out).toBe(`${FILE}- [ ] [[new]] due:: 2027-01-01\n`);
	});

	it("adds a newline first when the file doesn't end with one", () => {
		expect(addReview("x\r\ny", { target: "n", due: "2027-01-01" })).toBe("x\r\ny\n- [ ] [[n]] due:: 2027-01-01\n");
	});

	it("allows duplicates of the same target", () => {
		let text = addReview("", { target: "a", due: "2027-01-01" });
		text = addReview(text, { target: "a", due: "2027-01-01" });
		expect(parseReviewLog(text, allResolve).filter((e) => e.target === "a")).toHaveLength(2);
	});

	it("produces a line that parses back to the same review", () => {
		const text = addReview("", { target: "note#^abc", memo: "  multi\nline  ", due: "2027-01-01" });
		expect(parseReviewLog(text, allResolve)).toEqual([
			expect.objectContaining({ target: "note#^abc", kind: "block", memo: "multi line", due: "2027-01-01", isDone: false, invalid: null }),
		]);
	});
});

describe("complete", () => {
	const lineOf = (text: string, target: string) => parseReviewLog(text, allResolve).find((e) => e.target === target)!.line;

	it("ticks the line and writes done:: today, changing only that line", () => {
		const out = complete(FILE, lineOf(FILE, "New laptop"));
		expect(out).toBe(FILE.replace("- [ ] [[New laptop]] was it worth it? due:: 2027-03-15", "- [x] [[New laptop]] was it worth it? due:: 2027-03-15 done:: 2026-12-18"));
	});

	it("leaves the review done today", () => {
		const out = complete(FILE, lineOf(FILE, "lighthouse"));
		expect(parseReviewLog(out, allResolve).find((e) => e.target === "lighthouse")).toMatchObject({ isDone: true, done: TODAY, invalid: null });
	});

	it("keeps Windows line endings", () => {
		expect(complete("x\r\n- [ ] [[a]] due:: 2026-12-01\r\ny", 1)).toBe("x\r\n- [x] [[a]] due:: 2026-12-01 done:: 2026-12-18\r\ny");
	});

	it("replaces an existing done:: date rather than adding a second one", () => {
		expect(complete("- [ ] [[a]] due:: 2026-12-01 done:: bad", 0)).toBe("- [x] [[a]] due:: 2026-12-01 done:: 2026-12-18");
	});

	it("leaves the file unchanged for a line that isn't a review", () => {
		expect(complete(FILE, 3)).toBe(FILE);
	});
});

describe("reschedule", () => {
	it("rewrites only due::, keeping the link and the memo", () => {
		const out = reschedule(FILE, 4, "2027-06-01");
		expect(out).toBe(FILE.replace("was it worth it? due:: 2027-03-15", "was it worth it? due:: 2027-06-01"));
	});

	it("moves the review to the new date", () => {
		const out = reschedule(FILE, 2, "2027-01-05");
		expect(dashboardGroups(parseReviewLog(out, allResolve), TODAY).upcoming.map((e) => e.target)).toContain("lighthouse");
	});

	it("repairs a line with an unreadable due date", () => {
		const out = reschedule("- [ ] [[a]] why due:: someday\n", 0, "2027-01-05");
		expect(out).toBe("- [ ] [[a]] why due:: 2027-01-05\n");
		expect(parseReviewLog(out, allResolve)[0]).toMatchObject({ due: "2027-01-05", memo: "why", invalid: null });
	});

	it("repairs a line with an empty due:: field", () => {
		expect(reschedule("- [ ] [[a]] due::", 0, "2027-01-05")).toBe("- [ ] [[a]] due:: 2027-01-05");
	});

	it("repairs a line with no due:: by adding one at the end", () => {
		const out = reschedule("- [ ] [[a]] look again  \r\n", 0, "2027-01-05");
		expect(out).toBe("- [ ] [[a]] look again due:: 2027-01-05\r\n");
		expect(parseReviewLog(out, allResolve)[0]).toMatchObject({ memo: "look again", due: "2027-01-05", invalid: null });
	});

	it("leaves the file unchanged for a line that isn't a review", () => {
		expect(reschedule(FILE, 0, "2027-01-05")).toBe(FILE);
	});
});

describe("edit a review item", () => {
	const edit = (text: string, line: number, changes: { due?: string; memo?: string }) => editReviewItem(text, at(text, line), changes).text;

	it("changes the due date and the memo in one go", () => {
		expect(edit("- [ ] [[a]] old due:: 2027-01-01\n", 0, { due: "2027-02-01", memo: "new" })).toBe("- [ ] [[a]] new due:: 2027-02-01\n");
	});
	it("leaves the memo alone when only the date is given", () => {
		expect(edit("- [ ] [[a]] keep due:: 2027-01-01", 0, { due: "2027-02-01" })).toBe("- [ ] [[a]] keep due:: 2027-02-01");
	});
	it("leaves the date alone when only the memo is given", () => {
		expect(edit("- [ ] [[a]] old due:: 2025-01-01", 0, { memo: "new" })).toBe("- [ ] [[a]] new due:: 2025-01-01");
	});
	it("refuses when the line no longer holds that review item", () => {
		const ref = at(FILE, 4);
		const edited = FILE.replace("2027-03-15", "2027-04-01");
		expect(editReviewItem(edited, ref, { due: "2027-05-01", memo: "x" })).toEqual({ text: edited, error: "changed" });
	});
});

describe("edit memo", () => {
	const edit = (text: string, line: number, memo: string) => editReviewItem(text, at(text, line), { memo }).text;

	it("replaces the memo, keeping the link, dates and other lines", () => {
		const out = edit(FILE, 4, "did I use it?");
		expect(out).toBe(FILE.replace("was it worth it?", "did I use it?"));
	});
	it("adds a memo to a review item without one", () => {
		expect(edit("- [ ] [[a]] due:: 2027-01-01\n", 0, "look again")).toBe("- [ ] [[a]] look again due:: 2027-01-01\n");
	});
	it("removes the memo when given empty text", () => {
		expect(edit("- [ ] [[a]] old memo due:: 2027-01-01", 0, "  ")).toBe("- [ ] [[a]] due:: 2027-01-01");
	});
	it("collapses line breaks and extra spaces", () => {
		expect(edit("- [ ] [[a]] due:: 2027-01-01", 0, "  two\nlines  ")).toBe("- [ ] [[a]] two lines due:: 2027-01-01");
	});
	it("works on a done review item, keeping done::", () => {
		expect(edit("- [x] [[a]] due:: 2026-01-01 done:: 2026-01-05", 0, "worth it")).toBe(
			"- [x] [[a]] worth it due:: 2026-01-01 done:: 2026-01-05",
		);
	});
	it("keeps an aliased link and a CRLF line ending", () => {
		expect(edit("- [ ] [[a|Alias]] old due:: 2027-01-01\r\n", 0, "new")).toBe("- [ ] [[a|Alias]] new due:: 2027-01-01\r\n");
	});
	it("keeps field-like text in the memo from changing the dates", () => {
		const out = edit("- [ ] [[a]] due:: 2027-01-01", 0, "check due:: later, done::x");
		expect(parseReviewLog(out, allResolve)[0]).toMatchObject({ due: "2027-01-01", isDone: false, invalid: null });
		expect(parseReviewLog(out, allResolve)[0]!.memo).toContain("check due");
	});
	it("refuses when the line no longer holds that review item", () => {
		const ref = at(FILE, 4);
		const edited = FILE.replace("2027-03-15", "2027-04-01");
		expect(editReviewItem(edited, ref, { memo: "x" })).toEqual({ text: edited, error: "changed" });
	});
});

describe("delete", () => {
	it("removes only that review item's line; every other line stays byte-for-byte", () => {
		expect(deleteReviewItem(FILE, at(FILE, 4)).text).toBe(
			[
				HEADER,
				"",
				"- [ ] [[lighthouse]] due:: 2025-05-23",
				"Some free text the user wrote.",
				"- [x] [[reading MOC#^a1b2c3d]] due:: 2025-06-02 done:: 2025-06-04",
				"- [ ] [[website project#Lessons learnt]] due:: 2026-12-18",
				"",
			].join("\n"),
		);
	});

	it("undo puts the exact line back where it was", () => {
		const result = deleteReviewItem(FILE, at(FILE, 4));
		if (result.error) throw new Error(result.error);
		expect(restoreDeleted(result.text, result.deleted)).toBe(FILE);
	});

	it("undo adds the line at the end when the file has since shrunk below where it was", () => {
		const shrunk = "- [ ] [[a]] due:: 2026-12-01\n";
		expect(restoreDeleted(shrunk, { line: 4, text: "- [ ] [[x]] due:: 2027-01-01" })).toBe(
			"- [ ] [[a]] due:: 2026-12-01\n- [ ] [[x]] due:: 2027-01-01\n",
		);
	});

	it("undo into a file emptied since adds just the line, without a header", () => {
		expect(restoreDeleted("", { line: 4, text: "- [ ] [[x]] due:: 2027-01-01" })).toBe("- [ ] [[x]] due:: 2027-01-01\n");
	});
});

describe("changes to a line that moved on", () => {
	const LOG = ["- [ ] [[a]] due:: 2026-12-01", "- [ ] [[a]] due:: 2026-12-05", "- [ ] [[b]] due:: someday"].join("\n");
	const [first, second, broken] = parseReviewLog(LOG, allResolve);

	it("a change to the review as last read goes through", () => {
		expect(completeReview(LOG, first!, TODAY)).toEqual({ text: complete(LOG, 0), error: null });
		expect(editReviewItem(LOG, second!, { due: "2027-01-01" }).error).toBeNull();
	});

	it("leaves the file unchanged when another review of the same target now sits on that line", () => {
		const edited = LOG.split("\n").slice(1).join("\n");
		expect(completeReview(edited, first!, TODAY)).toEqual({ text: edited, error: "changed" });
		expect(editReviewItem(edited, first!, { due: "2027-01-01" })).toEqual({ text: edited, error: "changed" });
		expect(deleteReviewItem(edited, first!)).toMatchObject({ text: edited, error: "changed" });
	});

	it("leaves the file unchanged when the line's due date changed", () => {
		const edited = LOG.replace("2026-12-01", "2026-12-09");
		expect(completeReview(edited, first!, TODAY)).toEqual({ text: edited, error: "changed" });
	});

	it("leaves the file unchanged when the review was ticked meanwhile", () => {
		const ticked = complete(LOG, 0);
		expect(completeReview(ticked, first!, TODAY)).toEqual({ text: ticked, error: "changed" });
		expect(editReviewItem(ticked, first!, { due: "2027-01-01" })).toEqual({ text: ticked, error: "changed" });
	});

	it("leaves the file unchanged when the line is no longer a review", () => {
		const edited = LOG.replace("- [ ] [[a]] due:: 2026-12-01", "just text");
		expect(completeReview(edited, first!, TODAY)).toEqual({ text: edited, error: "changed" });
		expect(deleteReviewItem(edited, first!)).toMatchObject({ text: edited, error: "changed" });
	});

	it("refuses to complete a review without a readable due date", () => {
		expect(completeReview(LOG, broken!, TODAY)).toEqual({ text: LOG, error: "noDue" });
	});

	it("can still reschedule a review without a readable due date", () => {
		expect(editReviewItem(LOG, broken!, { due: "2027-01-01" })).toEqual({ text: LOG.replace("someday", "2027-01-01"), error: null });
	});
});

describe("open reviews for a note", () => {
	const LOG = [
		HEADER,
		"- [ ] [[lighthouse#Later]] heading due:: 2027-02-01",
		"- [ ] [[other]] due:: 2025-01-01",
		"- [ ] [[lighthouse]] note due:: 2027-01-10",
		"- [x] [[lighthouse]] done already due:: 2024-01-01 done:: 2024-01-02",
		"- [ ] [[travel/lighthouse#^abc123|alias]] block due:: 2026-11-30",
		"- [ ] [[lighthouse]] no date yet due:: someday",
		"- [ ] [[lighthouse]] again due:: 2027-01-10",
	].join("\n");
	// The resolver maps a link path (no #subpath) to the note it opens.
	const isLighthouse = (linkpath: string) => linkpath === "lighthouse" || linkpath === "travel/lighthouse";

	it("includes the note's own, block and heading reviews, oldest due first", () => {
		const open = openReviewsForNote(parseReviewLog(LOG, allResolve), isLighthouse);
		expect(open.map((e) => e.memo)).toEqual(["block", "note", "again", "heading"]);
	});

	it("leaves out done reviews, invalid lines and other notes' reviews", () => {
		const open = openReviewsForNote(parseReviewLog(LOG, allResolve), isLighthouse);
		expect(open.every((e) => !e.isDone && !e.invalid && e.target.includes("lighthouse"))).toBe(true);
	});

	it("passes only the link path to the resolver, without #subpath or alias", () => {
		const seen: string[] = [];
		openReviewsForNote(parseReviewLog(LOG, allResolve), (p) => (seen.push(p), false));
		expect(seen).toContain("travel/lighthouse");
		expect(seen.some((p) => p.includes("#") || p.includes("|"))).toBe(false);
	});

	it("is empty when the note has no open reviews", () => {
		expect(openReviewsForNote(parseReviewLog(LOG, allResolve), (p) => p === "nothing")).toEqual([]);
	});

	it("the chosen one can be completed without touching the others", () => {
		const [oldest] = openReviewsForNote(parseReviewLog(LOG, allResolve), isLighthouse);
		const out = completeReview(LOG, oldest!, TODAY).text;
		const after = openReviewsForNote(parseReviewLog(out, allResolve), isLighthouse);
		expect(after.map((e) => e.memo)).toEqual(["note", "again", "heading"]);
	});
});

describe("finding text", () => {
	it("finds every occurrence of the phrase, whatever its case", () => {
		expect(findMatches("Lighthouse trip: the lighthouse", "lightHOUSE")).toEqual([
			{ start: 0, end: 10 },
			{ start: 21, end: 31 },
		]);
	});

	it("an empty query matches nothing", () => {
		expect(findMatches("", "")).toEqual([]);
	});

	it("matches the exact phrase, spaces and punctuation included", () => {
		expect(findMatches("was it worth it? (yes)", "it? (")).toEqual([{ start: 13, end: 18 }]);
		expect(findMatches("worth  it", "worth it")).toEqual([]);
	});

	it("positions stay right after a letter that gets longer in lower case", () => {
		expect(findMatches("İstanbul trip", "trip")).toEqual([{ start: 9, end: 13 }]);
	});
});
