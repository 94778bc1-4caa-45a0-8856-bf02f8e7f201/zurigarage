import { describe, expect, it } from "vitest";

/**
 * Tests for the i18n translation system.
 * We test the translation keys and structure directly since the i18n module
 * is a client-side React context. We import the raw translation data to validate.
 */

// We'll test the translation structure by reading the file
import { readFileSync } from "fs";
import { resolve } from "path";

const i18nContent = readFileSync(
  resolve(__dirname, "../client/src/lib/i18n.tsx"),
  "utf-8"
);

describe("i18n Translation System", () => {
  describe("Translation file structure", () => {
    it("contains all four languages (de, fr, en, it)", () => {
      expect(i18nContent).toContain('de:');
      expect(i18nContent).toContain('fr:');
      expect(i18nContent).toContain('en:');
      expect(i18nContent).toContain('it:');
    });

    it("exports Language type with de, fr, en, it", () => {
      expect(i18nContent).toContain('export type Language = "de" | "fr" | "en" | "it"');
    });

    it("exports useI18n hook", () => {
      expect(i18nContent).toContain("useI18n");
    });

    it("exports LanguageSwitcher component", () => {
      expect(i18nContent).toContain("LanguageSwitcher");
    });

    it("exports I18nProvider component", () => {
      expect(i18nContent).toContain("I18nProvider");
    });

    it("stores language preference in localStorage", () => {
      expect(i18nContent).toContain("localStorage");
      expect(i18nContent).toContain("zueri-garage-lang");
    });

    it("LanguageSwitcher includes IT button", () => {
      expect(i18nContent).toContain('"it"');
      expect(i18nContent).toContain("IT");
    });

    it("localStorage check includes it", () => {
      expect(i18nContent).toContain('stored === "it"');
    });
  });

  describe("Home page translations", () => {
    const homeKeys = [
      "home.title",
      "home.subtitle",
      "home.bookNow",
      "home.adminDashboard",
      "home.feature1.title",
      "home.feature1.desc",
      "home.feature2.title",
      "home.feature2.desc",
      "home.feature3.title",
      "home.feature3.desc",
      "home.footer",
      "home.footer.desc",
    ];

    homeKeys.forEach((key) => {
      it(`has translation key "${key}"`, () => {
        expect(i18nContent).toContain(`"${key}"`);
      });
    });
  });

  describe("Booking page translations", () => {
    const bookingKeys = [
      "booking.title",
      "booking.step1",
      "booking.step2",
      "booking.step3",
      "booking.step4",
      "booking.step5",
      "booking.name",
      "booking.phone",
      "booking.email",
      "booking.licensePlate",
      "booking.serviceType",
      "booking.raedermontage",
      "booking.reifenmontage",
      "booking.vehicleType",
      "booking.rimType",
      "booking.sizeCategory",
      "booking.runflat",
      "booking.wheelCount",
      "booking.remarks",
      "booking.priceEstimate",
      "booking.totalPrice",
      "booking.storageQuestion",
      "booking.storageYes",
      "booking.storageNo",
      "booking.selectDate",
      "booking.selectTime",
      "booking.noSlots",
      "booking.confirmTitle",
      "booking.confirmSubmit",
      "booking.successTitle",
      "booking.successDesc",
      "booking.next",
      "booking.back",
      "booking.summary.service",
      "booking.summary.date",
      "booking.summary.time",
      "booking.summary.price",
    ];

    bookingKeys.forEach((key) => {
      it(`has translation key "${key}"`, () => {
        expect(i18nContent).toContain(`"${key}"`);
      });
    });
  });

  describe("Upselling translations", () => {
    const upsellingKeys = [
      "booking.upselling.title",
      "booking.upselling.desc",
      "booking.upselling.advantages",
    ];

    upsellingKeys.forEach((key) => {
      it(`has translation key "${key}"`, () => {
        expect(i18nContent).toContain(`"${key}"`);
      });
    });
  });

  describe("Cancel page translations", () => {
    const cancelKeys = [
      "cancel.title",
      "cancel.loading",
      "cancel.notFound",
      "cancel.notFoundDesc",
      "cancel.details",
      "cancel.confirm",
      "cancel.confirmQuestion",
      "cancel.success",
      "cancel.backToBooking",
      "cancel.alreadyCancelled",
      "cancel.completedTitle",
      "cancel.completedDesc",
      "cancel.dialogTitle",
      "cancel.dialogDesc",
      "cancel.dialogConfirm",
      "cancel.cancelButton",
    ];

    cancelKeys.forEach((key) => {
      it(`has translation key "${key}"`, () => {
        expect(i18nContent).toContain(`"${key}"`);
      });
    });
  });

  describe("Storage advantage translations", () => {
    const storageKeys = [
      "storage.advantage1",
      "storage.advantage2",
      "storage.advantage3",
      "storage.advantage4",
      "storage.advantage5",
    ];

    storageKeys.forEach((key) => {
      it(`has translation key "${key}"`, () => {
        expect(i18nContent).toContain(`"${key}"`);
      });
    });
  });

  describe("Translation completeness", () => {
    it("every translation key has all four languages (de, fr, en, it)", () => {
      // Extract all translation keys using regex
      const keyPattern = /"([a-z]+\.[a-z.]+)":\s*\{/g;
      const keys: string[] = [];
      let match;
      while ((match = keyPattern.exec(i18nContent)) !== null) {
        keys.push(match[1]);
      }

      expect(keys.length).toBeGreaterThan(40); // We have many keys

      // For each key, check that de, fr, en, it are present in the block
      keys.forEach((key) => {
        const keyIndex = i18nContent.indexOf(`"${key}"`);
        // Get the block after this key (up to the next closing brace + comma)
        const block = i18nContent.substring(keyIndex, keyIndex + 600);
        const nextBrace = block.indexOf("},");
        if (nextBrace > 0) {
          const keyBlock = block.substring(0, nextBrace);
          expect(keyBlock, `Key "${key}" missing de:`).toContain("de:");
          expect(keyBlock, `Key "${key}" missing fr:`).toContain("fr:");
          expect(keyBlock, `Key "${key}" missing en:`).toContain("en:");
          expect(keyBlock, `Key "${key}" missing it:`).toContain("it:");
        }
      });
    });
  });

  describe("Italian translations content", () => {
    it("home.title has Italian translation", () => {
      expect(i18nContent).toContain("Calendario Züri Garage");
    });

    it("booking.title has Italian translation", () => {
      expect(i18nContent).toContain("Prenota appuntamento");
    });

    it("cancel.title has Italian translation", () => {
      expect(i18nContent).toContain("Annulla appuntamento");
    });

    it("booking.next has Italian translation", () => {
      expect(i18nContent).toContain('"Avanti"');
    });

    it("booking.back has Italian translation", () => {
      expect(i18nContent).toContain('"Indietro"');
    });

    it("storage advantages have Italian translations", () => {
      expect(i18nContent).toContain("Deposito professionale");
      expect(i18nContent).toContain("Protezione da danni");
    });
  });
});
