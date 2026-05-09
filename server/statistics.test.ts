import { describe, expect, it } from "vitest";

/**
 * Tests for admin statistics aggregation logic.
 * These test the pure data-shaping functions used by the getStatistics endpoint.
 */

interface DailyData {
  date: string;
  confirmed: number;
  cancelled: number;
  completed: number;
}

interface Appointment {
  appointmentDate: number;
  status: string;
  serviceType: string;
  hasStorage: boolean;
  timeSlot: string;
}

// Replicate the aggregation logic from the getStatistics endpoint
function aggregateDailyData(year: number, month: number, appointments: Appointment[]): DailyData[] {
  const lastDay = new Date(year, month, 0).getDate();
  const dailyData: Record<string, DailyData> = {};

  for (let d = 1; d <= lastDay; d++) {
    const key = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    dailyData[key] = { date: key, confirmed: 0, cancelled: 0, completed: 0 };
  }

  for (const apt of appointments) {
    const dObj = new Date(apt.appointmentDate);
    const key = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(2, "0")}-${String(dObj.getDate()).padStart(2, "0")}`;
    if (dailyData[key]) {
      if (apt.status === "confirmed") dailyData[key].confirmed++;
      else if (apt.status === "cancelled") dailyData[key].cancelled++;
      else if (apt.status === "completed") dailyData[key].completed++;
    }
  }

  return Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date));
}

function aggregateServiceBreakdown(appointments: Appointment[]) {
  const result = { reifenmontage: 0, raedermontage: 0 };
  for (const apt of appointments) {
    if (apt.status !== "cancelled") {
      if (apt.serviceType === "reifenmontage") result.reifenmontage++;
      else result.raedermontage++;
    }
  }
  return result;
}

function aggregateStorageBreakdown(appointments: Appointment[]) {
  const result = { stored: 0, notStored: 0 };
  for (const apt of appointments) {
    if (apt.status !== "cancelled") {
      if (apt.hasStorage) result.stored++;
      else result.notStored++;
    }
  }
  return result;
}

function aggregatePopularSlots(appointments: Appointment[]) {
  const timeSlotCounts: Record<string, number> = {};
  for (const apt of appointments) {
    if (apt.status !== "cancelled") {
      timeSlotCounts[apt.timeSlot] = (timeSlotCounts[apt.timeSlot] || 0) + 1;
    }
  }
  return Object.entries(timeSlotCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([slot, count]) => ({ slot, count }));
}

// Helper to create a test appointment
function makeApt(day: number, status: string, serviceType: string, hasStorage: boolean, timeSlot: string): Appointment {
  return {
    appointmentDate: new Date(2026, 3, day).getTime(), // April 2026
    status,
    serviceType,
    hasStorage,
    timeSlot,
  };
}

describe("Statistics Aggregation", () => {
  const testAppointments: Appointment[] = [
    makeApt(1, "confirmed", "reifenmontage", true, "08:00"),
    makeApt(1, "confirmed", "raedermontage", false, "09:00"),
    makeApt(1, "cancelled", "reifenmontage", true, "10:00"),
    makeApt(2, "completed", "reifenmontage", true, "08:00"),
    makeApt(2, "confirmed", "raedermontage", true, "08:00"),
    makeApt(5, "confirmed", "reifenmontage", false, "14:00"),
    makeApt(10, "confirmed", "raedermontage", false, "08:00"),
    makeApt(10, "completed", "reifenmontage", true, "09:00"),
    makeApt(15, "cancelled", "raedermontage", false, "11:00"),
    makeApt(20, "confirmed", "reifenmontage", true, "08:00"),
  ];

  describe("aggregateDailyData", () => {
    it("should create entries for all days in the month", () => {
      const result = aggregateDailyData(2026, 4, []);
      expect(result).toHaveLength(30); // April has 30 days
    });

    it("should create entries for February correctly", () => {
      const result = aggregateDailyData(2026, 2, []);
      expect(result).toHaveLength(28); // 2026 is not a leap year
    });

    it("should aggregate appointments by day and status", () => {
      const result = aggregateDailyData(2026, 4, testAppointments);
      const day1 = result.find(d => d.date === "2026-04-01");
      expect(day1).toEqual({ date: "2026-04-01", confirmed: 2, cancelled: 1, completed: 0 });

      const day2 = result.find(d => d.date === "2026-04-02");
      expect(day2).toEqual({ date: "2026-04-02", confirmed: 1, cancelled: 0, completed: 1 });

      const day10 = result.find(d => d.date === "2026-04-10");
      expect(day10).toEqual({ date: "2026-04-10", confirmed: 1, cancelled: 0, completed: 1 });
    });

    it("should return sorted results by date", () => {
      const result = aggregateDailyData(2026, 4, testAppointments);
      expect(result[0].date).toBe("2026-04-01");
      expect(result[result.length - 1].date).toBe("2026-04-30");
    });

    it("should handle days with no appointments as zeros", () => {
      const result = aggregateDailyData(2026, 4, testAppointments);
      const day3 = result.find(d => d.date === "2026-04-03");
      expect(day3).toEqual({ date: "2026-04-03", confirmed: 0, cancelled: 0, completed: 0 });
    });
  });

  describe("aggregateServiceBreakdown", () => {
    it("should count service types excluding cancelled", () => {
      const result = aggregateServiceBreakdown(testAppointments);
      // Active reifenmontage: day1, day2-completed, day5, day10-completed, day20 = 5 (day1 cancelled excluded)
      // Active raedermontage: day1, day2, day10 = 3 (day15 cancelled excluded)
      expect(result.reifenmontage).toBe(5);
      expect(result.raedermontage).toBe(3);
    });

    it("should return zeros for empty input", () => {
      const result = aggregateServiceBreakdown([]);
      expect(result).toEqual({ reifenmontage: 0, raedermontage: 0 });
    });

    it("should exclude all cancelled appointments", () => {
      const allCancelled = [
        makeApt(1, "cancelled", "reifenmontage", false, "08:00"),
        makeApt(2, "cancelled", "raedermontage", false, "09:00"),
      ];
      const result = aggregateServiceBreakdown(allCancelled);
      expect(result).toEqual({ reifenmontage: 0, raedermontage: 0 });
    });
  });

  describe("aggregateStorageBreakdown", () => {
    it("should count storage status excluding cancelled", () => {
      const result = aggregateStorageBreakdown(testAppointments);
      // Active with storage: day1-reifen, day2-reifen, day2-raeder, day10-reifen, day20-reifen = 5
      // Active without storage: day1-raeder, day5-reifen, day10-raeder = 3
      expect(result.stored).toBe(5);
      expect(result.notStored).toBe(3);
    });

    it("should return zeros for empty input", () => {
      const result = aggregateStorageBreakdown([]);
      expect(result).toEqual({ stored: 0, notStored: 0 });
    });
  });

  describe("aggregatePopularSlots", () => {
    it("should rank time slots by popularity", () => {
      const result = aggregatePopularSlots(testAppointments);
      // 08:00 appears 5 times active (day1, day2-completed, day2-confirmed, day10, day20), 09:00 appears 2 times (active)
      expect(result[0].slot).toBe("08:00");
      expect(result[0].count).toBe(5);
      expect(result[1].slot).toBe("09:00");
      expect(result[1].count).toBe(2);
    });

    it("should limit to top 10 slots", () => {
      const manySlots: Appointment[] = [];
      for (let h = 7; h <= 19; h++) {
        const slot = `${String(h).padStart(2, "0")}:00`;
        manySlots.push(makeApt(1, "confirmed", "reifenmontage", false, slot));
      }
      const result = aggregatePopularSlots(manySlots);
      expect(result.length).toBeLessThanOrEqual(10);
    });

    it("should exclude cancelled appointments from slot counts", () => {
      const apts = [
        makeApt(1, "cancelled", "reifenmontage", false, "08:00"),
        makeApt(1, "cancelled", "reifenmontage", false, "08:00"),
        makeApt(1, "confirmed", "reifenmontage", false, "09:00"),
      ];
      const result = aggregatePopularSlots(apts);
      expect(result).toHaveLength(1);
      expect(result[0].slot).toBe("09:00");
      expect(result[0].count).toBe(1);
    });

    it("should return empty array for no active appointments", () => {
      const result = aggregatePopularSlots([]);
      expect(result).toEqual([]);
    });
  });

  describe("Total counts", () => {
    it("should calculate total, active, and cancelled correctly", () => {
      const total = testAppointments.length;
      const active = testAppointments.filter(a => a.status !== "cancelled").length;
      const cancelled = testAppointments.filter(a => a.status === "cancelled").length;

      expect(total).toBe(10);
      expect(active).toBe(8);
      expect(cancelled).toBe(2);
    });
  });
});
