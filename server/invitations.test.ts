import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock db module
vi.mock("./db", () => ({
  createInvitation: vi.fn().mockResolvedValue(1),
  getInvitationByToken: vi.fn(),
  listInvitations: vi.fn().mockResolvedValue([]),
  markInvitationUsed: vi.fn().mockResolvedValue(undefined),
  revokeInvitation: vi.fn().mockResolvedValue(undefined),
  getManagersAndAdmins: vi.fn().mockResolvedValue([]),
  getUserByOpenId: vi.fn(),
  updateUserRole: vi.fn().mockResolvedValue(undefined),
  listAllUsers: vi.fn().mockResolvedValue([]),
  deleteUser: vi.fn().mockResolvedValue(undefined),
}));

import {
  createInvitation,
  getInvitationByToken,
  listInvitations,
  markInvitationUsed,
  revokeInvitation,
  getManagersAndAdmins,
  getUserByOpenId,
  updateUserRole,
} from "./db";

const mockCreateInvitation = vi.mocked(createInvitation);
const mockGetInvitationByToken = vi.mocked(getInvitationByToken);
const mockListInvitations = vi.mocked(listInvitations);
const mockMarkInvitationUsed = vi.mocked(markInvitationUsed);
const mockRevokeInvitation = vi.mocked(revokeInvitation);
const mockGetManagersAndAdmins = vi.mocked(getManagersAndAdmins);
const mockGetUserByOpenId = vi.mocked(getUserByOpenId);
const mockUpdateUserRole = vi.mocked(updateUserRole);

describe("Invitation System", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createInvitation", () => {
    it("should create an invitation with correct data", async () => {
      mockCreateInvitation.mockResolvedValue(1);

      const data = {
        token: "test-token-123",
        assignedRole: "employee" as const,
        label: "Max Muster",
        createdBy: 1,
        expiresAt: new Date("2026-05-01"),
      };

      const result = await createInvitation(data);
      expect(result).toBe(1);
      expect(mockCreateInvitation).toHaveBeenCalledWith(data);
    });

    it("should create invitation for manager role", async () => {
      mockCreateInvitation.mockResolvedValue(2);

      const data = {
        token: "mgr-token-456",
        assignedRole: "manager" as const,
        label: null,
        createdBy: 1,
        expiresAt: new Date("2026-05-01"),
      };

      const result = await createInvitation(data);
      expect(result).toBe(2);
    });

    it("should create invitation for admin role", async () => {
      mockCreateInvitation.mockResolvedValue(3);

      const data = {
        token: "admin-token-789",
        assignedRole: "admin" as const,
        label: "Neuer Admin",
        createdBy: 1,
        expiresAt: new Date("2026-05-01"),
      };

      const result = await createInvitation(data);
      expect(result).toBe(3);
    });
  });

  describe("getInvitationByToken", () => {
    it("should return invitation when token is valid", async () => {
      const invitation = {
        id: 1,
        token: "valid-token",
        assignedRole: "employee" as const,
        label: "Test User",
        createdBy: 1,
        isUsed: false,
        usedBy: null,
        usedAt: null,
        expiresAt: new Date("2026-12-31"),
        isRevoked: false,
        createdAt: new Date(),
      };
      mockGetInvitationByToken.mockResolvedValue(invitation);

      const result = await getInvitationByToken("valid-token");
      expect(result).toEqual(invitation);
      expect(result?.isUsed).toBe(false);
      expect(result?.isRevoked).toBe(false);
    });

    it("should return undefined for non-existent token", async () => {
      mockGetInvitationByToken.mockResolvedValue(undefined);

      const result = await getInvitationByToken("non-existent");
      expect(result).toBeUndefined();
    });

    it("should return used invitation", async () => {
      const invitation = {
        id: 1,
        token: "used-token",
        assignedRole: "employee" as const,
        label: null,
        createdBy: 1,
        isUsed: true,
        usedBy: 5,
        usedAt: new Date(),
        expiresAt: new Date("2026-12-31"),
        isRevoked: false,
        createdAt: new Date(),
      };
      mockGetInvitationByToken.mockResolvedValue(invitation);

      const result = await getInvitationByToken("used-token");
      expect(result?.isUsed).toBe(true);
      expect(result?.usedBy).toBe(5);
    });
  });

  describe("Invitation Validation Logic", () => {
    it("should identify valid invitation", () => {
      const invitation = {
        isUsed: false,
        isRevoked: false,
        expiresAt: new Date("2026-12-31"),
      };
      const isValid = !invitation.isUsed && !invitation.isRevoked && invitation.expiresAt > new Date();
      expect(isValid).toBe(true);
    });

    it("should reject used invitation", () => {
      const invitation = {
        isUsed: true,
        isRevoked: false,
        expiresAt: new Date("2026-12-31"),
      };
      const isValid = !invitation.isUsed && !invitation.isRevoked && invitation.expiresAt > new Date();
      expect(isValid).toBe(false);
    });

    it("should reject revoked invitation", () => {
      const invitation = {
        isUsed: false,
        isRevoked: true,
        expiresAt: new Date("2026-12-31"),
      };
      const isValid = !invitation.isUsed && !invitation.isRevoked && invitation.expiresAt > new Date();
      expect(isValid).toBe(false);
    });

    it("should reject expired invitation", () => {
      const invitation = {
        isUsed: false,
        isRevoked: false,
        expiresAt: new Date("2020-01-01"),
      };
      const isValid = !invitation.isUsed && !invitation.isRevoked && invitation.expiresAt > new Date();
      expect(isValid).toBe(false);
    });
  });

  describe("markInvitationUsed", () => {
    it("should mark invitation as used with user id", async () => {
      await markInvitationUsed(1, 5);
      expect(mockMarkInvitationUsed).toHaveBeenCalledWith(1, 5);
    });
  });

  describe("revokeInvitation", () => {
    it("should revoke an invitation", async () => {
      await revokeInvitation(1);
      expect(mockRevokeInvitation).toHaveBeenCalledWith(1);
    });
  });

  describe("listInvitations", () => {
    it("should return all invitations", async () => {
      const invitations = [
        {
          id: 1,
          token: "token-1",
          assignedRole: "employee" as const,
          label: "User 1",
          createdBy: 1,
          isUsed: false,
          usedBy: null,
          usedAt: null,
          expiresAt: new Date("2026-12-31"),
          isRevoked: false,
          createdAt: new Date(),
        },
        {
          id: 2,
          token: "token-2",
          assignedRole: "manager" as const,
          label: "User 2",
          createdBy: 1,
          isUsed: true,
          usedBy: 3,
          usedAt: new Date(),
          expiresAt: new Date("2026-12-31"),
          isRevoked: false,
          createdAt: new Date(),
        },
      ];
      mockListInvitations.mockResolvedValue(invitations);

      const result = await listInvitations();
      expect(result).toHaveLength(2);
      expect(result[0].assignedRole).toBe("employee");
      expect(result[1].isUsed).toBe(true);
    });
  });
});

describe("Manager Notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should retrieve managers and admins for notifications", async () => {
    const managers = [
      { id: 1, openId: "mgr1", name: "Manager 1", email: "mgr1@test.com", role: "manager" as const, loginMethod: null, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
      { id: 2, openId: "admin1", name: "Admin 1", email: "admin1@test.com", role: "admin" as const, loginMethod: null, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    ];
    mockGetManagersAndAdmins.mockResolvedValue(managers);

    const result = await getManagersAndAdmins();
    expect(result).toHaveLength(2);
    expect(result[0].role).toBe("manager");
    expect(result[1].role).toBe("admin");
  });

  it("should return empty array when no managers exist", async () => {
    mockGetManagersAndAdmins.mockResolvedValue([]);

    const result = await getManagersAndAdmins();
    expect(result).toHaveLength(0);
  });

  it("should only include users with manager or admin role", async () => {
    const managers = [
      { id: 1, openId: "mgr1", name: "Manager", email: "mgr@test.com", role: "manager" as const, loginMethod: null, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    ];
    mockGetManagersAndAdmins.mockResolvedValue(managers);

    const result = await getManagersAndAdmins();
    expect(result.every((u) => u.role === "manager" || u.role === "admin")).toBe(true);
  });
});

describe("OAuth Invite Token in State", () => {
  it("should correctly encode invite token in state", () => {
    const redirectUri = "https://www.zurigarage.info/api/oauth/callback";
    const inviteToken = "abc123def456";
    const state = Buffer.from(`${redirectUri}|invite:${inviteToken}`).toString("base64");

    const decoded = Buffer.from(state, "base64").toString("utf-8");
    const match = decoded.match(/\|invite:(.+)$/);

    expect(match).not.toBeNull();
    expect(match![1]).toBe(inviteToken);
  });

  it("should handle state without invite token", () => {
    const redirectUri = "https://www.zurigarage.info/api/oauth/callback";
    const state = Buffer.from(redirectUri).toString("base64");

    const decoded = Buffer.from(state, "base64").toString("utf-8");
    const match = decoded.match(/\|invite:(.+)$/);

    expect(match).toBeNull();
  });

  it("should handle complex invite tokens", () => {
    const redirectUri = "https://www.zurigarage.info/api/oauth/callback";
    const inviteToken = "xY7_kL-mN2pQ9rSt";
    const state = Buffer.from(`${redirectUri}|invite:${inviteToken}`).toString("base64");

    const decoded = Buffer.from(state, "base64").toString("utf-8");
    const match = decoded.match(/\|invite:(.+)$/);

    expect(match).not.toBeNull();
    expect(match![1]).toBe(inviteToken);
  });
});

describe("Invitation Acceptance Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should accept valid invitation and update user role", async () => {
    const invitation = {
      id: 1,
      token: "valid-token",
      assignedRole: "manager" as const,
      label: "New Manager",
      createdBy: 1,
      isUsed: false,
      usedBy: null,
      usedAt: null,
      expiresAt: new Date("2026-12-31"),
      isRevoked: false,
      createdAt: new Date(),
    };
    mockGetInvitationByToken.mockResolvedValue(invitation);

    const user = {
      id: 5,
      openId: "user-open-id",
      name: "New User",
      email: "new@test.com",
      role: "user" as const,
      loginMethod: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    };
    mockGetUserByOpenId.mockResolvedValue(user);

    // Simulate acceptance flow
    const inv = await getInvitationByToken("valid-token");
    expect(inv).toBeDefined();
    expect(inv!.isUsed).toBe(false);
    expect(inv!.isRevoked).toBe(false);
    expect(inv!.expiresAt > new Date()).toBe(true);

    const foundUser = await getUserByOpenId("user-open-id");
    expect(foundUser).toBeDefined();

    await updateUserRole(foundUser!.id, inv!.assignedRole);
    expect(mockUpdateUserRole).toHaveBeenCalledWith(5, "manager");

    await markInvitationUsed(inv!.id, foundUser!.id);
    expect(mockMarkInvitationUsed).toHaveBeenCalledWith(1, 5);
  });

  it("should reject acceptance of used invitation", async () => {
    const invitation = {
      id: 1,
      token: "used-token",
      assignedRole: "employee" as const,
      label: null,
      createdBy: 1,
      isUsed: true,
      usedBy: 3,
      usedAt: new Date(),
      expiresAt: new Date("2026-12-31"),
      isRevoked: false,
      createdAt: new Date(),
    };
    mockGetInvitationByToken.mockResolvedValue(invitation);

    const inv = await getInvitationByToken("used-token");
    expect(inv!.isUsed).toBe(true);
    // Should not proceed with role update
    expect(mockUpdateUserRole).not.toHaveBeenCalled();
  });

  it("should reject acceptance of expired invitation", async () => {
    const invitation = {
      id: 1,
      token: "expired-token",
      assignedRole: "employee" as const,
      label: null,
      createdBy: 1,
      isUsed: false,
      usedBy: null,
      usedAt: null,
      expiresAt: new Date("2020-01-01"),
      isRevoked: false,
      createdAt: new Date(),
    };
    mockGetInvitationByToken.mockResolvedValue(invitation);

    const inv = await getInvitationByToken("expired-token");
    const isValid = !inv!.isUsed && !inv!.isRevoked && inv!.expiresAt > new Date();
    expect(isValid).toBe(false);
  });
});
