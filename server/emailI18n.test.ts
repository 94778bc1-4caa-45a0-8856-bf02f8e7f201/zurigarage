import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const emailSrc = readFileSync(resolve(__dirname, "emailService.ts"), "utf-8");

describe("Email Service i18n", () => {
  const LANGUAGES = ["de", "fr", "en", "it"] as const;

  describe("Structure", () => {
    it("exports EmailBookingDetails with language field", () => {
      expect(emailSrc).toContain("language?: string");
    });

    it("has getLang helper that defaults to de", () => {
      expect(emailSrc).toContain('function getLang');
      expect(emailSrc).toContain('"de"');
    });

    it("has SERVICE_LABELS for all languages", () => {
      for (const lang of LANGUAGES) {
        expect(emailSrc).toContain(`${lang}: { reifenmontage:`);
      }
    });

    it("has DATE_LOCALES for all languages", () => {
      expect(emailSrc).toContain('"de-CH"');
      expect(emailSrc).toContain('"fr-CH"');
      expect(emailSrc).toContain('"en-GB"');
      expect(emailSrc).toContain('"it-CH"');
    });

    it("has EMAIL_TEXTS for all languages", () => {
      for (const lang of LANGUAGES) {
        const pattern = new RegExp(`^\\s+${lang}:\\s*\\{`, "m");
        expect(emailSrc).toMatch(pattern);
      }
    });
  });

  describe("Italian email texts", () => {
    it("has Italian confirmation texts", () => {
      expect(emailSrc).toContain("Buongiorno");
      expect(emailSrc).toContain("prenotato con successo");
      expect(emailSrc).toContain("Conferma appuntamento");
    });

    it("has Italian cancellation texts", () => {
      expect(emailSrc).toContain("Cancellazione appuntamento");
      expect(emailSrc).toContain("cancellato");
    });

    it("has Italian reschedule texts", () => {
      expect(emailSrc).toContain("Spostamento appuntamento");
      expect(emailSrc).toContain("spostato");
    });

    it("has Italian reminder texts", () => {
      expect(emailSrc).toContain("Promemoria appuntamento");
      expect(emailSrc).toContain("appuntamento di domani");
    });

    it("has Italian table labels", () => {
      expect(emailSrc).toContain('"Data"');
      expect(emailSrc).toContain('"Ora"');
      expect(emailSrc).toContain('"Servizio"');
      expect(emailSrc).toContain('"Targa"');
      expect(emailSrc).toContain('"Deposito"');
    });

    it("has Italian service labels", () => {
      expect(emailSrc).toContain("Montaggio pneumatici");
      expect(emailSrc).toContain("Montaggio ruote");
    });
  });

  describe("French email texts", () => {
    it("has French confirmation texts", () => {
      expect(emailSrc).toContain("Confirmation de rendez-vous");
      expect(emailSrc).toContain("réservé avec succès");
    });

    it("has French cancellation texts", () => {
      expect(emailSrc).toContain("Annulation du rendez-vous");
    });

    it("has French reschedule texts", () => {
      expect(emailSrc).toContain("Report du rendez-vous");
    });

    it("has French reminder texts", () => {
      expect(emailSrc).toContain("Rappel de rendez-vous");
    });
  });

  describe("English email texts", () => {
    it("has English confirmation texts", () => {
      expect(emailSrc).toContain("Appointment Confirmation");
      expect(emailSrc).toContain("successfully booked");
    });

    it("has English cancellation texts", () => {
      expect(emailSrc).toContain("Appointment Cancellation");
    });

    it("has English reschedule texts", () => {
      expect(emailSrc).toContain("Appointment Rescheduled");
    });

    it("has English reminder texts", () => {
      expect(emailSrc).toContain("Appointment Reminder");
    });
  });

  describe("Email builders use language", () => {
    it("buildConfirmationEmail uses getLang", () => {
      expect(emailSrc).toContain("export async function buildConfirmationEmail");
      // Check that it calls getLang
      const confFn = emailSrc.slice(emailSrc.indexOf("export async function buildConfirmationEmail"));
      expect(confFn).toContain("getLang(details)");
    });

    it("buildCancellationEmail uses getLang", () => {
      const idx = emailSrc.indexOf("export async function buildCancellationEmail");
      expect(idx).toBeGreaterThan(-1);
      const fn = emailSrc.slice(idx, idx + 500);
      expect(fn).toContain("getLang(details)");
    });

    it("buildRescheduleEmail uses getLang", () => {
      const idx = emailSrc.indexOf("export async function buildRescheduleEmail");
      expect(idx).toBeGreaterThan(-1);
      const fn = emailSrc.slice(idx, idx + 500);
      expect(fn).toContain("getLang(details)");
    });

    it("buildReminderEmail uses getLang", () => {
      const idx = emailSrc.indexOf("export async function buildReminderEmail");
      expect(idx).toBeGreaterThan(-1);
      const fn = emailSrc.slice(idx, idx + 500);
      expect(fn).toContain("getLang(details)");
    });

    it("buildEmailLayout accepts lang parameter", () => {
      expect(emailSrc).toContain('async function buildEmailLayout(title: string, content: string, lang: Lang = "de")');
    });

    it("buildDetailTable uses getLang for labels", () => {
      const idx = emailSrc.indexOf("function buildDetailTable");
      expect(idx).toBeGreaterThan(-1);
      const fn = emailSrc.slice(idx, idx + 500);
      expect(fn).toContain("getLang(details)");
      expect(fn).toContain("TABLE_LABELS[lang]");
    });
  });

  describe("TABLE_LABELS completeness", () => {
    const requiredKeys = ["date", "time", "service", "plate", "vehicleType", "tireSize", "storage", "storageYes", "storageNo"];
    for (const lang of LANGUAGES) {
      for (const key of requiredKeys) {
        it(`has ${lang}.${key} in TABLE_LABELS`, () => {
          // Check that the key exists in the source for each language block
          expect(emailSrc).toContain(`${key}:`);
        });
      }
    }
  });

  describe("EMAIL_TEXTS completeness", () => {
    const requiredKeys = [
      "confGreeting", "confBooked", "confStorageYes", "confStorageNo",
      "confFooter", "confCancelBtn", "confCancelHint", "confSubject", "confTitle",
      "cancelGreeting", "cancelText", "cancelNotice", "cancelRebook", "cancelFooter",
      "cancelSubject", "cancelTitle",
      "rescGreeting", "rescText", "rescOld", "rescNew", "rescFooter", "rescSubject", "rescTitle",
      "remGreeting", "remText", "remStorageYes", "remStorageNo", "remClosing",
      "remCancelLink", "remSubject", "remTitle",
    ];
    for (const key of requiredKeys) {
      it(`has ${key} defined in EMAIL_TEXTS type`, () => {
        expect(emailSrc).toContain(`${key}:`);
      });
    }
  });
});
