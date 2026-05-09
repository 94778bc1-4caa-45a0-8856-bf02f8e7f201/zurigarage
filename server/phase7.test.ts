import { describe, expect, it } from "vitest";
import {
  calculatePrice,
  PRICES_RAEDERMONTAGE,
  PRICES_REIFENMONTAGE_EINGELAGERT,
  PRICES_REIFENMONTAGE_EXTERN,
  PRICES_EXTRAS,
  DEFAULT_BUSINESS_HOURS,
  RIM_TYPES,
  TIRE_SOURCE,
  VEHICLE_TYPES,
} from "../shared/booking";

// ─── Price Calculation Tests ────────────────────────────────────────────────

describe("calculatePrice", () => {
  describe("Rädermontage (Komplettradwechsel)", () => {
    it("calculates Stahlfelgen price for 4 wheels", () => {
      const result = calculatePrice({
        serviceType: "raedermontage",
        rimType: "stahlfelgen",
        wheelCount: 4,
      });
      expect(result.pricePerUnit).toBe(23.0);
      expect(result.totalPrice).toBe(92.0);
      expect(result.runflatExtra).toBe(0);
      expect(result.label).toContain("Stahlfelgen");
    });

    it("calculates Alufelgen price for 4 wheels", () => {
      const result = calculatePrice({
        serviceType: "raedermontage",
        rimType: "alufelgen",
        wheelCount: 4,
      });
      expect(result.pricePerUnit).toBe(25.0);
      expect(result.totalPrice).toBe(100.0);
      expect(result.runflatExtra).toBe(0);
    });

    it("calculates for 2 wheels", () => {
      const result = calculatePrice({
        serviceType: "raedermontage",
        rimType: "stahlfelgen",
        wheelCount: 2,
      });
      expect(result.totalPrice).toBe(46.0);
    });

    it("defaults to 4 wheels when not specified", () => {
      const result = calculatePrice({
        serviceType: "raedermontage",
        rimType: "alufelgen",
      });
      expect(result.totalPrice).toBe(100.0);
    });
  });

  describe("Reifenmontage - Eingelagert", () => {
    it("calculates Stahlfelgen eingelagert price", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "stahlfelgen",
        tireSource: "eingelagert",
        wheelCount: 4,
      });
      expect(result.pricePerUnit).toBe(25.0);
      expect(result.totalPrice).toBe(100.0);
    });

    it("calculates Alufelgen bis 17 Zoll eingelagert price", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "alufelgen",
        tireSource: "eingelagert",
        sizeCategory: "bis_17",
        wheelCount: 4,
      });
      expect(result.pricePerUnit).toBe(29.0);
      expect(result.totalPrice).toBe(116.0);
    });

    it("calculates Alufelgen ab 18 Zoll eingelagert price", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "alufelgen",
        tireSource: "eingelagert",
        sizeCategory: "ab_18",
        wheelCount: 4,
      });
      expect(result.pricePerUnit).toBe(45.0);
      expect(result.totalPrice).toBe(180.0);
    });

    it("adds Runflat surcharge for Stahlfelgen eingelagert", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "stahlfelgen",
        tireSource: "eingelagert",
        isRunflat: true,
        wheelCount: 4,
      });
      expect(result.runflatExtra).toBe(35.0 * 4);
      expect(result.totalPrice).toBe((25.0 + 35.0) * 4);
    });

    it("adds Runflat surcharge for Alufelgen bis 17 eingelagert", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "alufelgen",
        tireSource: "eingelagert",
        sizeCategory: "bis_17",
        isRunflat: true,
        wheelCount: 4,
      });
      expect(result.runflatExtra).toBe(31.0 * 4);
      expect(result.totalPrice).toBe((29.0 + 31.0) * 4);
    });

    it("adds Runflat surcharge for Alufelgen ab 18 eingelagert", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "alufelgen",
        tireSource: "eingelagert",
        sizeCategory: "ab_18",
        isRunflat: true,
        wheelCount: 4,
      });
      expect(result.runflatExtra).toBe(15.0 * 4);
      expect(result.totalPrice).toBe((45.0 + 15.0) * 4);
    });
  });

  describe("Reifenmontage - Extern", () => {
    it("calculates Stahlfelgen extern price", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "stahlfelgen",
        tireSource: "extern",
        wheelCount: 4,
      });
      expect(result.pricePerUnit).toBe(45.0);
      expect(result.totalPrice).toBe(180.0);
    });

    it("calculates Alufelgen extern price", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "alufelgen",
        tireSource: "extern",
        wheelCount: 4,
      });
      expect(result.pricePerUnit).toBe(55.0);
      expect(result.totalPrice).toBe(220.0);
    });

    it("adds Runflat surcharge for Stahlfelgen extern", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "stahlfelgen",
        tireSource: "extern",
        isRunflat: true,
        wheelCount: 4,
      });
      expect(result.runflatExtra).toBe(30.0 * 4);
      expect(result.totalPrice).toBe((45.0 + 30.0) * 4);
    });

    it("adds Runflat surcharge for Alufelgen extern", () => {
      const result = calculatePrice({
        serviceType: "reifenmontage",
        rimType: "alufelgen",
        tireSource: "extern",
        isRunflat: true,
        wheelCount: 4,
      });
      expect(result.runflatExtra).toBe(20.0 * 4);
      expect(result.totalPrice).toBe((55.0 + 20.0) * 4);
    });
  });
});

// ─── Default Business Hours Tests ───────────────────────────────────────────

describe("DEFAULT_BUSINESS_HOURS", () => {
  it("defaults to 60 minute slots", () => {
    expect(DEFAULT_BUSINESS_HOURS.slotDuration).toBe(60);
  });

  it("defaults to max 1 booking per slot", () => {
    expect(DEFAULT_BUSINESS_HOURS.maxPerSlot).toBe(1);
  });

  it("opens at 07:30", () => {
    expect(DEFAULT_BUSINESS_HOURS.openTime).toBe("07:30");
  });

  it("closes at 17:00", () => {
    expect(DEFAULT_BUSINESS_HOURS.closeTime).toBe("17:00");
  });
});

// ─── Price Constants Validation ─────────────────────────────────────────────

describe("Price constants match zurigarage.info", () => {
  it("Rädermontage Stahlfelgen = CHF 23.00", () => {
    expect(PRICES_RAEDERMONTAGE.stahlfelgen.price).toBe(23.0);
  });

  it("Rädermontage Alufelgen = CHF 25.00", () => {
    expect(PRICES_RAEDERMONTAGE.alufelgen.price).toBe(25.0);
  });

  it("Reifenmontage eingelagert Stahlfelgen = CHF 25.00", () => {
    expect(PRICES_REIFENMONTAGE_EINGELAGERT.stahlfelgen_alle.price).toBe(25.0);
  });

  it("Reifenmontage eingelagert Alu bis 17 = CHF 29.00", () => {
    expect(PRICES_REIFENMONTAGE_EINGELAGERT.alufelgen_bis_17.price).toBe(29.0);
  });

  it("Reifenmontage eingelagert Alu ab 18 = CHF 45.00", () => {
    expect(PRICES_REIFENMONTAGE_EINGELAGERT.alufelgen_ab_18.price).toBe(45.0);
  });

  it("Reifenmontage extern Stahlfelgen = CHF 45.00", () => {
    expect(PRICES_REIFENMONTAGE_EXTERN.stahlfelgen_alle.price).toBe(45.0);
  });

  it("Reifenmontage extern Alufelgen = CHF 55.00", () => {
    expect(PRICES_REIFENMONTAGE_EXTERN.alufelgen_alle.price).toBe(55.0);
  });

  it("Einlagerung = CHF 25.00 pro Rad", () => {
    expect(PRICES_EXTRAS.einlagerung.price).toBe(25.0);
  });

  it("Entsorgung = CHF 16.50", () => {
    expect(PRICES_EXTRAS.entsorgung.price).toBe(16.5);
  });
});

// ─── Slot Generation Logic Tests ────────────────────────────────────────────

describe("Time slot generation (1 hour slots)", () => {
  function generateTimeSlots(openTime: string, closeTime: string, durationMin: number): string[] {
    const slots: string[] = [];
    const [openH, openM] = openTime.split(":").map(Number);
    const [closeH, closeM] = closeTime.split(":").map(Number);
    let currentMin = openH * 60 + openM;
    const endMin = closeH * 60 + closeM;
    while (currentMin + durationMin <= endMin) {
      const h = Math.floor(currentMin / 60);
      const m = currentMin % 60;
      slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
      currentMin += durationMin;
    }
    return slots;
  }

  it("generates correct 1-hour slots for 07:30-17:00", () => {
    const slots = generateTimeSlots("07:30", "17:00", 60);
    expect(slots).toEqual([
      "07:30", "08:30", "09:30", "10:30", "11:30",
      "12:30", "13:30", "14:30", "15:30",
    ]);
    // Each slot is 60 minutes apart, 9 slots from 07:30 to 15:30 (last slot ends at 16:30)
    expect(slots.length).toBe(9);
  });

  it("generates correct 1-hour slots for 08:00-17:00", () => {
    const slots = generateTimeSlots("08:00", "17:00", 60);
    expect(slots).toEqual([
      "08:00", "09:00", "10:00", "11:00", "12:00",
      "13:00", "14:00", "15:00", "16:00",
    ]);
    expect(slots.length).toBe(9);
  });

  it("with maxPerSlot=1, a booked slot should be unavailable", () => {
    const maxPerSlot = 1;
    const bookedCount = 1;
    const remaining = Math.max(0, maxPerSlot - bookedCount);
    expect(remaining).toBe(0);
    expect(remaining > 0).toBe(false); // Not available
  });

  it("with maxPerSlot=1, an unbooked slot should be available", () => {
    const maxPerSlot = 1;
    const bookedCount = 0;
    const remaining = Math.max(0, maxPerSlot - bookedCount);
    expect(remaining).toBe(1);
    expect(remaining > 0).toBe(true); // Available
  });
});

// ─── Constants Completeness Tests ───────────────────────────────────────────

describe("Shared constants completeness", () => {
  it("RIM_TYPES has stahlfelgen and alufelgen", () => {
    expect(RIM_TYPES.stahlfelgen).toBe("Stahlfelgen");
    expect(RIM_TYPES.alufelgen).toBe("Alufelgen");
  });

  it("TIRE_SOURCE has eingelagert and extern", () => {
    expect(TIRE_SOURCE.eingelagert).toContain("eingelagert");
    expect(TIRE_SOURCE.extern).toContain("Extern");
  });

  it("VEHICLE_TYPES has all expected types", () => {
    expect(Object.keys(VEHICLE_TYPES)).toContain("limousine");
    expect(Object.keys(VEHICLE_TYPES)).toContain("suv");
    expect(Object.keys(VEHICLE_TYPES)).toContain("kombi");
    expect(Object.keys(VEHICLE_TYPES)).toContain("kleinwagen");
    expect(Object.keys(VEHICLE_TYPES)).toContain("sportwagen");
  });
});
