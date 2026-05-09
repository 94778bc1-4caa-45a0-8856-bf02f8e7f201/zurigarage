import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, staffProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import {
  createVehicle,
  updateVehicle,
  getVehicleById,
  getVehiclesByCustomerId,
  searchVehicles,
  getVehicleByLicensePlate,
  createContactHistory,
} from "../db";

export const vehicleRouter = router({
  /** Search vehicles by license plate, VIN, brand, model */
  search: staffProcedure
    .input(z.object({ query: z.string().min(1), limit: z.number().optional() }))
    .query(async ({ input }) => {
      return searchVehicles(input.query, input.limit);
    }),

  /** Get a single vehicle by ID */
  getById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const vehicle = await getVehicleById(input.id);
      if (!vehicle) throw new TRPCError({ code: "NOT_FOUND", message: "Fahrzeug nicht gefunden" });
      return vehicle;
    }),

  /** Get all vehicles for a customer */
  getByCustomer: staffProcedure
    .input(z.object({ customerId: z.number() }))
    .query(async ({ input }) => {
      return getVehiclesByCustomerId(input.customerId);
    }),

  /** Find vehicle by license plate */
  getByLicensePlate: staffProcedure
    .input(z.object({ licensePlate: z.string().min(1) }))
    .query(async ({ input }) => {
      return getVehicleByLicensePlate(input.licensePlate);
    }),

  /** Create a new vehicle */
  create: managerProcedure
    .input(z.object({
      customerId: z.number(),
      vin: z.string().optional(),
      licensePlate: z.string().optional(),
      brand: z.string().optional(),
      model: z.string().optional(),
      variant: z.string().optional(),
      firstRegistration: z.string().optional(),
      color: z.string().optional(),
      fuelType: z.string().optional(),
      transmission: z.string().optional(),
      displacement: z.number().optional(),
      powerKw: z.number().optional(),
      powerPs: z.number().optional(),
      mileage: z.number().optional(),
      nextMfk: z.string().optional(),
      typeApproval: z.string().optional(),
      weight: z.number().optional(),
      insurance: z.string().optional(),
      insurancePolicy: z.string().optional(),
      registrationDocUrl: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const id = await createVehicle({
        customerId: input.customerId,
        vin: input.vin || "",
        licensePlate: (input.licensePlate || "").toUpperCase().replace(/\s+/g, ""),
        brand: input.brand || "",
        model: input.model || "",
        variant: input.variant || "",
        firstRegistration: input.firstRegistration || "",
        color: input.color || "",
        fuelType: input.fuelType || "",
        transmission: input.transmission || "",
        displacement: input.displacement || 0,
        powerKw: input.powerKw || 0,
        powerPs: input.powerPs || 0,
        mileage: input.mileage || 0,
        nextMfk: input.nextMfk || "",
        typeApproval: input.typeApproval || "",
        weight: input.weight || 0,
        insurance: input.insurance || "",
        insurancePolicy: input.insurancePolicy || "",
        registrationDocUrl: input.registrationDocUrl || null,
        notes: input.notes || null,
      });

      // Log contact history
      await createContactHistory({
        customerId: input.customerId,
        contactType: "notiz",
        direction: "ausgehend",
        subject: `Fahrzeug erfasst: ${input.brand || ""} ${input.model || ""} (${input.licensePlate || ""})`,
        content: `Neues Fahrzeug im System erfasst`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });

      return { id };
    }),

  /** Update a vehicle */
  update: managerProcedure
    .input(z.object({
      id: z.number(),
      vin: z.string().optional(),
      licensePlate: z.string().optional(),
      brand: z.string().optional(),
      model: z.string().optional(),
      variant: z.string().optional(),
      firstRegistration: z.string().optional(),
      color: z.string().optional(),
      fuelType: z.string().optional(),
      transmission: z.string().optional(),
      displacement: z.number().optional(),
      powerKw: z.number().optional(),
      powerPs: z.number().optional(),
      mileage: z.number().optional(),
      nextMfk: z.string().optional(),
      typeApproval: z.string().optional(),
      weight: z.number().optional(),
      insurance: z.string().optional(),
      insurancePolicy: z.string().optional(),
      registrationDocUrl: z.string().optional(),
      notes: z.string().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      if (data.licensePlate) {
        data.licensePlate = data.licensePlate.toUpperCase().replace(/\s+/g, "");
      }
      await updateVehicle(id, data);
      return { success: true };
    }),

  /** OCR scan: extract vehicle data from a photo of the vehicle registration document */
  ocrScan: managerProcedure
    .input(z.object({
      imageUrl: z.string().url(),
    }))
    .mutation(async ({ input }) => {
      try {
        const result = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `Du bist ein Experte für Schweizer Fahrzeugausweise. Extrahiere alle Fahrzeugdaten aus dem fotografierten Fahrzeugausweis. Gib die Daten als JSON zurück. Wenn ein Feld nicht lesbar ist, setze es auf einen leeren String.`,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Bitte extrahiere alle Fahrzeugdaten aus diesem Fahrzeugausweis:",
                },
                {
                  type: "image_url",
                  image_url: {
                    url: input.imageUrl,
                    detail: "high",
                  },
                },
              ],
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "vehicle_registration",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  licensePlate: { type: "string", description: "Kontrollschild (z.B. ZH 123456)" },
                  vin: { type: "string", description: "Fahrgestellnummer / VIN (17-stellig)" },
                  brand: { type: "string", description: "Marke (z.B. BMW, VW, Mercedes-Benz)" },
                  model: { type: "string", description: "Modell (z.B. 320d, Golf, C 200)" },
                  variant: { type: "string", description: "Typ/Variante (z.B. Limousine, Kombi)" },
                  firstRegistration: { type: "string", description: "Erstzulassung (DD.MM.YYYY)" },
                  color: { type: "string", description: "Farbe" },
                  fuelType: { type: "string", description: "Treibstoff (Benzin, Diesel, Elektro, Hybrid)" },
                  transmission: { type: "string", description: "Getriebe (Manuell, Automatik)" },
                  displacement: { type: "number", description: "Hubraum in ccm" },
                  powerKw: { type: "number", description: "Leistung in kW" },
                  powerPs: { type: "number", description: "Leistung in PS" },
                  weight: { type: "number", description: "Leergewicht in kg" },
                  typeApproval: { type: "string", description: "Typengenehmigung" },
                  nextMfk: { type: "string", description: "Nächste MFK (DD.MM.YYYY)" },
                  ownerFirstName: { type: "string", description: "Vorname des Halters" },
                  ownerLastName: { type: "string", description: "Nachname des Halters" },
                  ownerAddress: { type: "string", description: "Adresse des Halters" },
                  ownerZip: { type: "string", description: "PLZ des Halters" },
                  ownerCity: { type: "string", description: "Ort des Halters" },
                },
                required: [
                  "licensePlate", "vin", "brand", "model", "variant",
                  "firstRegistration", "color", "fuelType", "transmission",
                  "displacement", "powerKw", "powerPs", "weight", "typeApproval",
                  "nextMfk", "ownerFirstName", "ownerLastName", "ownerAddress",
                  "ownerZip", "ownerCity",
                ],
                additionalProperties: false,
              },
            },
          },
        });

        const content = result.choices?.[0]?.message?.content;
        if (!content || typeof content !== "string") {
          throw new Error("Keine Antwort vom OCR-Service erhalten");
        }

        const parsed = JSON.parse(content);
        return { success: true, data: parsed };
      } catch (error: any) {
        console.error("[VehicleOCR] Error:", error.message);
        return { success: false, data: null, error: error.message };
      }
    }),
});
