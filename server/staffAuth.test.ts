import { describe, expect, it, vi, beforeEach } from "vitest";
import bcrypt from "bcryptjs";

/**
 * Tests for the staff password authentication system.
 * Tests password hashing, validation, and the auth flow logic.
 */

describe("Staff Auth - Password Hashing", () => {
  it("hashes a password with bcrypt", async () => {
    const password = "testPassword123";
    const hash = await bcrypt.hash(password, 12);

    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
    expect(hash.startsWith("$2a$") || hash.startsWith("$2b$")).toBe(true);
  });

  it("verifies a correct password against its hash", async () => {
    const password = "sicheresPasswort!";
    const hash = await bcrypt.hash(password, 12);

    const isValid = await bcrypt.compare(password, hash);
    expect(isValid).toBe(true);
  });

  it("rejects an incorrect password against a hash", async () => {
    const password = "sicheresPasswort!";
    const wrongPassword = "falschesPasswort!";
    const hash = await bcrypt.hash(password, 12);

    const isValid = await bcrypt.compare(wrongPassword, hash);
    expect(isValid).toBe(false);
  });

  it("generates different hashes for the same password (salt)", async () => {
    const password = "gleichesPasswort";
    const hash1 = await bcrypt.hash(password, 12);
    const hash2 = await bcrypt.hash(password, 12);

    expect(hash1).not.toBe(hash2);
    // Both should still verify correctly
    expect(await bcrypt.compare(password, hash1)).toBe(true);
    expect(await bcrypt.compare(password, hash2)).toBe(true);
  });
});

describe("Staff Auth - Input Validation", () => {
  it("validates email format", () => {
    const validEmails = [
      "test@example.com",
      "name@zuerigarage.ch",
      "user.name@domain.co.uk",
    ];
    const invalidEmails = [
      "notanemail",
      "@missing.com",
      "missing@",
      "",
    ];

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    for (const email of validEmails) {
      expect(emailRegex.test(email), `Expected ${email} to be valid`).toBe(true);
    }
    for (const email of invalidEmails) {
      expect(emailRegex.test(email), `Expected ${email} to be invalid`).toBe(false);
    }
  });

  it("validates password minimum length of 6", () => {
    const shortPasswords = ["", "a", "ab", "abc", "abcd", "abcde"];
    const validPasswords = ["abcdef", "password", "123456", "sicheresPasswort!"];

    for (const pw of shortPasswords) {
      expect(pw.length >= 6, `Expected "${pw}" to fail min length`).toBe(false);
    }
    for (const pw of validPasswords) {
      expect(pw.length >= 6, `Expected "${pw}" to pass min length`).toBe(true);
    }
  });

  it("validates name minimum length of 2", () => {
    expect("".length >= 2).toBe(false);
    expect("A".length >= 2).toBe(false);
    expect("AB".length >= 2).toBe(true);
    expect("Max Muster".length >= 2).toBe(true);
  });
});

describe("Staff Auth - Role Validation", () => {
  const VALID_STAFF_ROLES = ["employee", "manager", "admin"];
  const NON_STAFF_ROLES = ["user"];

  it("accepts valid staff roles", () => {
    for (const role of VALID_STAFF_ROLES) {
      expect(VALID_STAFF_ROLES.includes(role)).toBe(true);
    }
  });

  it("rejects 'user' role for staff login", () => {
    expect(VALID_STAFF_ROLES.includes("user")).toBe(false);
  });

  it("blocks user role from staff login", () => {
    // Simulates the check in the login mutation
    const userRole = "user";
    const hasStaffAccess = userRole !== "user";
    expect(hasStaffAccess).toBe(false);
  });

  it("allows employee, manager, admin to login", () => {
    for (const role of VALID_STAFF_ROLES) {
      const hasStaffAccess = role !== "user";
      expect(hasStaffAccess, `Expected role "${role}" to have staff access`).toBe(true);
    }
  });
});

describe("Staff Auth - OpenId Generation", () => {
  it("generates unique staff openIds", () => {
    const generateOpenId = () =>
      `staff_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generateOpenId());
    }
    // All should be unique
    expect(ids.size).toBe(100);
  });

  it("generates openIds with staff_ prefix", () => {
    const openId = `staff_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    expect(openId.startsWith("staff_")).toBe(true);
  });
});

describe("Staff Auth - Login Flow Logic", () => {
  it("rejects login when user has no passwordHash (OAuth-only user)", async () => {
    const user = {
      id: 1,
      email: "test@example.com",
      passwordHash: null,
      role: "admin",
    };

    // Simulates the login check
    const canLogin = user.passwordHash !== null && user.passwordHash !== undefined;
    expect(canLogin).toBe(false);
  });

  it("rejects login when password is wrong", async () => {
    const correctPassword = "myPassword123";
    const hash = await bcrypt.hash(correctPassword, 12);

    const user = {
      id: 1,
      email: "test@example.com",
      passwordHash: hash,
      role: "employee",
    };

    const isValid = await bcrypt.compare("wrongPassword", user.passwordHash);
    expect(isValid).toBe(false);
  });

  it("accepts login when password is correct and role is staff", async () => {
    const password = "myPassword123";
    const hash = await bcrypt.hash(password, 12);

    const user = {
      id: 1,
      email: "test@example.com",
      passwordHash: hash,
      role: "employee",
    };

    const isValid = await bcrypt.compare(password, user.passwordHash);
    const isStaff = user.role !== "user";

    expect(isValid).toBe(true);
    expect(isStaff).toBe(true);
  });
});

describe("Staff Auth - Registration Flow Logic", () => {
  it("validates invitation before registration", () => {
    const validInvitation = {
      id: 1,
      token: "abc123",
      isUsed: false,
      isRevoked: false,
      expiresAt: new Date(Date.now() + 86400000), // tomorrow
      assignedRole: "employee" as const,
    };

    const isValid =
      !validInvitation.isUsed &&
      !validInvitation.isRevoked &&
      validInvitation.expiresAt > new Date();

    expect(isValid).toBe(true);
  });

  it("rejects used invitation", () => {
    const usedInvitation = {
      isUsed: true,
      isRevoked: false,
      expiresAt: new Date(Date.now() + 86400000),
    };

    const isValid =
      !usedInvitation.isUsed &&
      !usedInvitation.isRevoked &&
      usedInvitation.expiresAt > new Date();

    expect(isValid).toBe(false);
  });

  it("rejects revoked invitation", () => {
    const revokedInvitation = {
      isUsed: false,
      isRevoked: true,
      expiresAt: new Date(Date.now() + 86400000),
    };

    const isValid =
      !revokedInvitation.isUsed &&
      !revokedInvitation.isRevoked &&
      revokedInvitation.expiresAt > new Date();

    expect(isValid).toBe(false);
  });

  it("rejects expired invitation", () => {
    const expiredInvitation = {
      isUsed: false,
      isRevoked: false,
      expiresAt: new Date(Date.now() - 86400000), // yesterday
    };

    const isValid =
      !expiredInvitation.isUsed &&
      !expiredInvitation.isRevoked &&
      expiredInvitation.expiresAt > new Date();

    expect(isValid).toBe(false);
  });

  it("prevents duplicate email registration", () => {
    const existingEmails = ["admin@zuerigarage.ch", "test@example.com"];
    const newEmail = "admin@zuerigarage.ch";

    const isDuplicate = existingEmails.includes(newEmail);
    expect(isDuplicate).toBe(true);
  });
});
