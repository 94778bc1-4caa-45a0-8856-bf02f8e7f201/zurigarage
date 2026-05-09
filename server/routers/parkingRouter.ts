import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { parkingSpaces, parkingContracts, parkingPayments } from "../../drizzle/schema";
import { eq, and, desc, sql, like, or } from "drizzle-orm";
import * as XLSX from "xlsx";

export const parkingRouter = router({
  /** List all parking spaces */
  listSpaces: staffProcedure
    .input(z.object({
      search: z.string().optional(),
      type: z.string().optional(),
      status: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions: any[] = [];
      if (input?.search) {
        conditions.push(or(
          like(parkingSpaces.number, `%${input.search}%`),
          like(parkingSpaces.location, `%${input.search}%`),
        ));
      }
      if (input?.type) conditions.push(eq(parkingSpaces.type, input.type as any));
      if (input?.status) conditions.push(eq(parkingSpaces.status, input.status as any));

      const rows = await db.select().from(parkingSpaces)
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(parkingSpaces.number);
      return rows;
    }),

  /** Create a parking space */
  createSpace: managerProcedure
    .input(z.object({
      number: z.string().min(1),
      type: z.enum(["mietparkplatz", "depot", "kundenparkplatz"]),
      location: z.string().optional(),
      notes: z.string().optional(),
      monthlyBaseCost: z.number().default(0),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(parkingSpaces).values({
        number: input.number,
        type: input.type,
        location: input.location || null,
        notes: input.notes || null,
        monthlyBaseCost: input.monthlyBaseCost,
      });
      return { id: result.insertId };
    }),

  /** Update a parking space */
  updateSpace: managerProcedure
    .input(z.object({
      id: z.number(),
      number: z.string().optional(),
      type: z.enum(["mietparkplatz", "depot", "kundenparkplatz"]).optional(),
      status: z.enum(["frei", "vermietet", "reserviert", "gesperrt"]).optional(),
      location: z.string().optional(),
      notes: z.string().optional(),
      monthlyBaseCost: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const { id, ...updates } = input;
      const cleanUpdates: any = {};
      if (updates.number !== undefined) cleanUpdates.number = updates.number;
      if (updates.type !== undefined) cleanUpdates.type = updates.type;
      if (updates.status !== undefined) cleanUpdates.status = updates.status;
      if (updates.location !== undefined) cleanUpdates.location = updates.location;
      if (updates.notes !== undefined) cleanUpdates.notes = updates.notes;
      if (updates.monthlyBaseCost !== undefined) cleanUpdates.monthlyBaseCost = updates.monthlyBaseCost;
      await db.update(parkingSpaces).set(cleanUpdates).where(eq(parkingSpaces.id, id));
      return { success: true };
    }),

  /** Delete a parking space */
  deleteSpace: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      // Check for active contracts
      const contracts = await db.select().from(parkingContracts)
        .where(and(eq(parkingContracts.parkingSpaceId, input.id), eq(parkingContracts.status, "aktiv")));
      if (contracts.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Parkplatz hat aktive Mietverträge" });
      }
      await db.delete(parkingSpaces).where(eq(parkingSpaces.id, input.id));
      return { success: true };
    }),

  /** List contracts (optionally by space) */
  listContracts: staffProcedure
    .input(z.object({
      parkingSpaceId: z.number().optional(),
      status: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions: any[] = [];
      if (input?.parkingSpaceId) conditions.push(eq(parkingContracts.parkingSpaceId, input.parkingSpaceId));
      if (input?.status) conditions.push(eq(parkingContracts.status, input.status as any));

      const rows = await db.select({
        contract: parkingContracts,
        spaceNumber: parkingSpaces.number,
      })
        .from(parkingContracts)
        .leftJoin(parkingSpaces, eq(parkingContracts.parkingSpaceId, parkingSpaces.id))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(parkingContracts.createdAt));
      return rows;
    }),

  /** Create a contract */
  createContract: managerProcedure
    .input(z.object({
      parkingSpaceId: z.number(),
      customerId: z.number().optional(),
      tenantName: z.string().min(1),
      tenantPhone: z.string().optional(),
      tenantEmail: z.string().optional(),
      startDate: z.string(), // ISO date
      endDate: z.string().optional(),
      monthlyRent: z.number(),
      deposit: z.number().default(0),
      nebenkosten: z.number().default(0),
      reinigungskosten: z.number().default(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      // Mark space as vermietet
      await db.update(parkingSpaces).set({ status: "vermietet" }).where(eq(parkingSpaces.id, input.parkingSpaceId));

      const [result] = await db.insert(parkingContracts).values({
        parkingSpaceId: input.parkingSpaceId,
        customerId: input.customerId || null,
        tenantName: input.tenantName,
        tenantPhone: input.tenantPhone || null,
        tenantEmail: input.tenantEmail || null,
        startDate: new Date(input.startDate),
        endDate: input.endDate ? new Date(input.endDate) : null,
        monthlyRent: input.monthlyRent,
        deposit: input.deposit,
        nebenkosten: input.nebenkosten,
        reinigungskosten: input.reinigungskosten,
        notes: input.notes || null,
      });
      return { id: result.insertId };
    }),

  /** Terminate a contract */
  terminateContract: managerProcedure
    .input(z.object({
      id: z.number(),
      kuendigungsDatum: z.string(), // ISO date
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [contract] = await db.select().from(parkingContracts).where(eq(parkingContracts.id, input.id));
      if (!contract) throw new TRPCError({ code: "NOT_FOUND" });

      await db.update(parkingContracts).set({
        status: "gekuendigt",
        kuendigungsDatum: new Date(input.kuendigungsDatum),
      }).where(eq(parkingContracts.id, input.id));

      // Free the space
      await db.update(parkingSpaces).set({ status: "frei" }).where(eq(parkingSpaces.id, contract.parkingSpaceId));
      return { success: true };
    }),

  /** Mark deposit as paid */
  markDepositPaid: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.update(parkingContracts).set({ depositPaid: true }).where(eq(parkingContracts.id, input.id));
      return { success: true };
    }),

  /** Generate monthly payments for all active contracts */
  generateMonthlyPayments: managerProcedure
    .input(z.object({
      month: z.number().min(1).max(12),
      year: z.number(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const activeContracts = await db.select().from(parkingContracts)
        .where(eq(parkingContracts.status, "aktiv"));

      let created = 0;
      let skipped = 0;
      for (const c of activeContracts) {
        // Check if payment already exists for this month
        const existing = await db.select().from(parkingPayments)
          .where(and(
            eq(parkingPayments.contractId, c.id),
            eq(parkingPayments.month, input.month),
            eq(parkingPayments.year, input.year),
          ));
        if (existing.length > 0) { skipped++; continue; }

        const total = c.monthlyRent + (c.nebenkosten || 0) + (c.reinigungskosten || 0);
        await db.insert(parkingPayments).values({
          contractId: c.id,
          parkingSpaceId: c.parkingSpaceId,
          month: input.month,
          year: input.year,
          rentAmount: c.monthlyRent,
          nebenkostenAmount: c.nebenkosten || 0,
          reinigungAmount: c.reinigungskosten || 0,
          totalAmount: total,
        });
        created++;
      }
      return { created, skipped, total: activeContracts.length };
    }),

  /** List payments with filters */
  listPayments: staffProcedure
    .input(z.object({
      month: z.number().optional(),
      year: z.number().optional(),
      status: z.string().optional(),
      parkingSpaceId: z.number().optional(),
    }).optional())
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions: any[] = [];
      if (input?.month) conditions.push(eq(parkingPayments.month, input.month));
      if (input?.year) conditions.push(eq(parkingPayments.year, input.year));
      if (input?.status) conditions.push(eq(parkingPayments.status, input.status as any));
      if (input?.parkingSpaceId) conditions.push(eq(parkingPayments.parkingSpaceId, input.parkingSpaceId));

      const rows = await db.select({
        payment: parkingPayments,
        spaceNumber: parkingSpaces.number,
        tenantName: parkingContracts.tenantName,
      })
        .from(parkingPayments)
        .leftJoin(parkingSpaces, eq(parkingPayments.parkingSpaceId, parkingSpaces.id))
        .leftJoin(parkingContracts, eq(parkingPayments.contractId, parkingContracts.id))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(parkingPayments.createdAt));
      return rows;
    }),

  /** Mark payment as paid */
  markPaymentPaid: managerProcedure
    .input(z.object({
      id: z.number(),
      paymentMethod: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.update(parkingPayments).set({
        status: "bezahlt",
        paidAt: new Date(),
        paymentMethod: input.paymentMethod || "ueberweisung",
      }).where(eq(parkingPayments.id, input.id));
      return { success: true };
    }),

  /** Profit overview per parking space */
  profitOverview: managerProcedure
    .input(z.object({
      year: z.number(),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const spaces = await db.select().from(parkingSpaces);

      const results = [];
      for (const space of spaces) {
        // Get all payments for this space in the year
        const payments = await db.select().from(parkingPayments)
          .where(and(
            eq(parkingPayments.parkingSpaceId, space.id),
            eq(parkingPayments.year, input.year),
            eq(parkingPayments.status, "bezahlt"),
          ));

        const totalIncome = payments.reduce((sum, p) => sum + p.totalAmount, 0);
        const totalBaseCost = (space.monthlyBaseCost || 0) * 12;
        const profit = totalIncome - totalBaseCost;

        results.push({
          spaceId: space.id,
          spaceNumber: space.number,
          type: space.type,
          status: space.status,
          totalIncome,
          totalBaseCost,
          profit,
          paidMonths: payments.length,
        });
      }

      const totalProfit = results.reduce((sum, r) => sum + r.profit, 0);
      const totalIncome = results.reduce((sum, r) => sum + r.totalIncome, 0);

      return { spaces: results, totalProfit, totalIncome };
    }),

  /** Dashboard stats */
  stats: staffProcedure.query(async () => {
    const db = (await getDb())!;
    const allSpaces = await db.select().from(parkingSpaces);
    const activeContracts = await db.select().from(parkingContracts)
      .where(eq(parkingContracts.status, "aktiv"));

    const now = new Date();
    const openPayments = await db.select().from(parkingPayments)
      .where(eq(parkingPayments.status, "offen"));

    const totalOpenAmount = openPayments.reduce((sum, p) => sum + p.totalAmount, 0);

    return {
      totalSpaces: allSpaces.length,
      freeSpaces: allSpaces.filter(s => s.status === "frei").length,
      rentedSpaces: allSpaces.filter(s => s.status === "vermietet").length,
      activeContracts: activeContracts.length,
      openPayments: openPayments.length,
      totalOpenAmount,
    };
  }),

  // ─── Excel Export ─────────────────────────────────────────────────────
  exportExcel: staffProcedure.query(async () => {
    const db = (await getDb())!;
    const spaces = await db.select().from(parkingSpaces).orderBy(parkingSpaces.number);
    const contracts = await db.select().from(parkingContracts).where(eq(parkingContracts.status, "aktiv"));

    // Build export rows: one row per parking space with active contract info
    const rows = spaces.map(space => {
      const contract = contracts.find(c => c.parkingSpaceId === space.id);
      return {
        "Nr.": space.number,
        "Typ": space.type,
        "Status": space.status,
        "Standort": space.location || "",
        "Grundkosten (CHF)": (space.monthlyBaseCost || 0) / 100,
        "Mieter": contract?.tenantName || "",
        "Mieter Telefon": contract?.tenantPhone || "",
        "Mieter E-Mail": contract?.tenantEmail || "",
        "Miete (CHF)": contract ? contract.monthlyRent / 100 : "",
        "Nebenkosten (CHF)": contract ? (contract.nebenkosten || 0) / 100 : "",
        "Reinigung (CHF)": contract ? (contract.reinigungskosten || 0) / 100 : "",
        "Kaution (CHF)": contract ? (contract.deposit || 0) / 100 : "",
        "Kaution bezahlt": contract ? (contract.depositPaid ? "Ja" : "Nein") : "",
        "Vertragsbeginn": contract?.startDate ? new Date(contract.startDate).toLocaleDateString("de-CH") : "",
        "Vertragsende": contract?.endDate ? new Date(contract.endDate).toLocaleDateString("de-CH") : "",
        "Bemerkungen": space.notes || "",
      };
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    // Set column widths
    ws["!cols"] = [
      { wch: 8 }, { wch: 16 }, { wch: 12 }, { wch: 20 }, { wch: 16 },
      { wch: 25 }, { wch: 16 }, { wch: 25 }, { wch: 12 }, { wch: 16 },
      { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 30 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Parkplätze");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return {
      base64: Buffer.from(buffer).toString("base64"),
      filename: `Parkplaetze_${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  }),

  // ─── Excel Import ─────────────────────────────────────────────────────
  importExcel: managerProcedure
    .input(z.object({
      base64: z.string(),
      mode: z.enum(["preview", "import"]).default("preview"),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const buffer = Buffer.from(input.base64, "base64");
      const wb = XLSX.read(buffer, { type: "buffer" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      if (!ws) throw new TRPCError({ code: "BAD_REQUEST", message: "Keine Daten im Excel gefunden" });

      const rawRows: any[] = XLSX.utils.sheet_to_json(ws);
      if (rawRows.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Excel-Datei ist leer" });

      const VALID_TYPES = ["mietparkplatz", "depot", "kundenparkplatz"];
      const VALID_STATUSES = ["frei", "vermietet", "reserviert", "gesperrt"];

      // Map and validate rows
      const parsed = rawRows.map((row, idx) => {
        const nr = String(row["Nr."] || row["Nr"] || row["Nummer"] || row["number"] || "").trim();
        const rawType = String(row["Typ"] || row["type"] || "mietparkplatz").trim().toLowerCase();
        const rawStatus = String(row["Status"] || row["status"] || "frei").trim().toLowerCase();
        const location = String(row["Standort"] || row["location"] || "").trim();
        const notes = String(row["Bemerkungen"] || row["notes"] || "").trim();
        const baseCostRaw = row["Grundkosten (CHF)"] ?? row["Grundkosten"] ?? row["monthlyBaseCost"] ?? 0;
        const baseCost = Math.round(Number(baseCostRaw) * 100) || 0; // CHF to Rappen

        // Tenant info
        const tenantName = String(row["Mieter"] || row["tenantName"] || "").trim();
        const tenantPhone = String(row["Mieter Telefon"] || row["tenantPhone"] || "").trim();
        const tenantEmail = String(row["Mieter E-Mail"] || row["tenantEmail"] || "").trim();
        const rentRaw = row["Miete (CHF)"] ?? row["monthlyRent"] ?? 0;
        const monthlyRent = Math.round(Number(rentRaw) * 100) || 0;
        const nebenkostenRaw = row["Nebenkosten (CHF)"] ?? row["nebenkosten"] ?? 0;
        const nebenkosten = Math.round(Number(nebenkostenRaw) * 100) || 0;
        const reinigungRaw = row["Reinigung (CHF)"] ?? row["reinigungskosten"] ?? 0;
        const reinigungskosten = Math.round(Number(reinigungRaw) * 100) || 0;
        const depositRaw = row["Kaution (CHF)"] ?? row["deposit"] ?? 0;
        const deposit = Math.round(Number(depositRaw) * 100) || 0;
        const depositPaid = String(row["Kaution bezahlt"] || "").toLowerCase();

        const errors: string[] = [];
        if (!nr) errors.push("Nr. fehlt");
        const type = VALID_TYPES.includes(rawType) ? rawType : null;
        if (!type) errors.push(`Ungültiger Typ: ${rawType}`);
        const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : null;
        if (!status) errors.push(`Ungültiger Status: ${rawStatus}`);

        return {
          rowIndex: idx + 2, // Excel row (1-indexed header + data)
          number: nr,
          type: (type || "mietparkplatz") as "mietparkplatz" | "depot" | "kundenparkplatz",
          status: (status || "frei") as "frei" | "vermietet" | "reserviert" | "gesperrt",
          location: location || null,
          notes: notes || null,
          monthlyBaseCost: baseCost,
          tenantName,
          tenantPhone,
          tenantEmail,
          monthlyRent,
          nebenkosten,
          reinigungskosten,
          deposit,
          depositPaid: depositPaid === "ja" || depositPaid === "true" || depositPaid === "1",
          errors,
          action: "neu" as "neu" | "aktualisiert",
        };
      });

      // Check for existing spaces by number
      const existingSpaces = await db.select().from(parkingSpaces);
      const existingMap = new Map(existingSpaces.map(s => [s.number, s]));

      for (const row of parsed) {
        if (existingMap.has(row.number)) {
          row.action = "aktualisiert";
        }
      }

      const validRows = parsed.filter(r => r.errors.length === 0);
      const errorRows = parsed.filter(r => r.errors.length > 0);

      if (input.mode === "preview") {
        return {
          totalRows: parsed.length,
          validRows: validRows.length,
          errorRows: errorRows.length,
          newSpaces: validRows.filter(r => r.action === "neu").length,
          updatedSpaces: validRows.filter(r => r.action === "aktualisiert").length,
          preview: parsed.slice(0, 50).map(r => ({
            rowIndex: r.rowIndex,
            number: r.number,
            type: r.type,
            status: r.status,
            location: r.location,
            tenantName: r.tenantName,
            monthlyRent: r.monthlyRent,
            action: r.action,
            errors: r.errors,
          })),
          imported: 0,
        };
      }

      // Actually import
      let imported = 0;
      let contractsCreated = 0;

      for (const row of validRows) {
        const existing = existingMap.get(row.number);

        if (existing) {
          // Update existing space
          await db.update(parkingSpaces).set({
            type: row.type,
            status: row.status,
            location: row.location,
            notes: row.notes,
            monthlyBaseCost: row.monthlyBaseCost,
          }).where(eq(parkingSpaces.id, existing.id));

          // If tenant info provided and status is vermietet, create/update contract
          if (row.tenantName && row.status === "vermietet" && row.monthlyRent > 0) {
            // Check if active contract exists
            const existingContract = await db.select().from(parkingContracts)
              .where(and(
                eq(parkingContracts.parkingSpaceId, existing.id),
                eq(parkingContracts.status, "aktiv"),
              ));
            if (existingContract.length === 0) {
              await db.insert(parkingContracts).values({
                parkingSpaceId: existing.id,
                tenantName: row.tenantName,
                tenantPhone: row.tenantPhone || null,
                tenantEmail: row.tenantEmail || null,
                startDate: new Date(),
                monthlyRent: row.monthlyRent,
                nebenkosten: row.nebenkosten,
                reinigungskosten: row.reinigungskosten,
                deposit: row.deposit,
                depositPaid: row.depositPaid,
              });
              contractsCreated++;
            }
          }
          imported++;
        } else {
          // Insert new space
          const [result] = await db.insert(parkingSpaces).values({
            number: row.number,
            type: row.type,
            status: row.status,
            location: row.location,
            notes: row.notes,
            monthlyBaseCost: row.monthlyBaseCost,
          });

          // If tenant info provided, create contract
          if (row.tenantName && row.status === "vermietet" && row.monthlyRent > 0) {
            await db.insert(parkingContracts).values({
              parkingSpaceId: result.insertId,
              tenantName: row.tenantName,
              tenantPhone: row.tenantPhone || null,
              tenantEmail: row.tenantEmail || null,
              startDate: new Date(),
              monthlyRent: row.monthlyRent,
              nebenkosten: row.nebenkosten,
              reinigungskosten: row.reinigungskosten,
              deposit: row.deposit,
              depositPaid: row.depositPaid,
            });
            contractsCreated++;
          }
          imported++;
        }
      }

      return {
        totalRows: parsed.length,
        validRows: validRows.length,
        errorRows: errorRows.length,
        newSpaces: validRows.filter(r => r.action === "neu").length,
        updatedSpaces: validRows.filter(r => r.action === "aktualisiert").length,
        preview: [],
        imported,
        contractsCreated,
      };
    }),
});
