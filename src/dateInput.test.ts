import { describe, expect, it } from "vitest";
import { parseDateInput } from "./dateInput";

// Friday 18 December 2026.
const TODAY = "2026-12-18";

function resolve(input: string, today = TODAY, weekStart = 0): string | null {
	const r = parseDateInput(input, today, { weekStart });
	return r.ok ? r.date : null;
}

describe("short durations", () => {
	it.each([
		["1d", "2026-12-19"],
		["45d", "2027-02-01"],
		["2w", "2027-01-01"],
		["3m", "2027-03-18"],
		["1y", "2027-12-18"],
		["3 months", "2027-03-18"],
		[" 2W ", "2027-01-01"],
	])("%s resolves from today", (input, expected) => {
		expect(resolve(input)).toBe(expected);
	});

	it("clamps month arithmetic to the end of the month", () => {
		expect(resolve("1m", "2027-01-31")).toBe("2027-02-28");
		expect(resolve("1m", "2028-01-31")).toBe("2028-02-29");
		expect(resolve("3m", "2027-11-30")).toBe("2028-02-29");
		expect(resolve("1y", "2028-02-29")).toBe("2029-02-28");
	});

	it("rejects a zero duration", () => {
		expect(resolve("0d")).toBeNull();
		expect(resolve("0m")).toBeNull();
	});
});

describe("exact dates", () => {
	it("accepts YYYY-MM-DD", () => {
		expect(resolve("2027-06-01")).toBe("2027-06-01");
	});

	it("accepts today's date", () => {
		expect(resolve(TODAY)).toBe(TODAY);
	});

	it("rejects impossible dates", () => {
		expect(resolve("2027-02-30")).toBeNull();
		expect(resolve("2027-13-01")).toBeNull();
		expect(resolve("2027-02-29")).toBeNull();
	});

	it("rejects past dates", () => {
		expect(resolve("2026-12-17")).toBeNull();
		expect(parseDateInput("2020-01-01", TODAY)).toEqual({ ok: false, reason: "past" });
	});
});

describe("natural language (chrono-node)", () => {
	it.each([
		["today", "2026-12-18"],
		["tomorrow", "2026-12-19"],
		["next friday", "2026-12-25"],
		["in 3 weeks", "2027-01-08"],
		["Jan 5", "2027-01-05"],
		["December 25th", "2026-12-25"],
		["Next Friday", "2026-12-25"],
	])("%s", (input, expected) => {
		expect(resolve(input)).toBe(expected);
	});

	it("resolves an ambiguous date to its next future occurrence", () => {
		expect(resolve("Jan 5")).toBe("2027-01-05");
		expect(resolve("December 1st")).toBe("2027-12-01");
	});
});

describe("ported Natural Language Dates rules", () => {
	it("this week is the start of the current week, using the given week start", () => {
		// Sunday 20 December 2026 with Sunday as week start.
		expect(resolve("this week", "2026-12-20", 0)).toBe("2026-12-20");
		// Monday 21 December 2026 with Monday as week start.
		expect(resolve("this week", "2026-12-21", 1)).toBe("2026-12-21");
	});

	it("next week is the start of next week, using the given week start", () => {
		expect(resolve("next week", TODAY, 0)).toBe("2026-12-20");
		expect(resolve("next week", TODAY, 1)).toBe("2026-12-21");
		// On a week-start day, next week is seven days on.
		expect(resolve("next week", "2026-12-21", 1)).toBe("2026-12-28");
	});

	it("next month is the first of next month", () => {
		expect(resolve("next month")).toBe("2027-01-01");
		expect(resolve("next month", "2027-01-31")).toBe("2027-02-01");
	});

	it("next year is the first of next year", () => {
		expect(resolve("next year")).toBe("2027-01-01");
		expect(resolve("next year", "2027-06-15")).toBe("2028-01-01");
	});

	it("last day of / end of <month> is that month's last day", () => {
		expect(resolve("end of February")).toBe("2027-02-28");
		expect(resolve("last day of February", "2027-03-01")).toBe("2028-02-29");
		expect(resolve("end of december")).toBe("2026-12-31");
		expect(resolve("last day of April")).toBe("2027-04-30");
	});

	it("keeps an explicit year in last day of / end of <month>", () => {
		expect(resolve("end of February 2028")).toBe("2028-02-29");
		expect(parseDateInput("end of February 2026", TODAY)).toEqual({ ok: false, reason: "past" });
	});

	it("mid <month> is the 15th of that month", () => {
		expect(resolve("mid March")).toBe("2027-03-15");
		expect(resolve("mid january")).toBe("2027-01-15");
	});
});

describe("rejected input", () => {
	it.each(["soon", "", "   ", "next friday please call", "blah 3m", "-1d"])(
		"%j is rejected",
		(input) => {
			expect(resolve(input)).toBeNull();
		},
	);

	it("rejects natural-language dates in the past", () => {
		// "this week" mid-week points at a day already gone.
		expect(parseDateInput("this week", TODAY, { weekStart: 1 })).toEqual({ ok: false, reason: "past" });
		expect(parseDateInput("yesterday", TODAY)).toEqual({ ok: false, reason: "past" });
	});

	it("says why input was rejected", () => {
		expect(parseDateInput("soon", TODAY)).toEqual({ ok: false, reason: "unrecognised" });
		expect(parseDateInput("2027-02-30", TODAY)).toEqual({ ok: false, reason: "unrecognised" });
		expect(parseDateInput("0d", TODAY)).toEqual({ ok: false, reason: "unrecognised" });
		expect(parseDateInput("  ", TODAY)).toEqual({ ok: false, reason: "empty" });
	});
});
