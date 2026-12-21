import { describe, expect, it } from "vitest";
import { HEADER, parseReviewLog, planImport } from "./reviewlog";

const allResolve = () => true;

const NOTES = [
	{
		date: "2025-05-23",
		text: ["# 23-05-25", "", "## Misc", "- [ ] Review: [[lighthouse]]", "- [x] Review: [[reading MOC#^a1b2c3d]]", "- [ ] buy milk", ""].join("\n"),
	},
	{ date: "2025-06-02", text: "## Misc\n- [X] Review: [[old trip|the trip]]\n" },
];

describe("import planning", () => {
	it("open old lines become open reviews due on their daily note's date", () => {
		const plan = planImport("", NOTES);
		expect(parseReviewLog(plan.text, allResolve)[0]).toMatchObject({ target: "lighthouse", due: "2025-05-23", isDone: false, invalid: null });
	});

	it("ticked old lines, including block links, become done reviews with done = due", () => {
		const items = parseReviewLog(planImport("", NOTES).text, allResolve);
		expect(items[1]).toMatchObject({ target: "reading MOC#^a1b2c3d", kind: "block", due: "2025-05-23", done: "2025-05-23", isDone: true });
		expect(items[2]).toMatchObject({ target: "old trip", due: "2025-06-02", done: "2025-06-02", isDone: true });
	});

	it("ignores lines that aren't old review lines", () => {
		const plan = planImport("", NOTES);
		expect(parseReviewLog(plan.text, allResolve)).toHaveLength(3);
		expect(plan.newCount).toBe(3);
		expect(plan.alreadyImported).toBe(0);
	});

	it("into an empty log, writes the header then the imported lines", () => {
		expect(planImport("", NOTES).text).toBe(
			[
				HEADER,
				"- [ ] [[lighthouse]] due:: 2025-05-23",
				"- [x] [[reading MOC#^a1b2c3d]] due:: 2025-05-23 done:: 2025-05-23",
				"- [x] [[old trip]] due:: 2025-06-02 done:: 2025-06-02",
				"",
			].join("\n"),
		);
	});

	it("appends at the end and leaves existing lines byte-for-byte", () => {
		const log = `${HEADER}\nmy notes  \n- [ ] [[other]] due:: 2027-01-01`;
		const plan = planImport(log, [{ date: "2025-05-23", text: "- [ ] Review: [[lighthouse]]" }]);
		expect(plan.text).toBe(`${log}\n- [ ] [[lighthouse]] due:: 2025-05-23\n`);
	});

	it("counts items with the same target and due date as already imported and skips them", () => {
		const log = `${HEADER}\n- [x] [[lighthouse]] due:: 2025-05-23 done:: 2025-07-01\n`;
		const plan = planImport(log, NOTES);
		expect(plan.alreadyImported).toBe(1);
		expect(plan.newCount).toBe(2);
		expect(parseReviewLog(plan.text, allResolve).filter((e) => e.target === "lighthouse")).toHaveLength(1);
	});

	it("the same target on a different date is new", () => {
		const log = `${HEADER}\n- [ ] [[lighthouse]] due:: 2026-01-01\n`;
		expect(planImport(log, [{ date: "2025-05-23", text: "- [ ] Review: [[lighthouse]]" }]).newCount).toBe(1);
	});

	it("a second run adds nothing", () => {
		const first = planImport("", NOTES);
		const second = planImport(first.text, NOTES);
		expect(second).toEqual({ alreadyImported: 3, newCount: 0, text: first.text });
	});

	it("an old line repeated in the same note is imported once", () => {
		const plan = planImport("", [{ date: "2025-05-23", text: "- [ ] Review: [[a]]\n- [ ] Review: [[a]]" }]);
		expect(plan.newCount).toBe(1);
		expect(plan.alreadyImported).toBe(0);
		expect(parseReviewLog(plan.text, allResolve)).toHaveLength(1);
	});

	it("an old line repeated across a run is counted once, as already imported only if the log had it", () => {
		const log = `${HEADER}\n- [ ] [[a]] due:: 2025-05-23\n`;
		const plan = planImport(log, [{ date: "2025-05-23", text: "- [ ] Review: [[a]]\n- [x] Review: [[a]]" }]);
		expect(plan).toMatchObject({ alreadyImported: 1, newCount: 0 });
	});

	it("with nothing to import, the log text is unchanged", () => {
		expect(planImport("", [{ date: "2025-05-23", text: "just a note" }])).toEqual({ alreadyImported: 0, newCount: 0, text: "" });
	});
});
