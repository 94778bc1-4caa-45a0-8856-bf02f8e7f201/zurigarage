import { describe, expect, it } from "vitest";
import { getZurichHolidays, isZurichHoliday, isWeekend } from "../shared/booking";

describe("Zürich Holidays", () => {
  it("returns correct number of holidays for a year", () => {
    const holidays = getZurichHolidays(2026);
    // 10 fixed/movable + 2 local (Sechseläuten, Knabenschiessen) = 12
    expect(holidays.length).toBe(12);
  });

  it("includes Neujahr on January 1st", () => {
    const holidays = getZurichHolidays(2026);
    const neujahr = holidays.find((h) => h.name === "Neujahr");
    expect(neujahr).toBeDefined();
    expect(neujahr!.date).toBe("2026-01-01");
  });

  it("includes Berchtoldstag on January 2nd", () => {
    const holidays = getZurichHolidays(2026);
    const berchtoldstag = holidays.find((h) => h.name === "Berchtoldstag");
    expect(berchtoldstag).toBeDefined();
    expect(berchtoldstag!.date).toBe("2026-01-02");
  });

  it("computes Easter-based holidays correctly for 2026", () => {
    // Easter 2026 is April 5
    const holidays = getZurichHolidays(2026);

    const karfreitag = holidays.find((h) => h.name === "Karfreitag");
    expect(karfreitag).toBeDefined();
    expect(karfreitag!.date).toBe("2026-04-03"); // Good Friday = Easter - 2

    const ostermontag = holidays.find((h) => h.name === "Ostermontag");
    expect(ostermontag).toBeDefined();
    expect(ostermontag!.date).toBe("2026-04-06"); // Easter Monday = Easter + 1

    const auffahrt = holidays.find((h) => h.name === "Auffahrt");
    expect(auffahrt).toBeDefined();
    expect(auffahrt!.date).toBe("2026-05-14"); // Ascension = Easter + 39

    const pfingstmontag = holidays.find((h) => h.name === "Pfingstmontag");
    expect(pfingstmontag).toBeDefined();
    expect(pfingstmontag!.date).toBe("2026-05-24"); // Whit Monday = Easter + 49
  });

  it("includes Tag der Arbeit on May 1st", () => {
    const holidays = getZurichHolidays(2026);
    const mai = holidays.find((h) => h.name === "Tag der Arbeit");
    expect(mai).toBeDefined();
    expect(mai!.date).toBe("2026-05-01");
  });

  it("includes Bundesfeier on August 1st", () => {
    const holidays = getZurichHolidays(2026);
    const bundesfeier = holidays.find((h) => h.name === "Bundesfeier");
    expect(bundesfeier).toBeDefined();
    expect(bundesfeier!.date).toBe("2026-08-01");
  });

  it("includes Weihnachtstag and Stephanstag", () => {
    const holidays = getZurichHolidays(2026);
    const weihnachten = holidays.find((h) => h.name === "Weihnachtstag");
    expect(weihnachten).toBeDefined();
    expect(weihnachten!.date).toBe("2026-12-25");

    const stephanstag = holidays.find((h) => h.name === "Stephanstag");
    expect(stephanstag).toBeDefined();
    expect(stephanstag!.date).toBe("2026-12-26");
  });

  it("includes Sechseläuten (third Monday in April)", () => {
    const holidays = getZurichHolidays(2026);
    const sechselaeuten = holidays.find((h) => h.name === "Sechseläuten");
    expect(sechselaeuten).toBeDefined();
    // April 2026: 1st is Wednesday, first Monday is 6th, third Monday is 20th
    expect(sechselaeuten!.date).toBe("2026-04-20");
  });

  it("includes Knabenschiessen (second Monday in September)", () => {
    const holidays = getZurichHolidays(2026);
    const knabenschiessen = holidays.find((h) => h.name === "Knabenschiessen");
    expect(knabenschiessen).toBeDefined();
    // September 2026: 1st is Tuesday, first Monday is 7th, second Monday is 14th
    expect(knabenschiessen!.date).toBe("2026-09-14");
  });

  it("works for different years (2025)", () => {
    const holidays = getZurichHolidays(2025);
    expect(holidays.length).toBe(12);
    // Easter 2025 is April 20
    const karfreitag = holidays.find((h) => h.name === "Karfreitag");
    expect(karfreitag!.date).toBe("2025-04-18");
  });

  it("works for different years (2027)", () => {
    const holidays = getZurichHolidays(2027);
    expect(holidays.length).toBe(12);
    // Easter 2027 is March 28
    const ostermontag = holidays.find((h) => h.name === "Ostermontag");
    expect(ostermontag!.date).toBe("2027-03-29");
  });
});

describe("isZurichHoliday", () => {
  it("returns true for a known holiday", () => {
    const result = isZurichHoliday("2026-01-01");
    expect(result.isHoliday).toBe(true);
    expect(result.name).toBe("Neujahr");
  });

  it("returns false for a regular day", () => {
    const result = isZurichHoliday("2026-03-10");
    expect(result.isHoliday).toBe(false);
    expect(result.name).toBeUndefined();
  });

  it("returns true for Karfreitag 2026", () => {
    const result = isZurichHoliday("2026-04-03");
    expect(result.isHoliday).toBe(true);
    expect(result.name).toBe("Karfreitag");
  });
});

describe("isWeekend", () => {
  it("returns true for Saturday", () => {
    // April 18, 2026 is a Saturday
    expect(isWeekend(new Date(2026, 3, 18))).toBe(true);
  });

  it("returns true for Sunday", () => {
    // April 19, 2026 is a Sunday
    expect(isWeekend(new Date(2026, 3, 19))).toBe(true);
  });

  it("returns false for Monday", () => {
    // April 20, 2026 is a Monday
    expect(isWeekend(new Date(2026, 3, 20))).toBe(false);
  });

  it("returns false for Wednesday", () => {
    // April 22, 2026 is a Wednesday
    expect(isWeekend(new Date(2026, 3, 22))).toBe(false);
  });

  it("returns false for Friday", () => {
    // April 17, 2026 is a Friday
    expect(isWeekend(new Date(2026, 3, 17))).toBe(false);
  });
});
