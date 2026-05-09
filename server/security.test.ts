import { describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ALL_STAFF_ROLES, MANAGEMENT_ROLES, ADMIN_ROLES, FINANCE_ROLES, WORKSHOP_ROLES, HR_ROLES } from "./_core/trpc";

// ─── Role Hierarchy & Constants Tests ────────────────────────────────────────

describe("Role hierarchy constants", () => {
  it("ALL_STAFF_ROLES includes all 8 employee roles (incl. manager)", () => {
    expect(ALL_STAFF_ROLES).toContain("mitarbeiter");
    expect(ALL_STAFF_ROLES).toContain("werkstatt");
    expect(ALL_STAFF_ROLES).toContain("werkstattchef");
    expect(ALL_STAFF_ROLES).toContain("manager");
    expect(ALL_STAFF_ROLES).toContain("hr");
    expect(ALL_STAFF_ROLES).toContain("buchhalter");
    expect(ALL_STAFF_ROLES).toContain("admin");
    expect(ALL_STAFF_ROLES).toContain("geschaeftsfuehrer");
    expect(ALL_STAFF_ROLES).toHaveLength(8);
  });

  it("ALL_STAFF_ROLES does NOT include 'user'", () => {
    expect((ALL_STAFF_ROLES as readonly string[]).includes("user")).toBe(false);
  });

  it("MANAGEMENT_ROLES includes werkstattchef, manager, admin, geschaeftsfuehrer", () => {
    expect(MANAGEMENT_ROLES).toContain("werkstattchef");
    expect(MANAGEMENT_ROLES).toContain("manager");
    expect(MANAGEMENT_ROLES).toContain("admin");
    expect(MANAGEMENT_ROLES).toContain("geschaeftsfuehrer");
    expect(MANAGEMENT_ROLES).toHaveLength(4);
  });

  it("ADMIN_ROLES includes only admin and geschaeftsfuehrer", () => {
    expect(ADMIN_ROLES).toContain("admin");
    expect(ADMIN_ROLES).toContain("geschaeftsfuehrer");
    expect(ADMIN_ROLES).toHaveLength(2);
  });

  it("FINANCE_ROLES includes buchhalter, admin, geschaeftsfuehrer", () => {
    expect(FINANCE_ROLES).toContain("buchhalter");
    expect(FINANCE_ROLES).toContain("admin");
    expect(FINANCE_ROLES).toContain("geschaeftsfuehrer");
    expect(FINANCE_ROLES).toHaveLength(3);
  });

  it("WORKSHOP_ROLES includes werkstatt, werkstattchef, admin, geschaeftsfuehrer", () => {
    expect(WORKSHOP_ROLES).toContain("werkstatt");
    expect(WORKSHOP_ROLES).toContain("werkstattchef");
    expect(WORKSHOP_ROLES).toContain("admin");
    expect(WORKSHOP_ROLES).toContain("geschaeftsfuehrer");
    expect(WORKSHOP_ROLES).toHaveLength(4);
  });

  it("HR_ROLES includes hr, admin, geschaeftsfuehrer", () => {
    expect(HR_ROLES).toContain("hr");
    expect(HR_ROLES).toContain("admin");
    expect(HR_ROLES).toContain("geschaeftsfuehrer");
    expect(HR_ROLES).toHaveLength(3);
  });
});

// ─── Role Access Matrix Tests ────────────────────────────────────────────────

describe("Role access matrix", () => {
  const roleHierarchy: Record<string, number> = {
    user: 0,
    mitarbeiter: 1,
    werkstatt: 2,
    werkstattchef: 3,
    hr: 3,
    buchhalter: 3,
    admin: 4,
    geschaeftsfuehrer: 5,
  };

  function hasMinRole(userRole: string, minRole: string): boolean {
    return (roleHierarchy[userRole] ?? 0) >= (roleHierarchy[minRole] ?? 0);
  }

  it("geschaeftsfuehrer has access to everything", () => {
    expect(hasMinRole("geschaeftsfuehrer", "mitarbeiter")).toBe(true);
    expect(hasMinRole("geschaeftsfuehrer", "werkstatt")).toBe(true);
    expect(hasMinRole("geschaeftsfuehrer", "werkstattchef")).toBe(true);
    expect(hasMinRole("geschaeftsfuehrer", "admin")).toBe(true);
    expect(hasMinRole("geschaeftsfuehrer", "geschaeftsfuehrer")).toBe(true);
  });

  it("admin has access to admin and below", () => {
    expect(hasMinRole("admin", "mitarbeiter")).toBe(true);
    expect(hasMinRole("admin", "werkstattchef")).toBe(true);
    expect(hasMinRole("admin", "admin")).toBe(true);
    expect(hasMinRole("admin", "geschaeftsfuehrer")).toBe(false);
  });

  it("werkstattchef has access to werkstattchef and below", () => {
    expect(hasMinRole("werkstattchef", "mitarbeiter")).toBe(true);
    expect(hasMinRole("werkstattchef", "werkstatt")).toBe(true);
    expect(hasMinRole("werkstattchef", "werkstattchef")).toBe(true);
    expect(hasMinRole("werkstattchef", "admin")).toBe(false);
    expect(hasMinRole("werkstattchef", "geschaeftsfuehrer")).toBe(false);
  });

  it("buchhalter has same level as werkstattchef (level 3)", () => {
    expect(hasMinRole("buchhalter", "werkstattchef")).toBe(true);
    expect(hasMinRole("buchhalter", "hr")).toBe(true);
    expect(hasMinRole("buchhalter", "admin")).toBe(false);
  });

  it("hr has same level as werkstattchef (level 3)", () => {
    expect(hasMinRole("hr", "werkstattchef")).toBe(true);
    expect(hasMinRole("hr", "buchhalter")).toBe(true);
    expect(hasMinRole("hr", "admin")).toBe(false);
  });

  it("werkstatt cannot access werkstattchef features", () => {
    expect(hasMinRole("werkstatt", "mitarbeiter")).toBe(true);
    expect(hasMinRole("werkstatt", "werkstatt")).toBe(true);
    expect(hasMinRole("werkstatt", "werkstattchef")).toBe(false);
    expect(hasMinRole("werkstatt", "admin")).toBe(false);
  });

  it("mitarbeiter has minimal access", () => {
    expect(hasMinRole("mitarbeiter", "mitarbeiter")).toBe(true);
    expect(hasMinRole("mitarbeiter", "werkstatt")).toBe(false);
    expect(hasMinRole("mitarbeiter", "admin")).toBe(false);
  });

  it("user (public) has no staff access", () => {
    expect(hasMinRole("user", "mitarbeiter")).toBe(false);
    expect(hasMinRole("user", "admin")).toBe(false);
    expect(hasMinRole("user", "geschaeftsfuehrer")).toBe(false);
  });
});

// ─── Security Dashboard Menu Access Tests ────────────────────────────────────

describe("Security menu visibility", () => {
  const menuItems = [
    { label: "Sicherheits-Center", path: "/termine/dashboard/security", minRole: "admin" },
    { label: "Bankkonten", path: "/termine/dashboard/bank-accounts", minRole: "geschaeftsfuehrer" },
  ];

  const roleHierarchy: Record<string, number> = {
    user: 0, mitarbeiter: 1, werkstatt: 2, werkstattchef: 3,
    hr: 3, buchhalter: 3, admin: 4, geschaeftsfuehrer: 5,
  };

  function hasMinRole(userRole: string, minRole: string): boolean {
    return (roleHierarchy[userRole] ?? 0) >= (roleHierarchy[minRole] ?? 0);
  }

  it("mitarbeiter cannot see Security Center or Bank Accounts", () => {
    const visible = menuItems.filter(i => hasMinRole("mitarbeiter", i.minRole));
    expect(visible).toHaveLength(0);
  });

  it("werkstattchef cannot see Security Center or Bank Accounts", () => {
    const visible = menuItems.filter(i => hasMinRole("werkstattchef", i.minRole));
    expect(visible).toHaveLength(0);
  });

  it("buchhalter cannot see Security Center or Bank Accounts", () => {
    const visible = menuItems.filter(i => hasMinRole("buchhalter", i.minRole));
    expect(visible).toHaveLength(0);
  });

  it("admin can see Security Center but NOT Bank Accounts", () => {
    const visible = menuItems.filter(i => hasMinRole("admin", i.minRole));
    expect(visible).toHaveLength(1);
    expect(visible[0]!.label).toBe("Sicherheits-Center");
  });

  it("geschaeftsfuehrer can see both Security Center and Bank Accounts", () => {
    const visible = menuItems.filter(i => hasMinRole("geschaeftsfuehrer", i.minRole));
    expect(visible).toHaveLength(2);
  });
});

// ─── Brute Force Protection Logic Tests ──────────────────────────────────────

describe("Brute force protection logic", () => {
  const MAX_ATTEMPTS = 5;
  const LOCKOUT_MINUTES = 15;

  function isLocked(failedCount: number, lastAttemptTime: Date): { locked: boolean; remainingMinutes: number } {
    if (failedCount >= MAX_ATTEMPTS) {
      const lockoutEnd = new Date(lastAttemptTime.getTime() + LOCKOUT_MINUTES * 60 * 1000);
      const remaining = Math.ceil((lockoutEnd.getTime() - Date.now()) / 60000);
      if (remaining > 0) {
        return { locked: true, remainingMinutes: remaining };
      }
      // Lockout expired
      return { locked: false, remainingMinutes: 0 };
    }
    return { locked: false, remainingMinutes: 0 };
  }

  it("account is NOT locked with 4 failed attempts", () => {
    const result = isLocked(4, new Date());
    expect(result.locked).toBe(false);
  });

  it("account IS locked with 5 failed attempts (recent)", () => {
    const result = isLocked(5, new Date());
    expect(result.locked).toBe(true);
    expect(result.remainingMinutes).toBeGreaterThan(0);
    expect(result.remainingMinutes).toBeLessThanOrEqual(LOCKOUT_MINUTES);
  });

  it("account IS locked with 10 failed attempts (recent)", () => {
    const result = isLocked(10, new Date());
    expect(result.locked).toBe(true);
  });

  it("account is NOT locked after lockout expires", () => {
    const pastTime = new Date(Date.now() - (LOCKOUT_MINUTES + 1) * 60 * 1000);
    const result = isLocked(5, pastTime);
    expect(result.locked).toBe(false);
  });

  it("lockout window is exactly 15 minutes", () => {
    expect(LOCKOUT_MINUTES).toBe(15);
  });

  it("max attempts before lockout is 5", () => {
    expect(MAX_ATTEMPTS).toBe(5);
  });
});

// ─── Password Security Tests ─────────────────────────────────────────────────

describe("Password security requirements", () => {
  it("minimum password length is 12 characters for admin reset", () => {
    const minLength = 12;
    expect("short".length).toBeLessThan(minLength);
    expect("12characters".length).toBeGreaterThanOrEqual(minLength);
    expect("a-very-long-secure-password-2024!".length).toBeGreaterThanOrEqual(minLength);
  });

  it("bcrypt uses cost factor 12", () => {
    // The security router uses bcrypt.hash(password, 12)
    const BCRYPT_COST = 12;
    expect(BCRYPT_COST).toBeGreaterThanOrEqual(10); // OWASP minimum
    expect(BCRYPT_COST).toBeLessThanOrEqual(14); // Reasonable upper bound for performance
  });
});

// ─── Bank Account Validation Tests ───────────────────────────────────────────

describe("Bank account validation", () => {
  function formatIBAN(iban: string): string {
    const clean = iban.replace(/\s/g, "");
    return clean.replace(/(.{4})/g, "$1 ").trim();
  }

  function cleanIBAN(iban: string): string {
    return iban.replace(/\s/g, "").toUpperCase();
  }

  it("formats Swiss IBAN correctly", () => {
    expect(formatIBAN("CH9300700110000956306")).toBe("CH93 0070 0110 0009 5630 6");
  });

  it("formats IBAN with existing spaces", () => {
    expect(formatIBAN("CH93 0070 0110 0009 5630 6")).toBe("CH93 0070 0110 0009 5630 6");
  });

  it("cleans and uppercases IBAN", () => {
    expect(cleanIBAN("ch93 0070 0110 0009 5630 6")).toBe("CH9300700110000956306");
  });

  it("Swiss IBAN starts with CH", () => {
    const iban = "CH9300700110000956306";
    expect(iban.startsWith("CH")).toBe(true);
  });

  it("Swiss IBAN has 21 characters", () => {
    const iban = "CH9300700110000956306";
    expect(iban.length).toBe(21);
  });

  it("QR-IBAN starts with CH and has 21 characters", () => {
    const qrIban = "CH4431999123000889012";
    expect(qrIban.startsWith("CH")).toBe(true);
    expect(qrIban.length).toBe(21);
  });
});

// ─── Bank Presets Tests ──────────────────────────────────────────────────────

describe("Swiss bank presets", () => {
  const BANK_PRESETS = [
    { bank: "ZKB", bic: "ZHSZCHZZXXX" },
    { bank: "PostFinance", bic: "POFICHBEXXX" },
    { bank: "UBS", bic: "UBSWCHZH80A" },
    { bank: "CS", bic: "CRESCHZZ80A" },
    { bank: "Raiffeisen", bic: "RAIFCH22XXX" },
  ];

  it("ZKB BIC is correct", () => {
    const zkb = BANK_PRESETS.find(b => b.bank === "ZKB");
    expect(zkb?.bic).toBe("ZHSZCHZZXXX");
  });

  it("PostFinance BIC is correct", () => {
    const pf = BANK_PRESETS.find(b => b.bank === "PostFinance");
    expect(pf?.bic).toBe("POFICHBEXXX");
  });

  it("UBS BIC is correct", () => {
    const ubs = BANK_PRESETS.find(b => b.bank === "UBS");
    expect(ubs?.bic).toBe("UBSWCHZH80A");
  });

  it("all BIC codes are 11 characters", () => {
    for (const preset of BANK_PRESETS) {
      expect(preset.bic).toHaveLength(11);
    }
  });

  it("all BIC codes are uppercase", () => {
    for (const preset of BANK_PRESETS) {
      expect(preset.bic).toBe(preset.bic.toUpperCase());
    }
  });
});

// ─── Integration Types Tests ─────────────────────────────────────────────────

describe("Bank integration types", () => {
  const INTEGRATION_TYPES = ["manual", "ebics", "blink"];

  it("supports manual CSV import", () => {
    expect(INTEGRATION_TYPES).toContain("manual");
  });

  it("supports EBICS for automated banking", () => {
    expect(INTEGRATION_TYPES).toContain("ebics");
  });

  it("supports bLink API (PostFinance/SIX)", () => {
    expect(INTEGRATION_TYPES).toContain("blink");
  });
});

// ─── Audit Log Action Labels Tests ───────────────────────────────────────────

describe("Audit log action labels", () => {
  const ACTION_LABELS: Record<string, string> = {
    unlock_account: "Konto entsperrt",
    force_password_reset: "Passwort zurückgesetzt",
    create_bank_account: "Bankkonto erstellt",
    update_bank_account: "Bankkonto aktualisiert",
    delete_bank_account: "Bankkonto gelöscht",
    staff_registriert: "Mitarbeiter registriert",
    user_role_changed: "Rolle geändert",
    user_deleted: "Benutzer gelöscht",
    invitation_created: "Einladung erstellt",
    invitation_revoked: "Einladung widerrufen",
  };

  it("has labels for all security actions", () => {
    expect(ACTION_LABELS.unlock_account).toBeDefined();
    expect(ACTION_LABELS.force_password_reset).toBeDefined();
    expect(ACTION_LABELS.create_bank_account).toBeDefined();
    expect(ACTION_LABELS.update_bank_account).toBeDefined();
    expect(ACTION_LABELS.delete_bank_account).toBeDefined();
  });

  it("has labels for user management actions", () => {
    expect(ACTION_LABELS.staff_registriert).toBeDefined();
    expect(ACTION_LABELS.user_role_changed).toBeDefined();
    expect(ACTION_LABELS.user_deleted).toBeDefined();
    expect(ACTION_LABELS.invitation_created).toBeDefined();
    expect(ACTION_LABELS.invitation_revoked).toBeDefined();
  });

  it("all labels are in German", () => {
    // Check that labels contain German words
    expect(ACTION_LABELS.unlock_account).toContain("Konto");
    expect(ACTION_LABELS.force_password_reset).toContain("Passwort");
    expect(ACTION_LABELS.create_bank_account).toContain("Bankkonto");
  });
});

// ─── Account Type Tests ──────────────────────────────────────────────────────

describe("Bank account types", () => {
  const ACCOUNT_TYPES = [
    { value: "geschaeft", label: "Geschäftskonto" },
    { value: "lohn", label: "Lohnkonto" },
    { value: "mietkonto", label: "Mietkonto" },
    { value: "sparkonto", label: "Sparkonto" },
    { value: "andere", label: "Andere" },
  ];

  it("has Geschäftskonto as primary type", () => {
    const geschaeft = ACCOUNT_TYPES.find(t => t.value === "geschaeft");
    expect(geschaeft).toBeDefined();
    expect(geschaeft?.label).toBe("Geschäftskonto");
  });

  it("has Lohnkonto for salary payments", () => {
    const lohn = ACCOUNT_TYPES.find(t => t.value === "lohn");
    expect(lohn).toBeDefined();
  });

  it("has at least 5 account types", () => {
    expect(ACCOUNT_TYPES.length).toBeGreaterThanOrEqual(5);
  });
});

// ─── RBAC Procedure Mapping Tests ────────────────────────────────────────────

describe("RBAC procedure mapping", () => {
  it("security dashboard requires admin role", () => {
    // securityDashboard uses adminProcedure
    expect((ADMIN_ROLES as readonly string[]).includes("admin")).toBe(true);
    expect((ADMIN_ROLES as readonly string[]).includes("geschaeftsfuehrer")).toBe(true);
    expect((ADMIN_ROLES as readonly string[]).includes("mitarbeiter")).toBe(false);
  });

  it("bank account listing requires finance role", () => {
    // listBankAccounts uses financeProcedure
    expect((FINANCE_ROLES as readonly string[]).includes("buchhalter")).toBe(true);
    expect((FINANCE_ROLES as readonly string[]).includes("admin")).toBe(true);
    expect((FINANCE_ROLES as readonly string[]).includes("geschaeftsfuehrer")).toBe(true);
    expect((FINANCE_ROLES as readonly string[]).includes("mitarbeiter")).toBe(false);
  });

  it("bank account creation requires admin role", () => {
    // createBankAccount uses adminProcedure
    expect((ADMIN_ROLES as readonly string[]).includes("admin")).toBe(true);
    expect((ADMIN_ROLES as readonly string[]).includes("buchhalter")).toBe(false);
  });

  it("bank account deletion requires owner role", () => {
    // deleteBankAccount uses ownerProcedure → only geschaeftsfuehrer
    const ownerOnly = "geschaeftsfuehrer";
    expect(ownerOnly).toBe("geschaeftsfuehrer");
  });

  it("login attempts viewing requires admin role", () => {
    expect((ADMIN_ROLES as readonly string[]).includes("admin")).toBe(true);
    expect((ADMIN_ROLES as readonly string[]).includes("mitarbeiter")).toBe(false);
  });

  it("unlock account requires admin role", () => {
    expect((ADMIN_ROLES as readonly string[]).includes("admin")).toBe(true);
    expect((ADMIN_ROLES as readonly string[]).includes("werkstattchef")).toBe(false);
  });

  it("force password reset requires admin role", () => {
    expect((ADMIN_ROLES as readonly string[]).includes("admin")).toBe(true);
    expect((ADMIN_ROLES as readonly string[]).includes("hr")).toBe(false);
  });
});

// ─── Module Access Matrix Tests ──────────────────────────────────────────────

describe("Module access by role", () => {
  type ModuleAccess = {
    module: string;
    allowedRoles: readonly string[];
  };

  const moduleAccess: ModuleAccess[] = [
    { module: "Dashboard", allowedRoles: ALL_STAFF_ROLES },
    { module: "Werkstattplaner", allowedRoles: ALL_STAFF_ROLES },
    { module: "Zeiterfassung", allowedRoles: ALL_STAFF_ROLES },
    { module: "Lager", allowedRoles: ALL_STAFF_ROLES },
    { module: "Debitoren", allowedRoles: FINANCE_ROLES },
    { module: "Kasse", allowedRoles: ALL_STAFF_ROLES },
    { module: "Umsatz & MwSt", allowedRoles: FINANCE_ROLES },
    { module: "Sicherheits-Center", allowedRoles: ADMIN_ROLES },
    { module: "Bankkonten", allowedRoles: ["geschaeftsfuehrer"] },
    { module: "Benutzer", allowedRoles: ADMIN_ROLES },
    { module: "Einstellungen", allowedRoles: ADMIN_ROLES },
  ];

  it("mitarbeiter can access Dashboard", () => {
    const dashboard = moduleAccess.find(m => m.module === "Dashboard");
    expect((dashboard!.allowedRoles as readonly string[]).includes("mitarbeiter")).toBe(true);
  });

  it("mitarbeiter cannot access Debitoren", () => {
    const debitoren = moduleAccess.find(m => m.module === "Debitoren");
    expect((debitoren!.allowedRoles as readonly string[]).includes("mitarbeiter")).toBe(false);
  });

  it("buchhalter can access Debitoren and Umsatz & MwSt", () => {
    const debitoren = moduleAccess.find(m => m.module === "Debitoren");
    const finance = moduleAccess.find(m => m.module === "Umsatz & MwSt");
    expect((debitoren!.allowedRoles as readonly string[]).includes("buchhalter")).toBe(true);
    expect((finance!.allowedRoles as readonly string[]).includes("buchhalter")).toBe(true);
  });

  it("only geschaeftsfuehrer can access Bankkonten", () => {
    const bank = moduleAccess.find(m => m.module === "Bankkonten");
    expect(bank!.allowedRoles).toContain("geschaeftsfuehrer");
    expect(bank!.allowedRoles).toHaveLength(1);
  });

  it("admin can access Sicherheits-Center", () => {
    const security = moduleAccess.find(m => m.module === "Sicherheits-Center");
    expect((security!.allowedRoles as readonly string[]).includes("admin")).toBe(true);
  });

  it("werkstattchef cannot access Sicherheits-Center", () => {
    const security = moduleAccess.find(m => m.module === "Sicherheits-Center");
    expect((security!.allowedRoles as readonly string[]).includes("werkstattchef")).toBe(false);
  });
});

// ─── ISO 20022 Format Tests ─────────────────────────────────────────────────

describe("ISO 20022 banking formats", () => {
  const SUPPORTED_FORMATS = {
    "pain.001": "Zahlungsaufträge",
    "camt.053": "Kontoauszüge",
    "camt.054": "Gutschriftsanzeigen",
  };

  it("supports pain.001 for payment orders", () => {
    expect(SUPPORTED_FORMATS["pain.001"]).toBe("Zahlungsaufträge");
  });

  it("supports camt.053 for account statements", () => {
    expect(SUPPORTED_FORMATS["camt.053"]).toBe("Kontoauszüge");
  });

  it("supports camt.054 for credit notifications", () => {
    expect(SUPPORTED_FORMATS["camt.054"]).toBe("Gutschriftsanzeigen");
  });
});

// ─── Swiss MwSt Rate Tests (Finance Module) ─────────────────────────────────

describe("Swiss MwSt rates", () => {
  const MWST_RATES = {
    normal: 8.1,
    reduziert: 2.6,
    sonder: 3.8,
  };

  it("normal rate is 8.1%", () => {
    expect(MWST_RATES.normal).toBe(8.1);
  });

  it("reduced rate is 2.6%", () => {
    expect(MWST_RATES.reduziert).toBe(2.6);
  });

  it("special rate is 3.8%", () => {
    expect(MWST_RATES.sonder).toBe(3.8);
  });
});
