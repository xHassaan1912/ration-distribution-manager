import { describe, expect, it } from "vitest";
import {
  ADMIN_PERMISSIONS,
  canAccessModule,
  canDemoteAdmin,
  canManageStaff,
  canReviewFamilies,
  canViewFullCnic,
  promoteToAdmin,
  sanitizeFamilyForUser,
  validateNewStaffInput,
  validateReviewDecision,
  type DeskUser,
  type StaffPermissions,
} from "../lib/access-control";
import type { Family } from "../lib/ration-desk";

function makeAdmin(overrides: Partial<DeskUser> = {}): DeskUser {
  return {
    id: "admin-1",
    email: "admin@desk.org",
    name: "Primary Admin",
    role: "admin",
    permissions: { ...ADMIN_PERMISSIONS },
    ...overrides,
  };
}

function makeStaff(
  permissions: Partial<StaffPermissions> = {},
  overrides: Partial<DeskUser> = {}
): DeskUser {
  return {
    id: "staff-1",
    email: "staff@desk.org",
    name: "Volunteer Ali",
    role: "staff",
    permissions: {
      families: false,
      stock: false,
      distribution: false,
      report: false,
      viewFullCnic: false,
      ...permissions,
    },
    ...overrides,
  };
}

const sampleFamily: Family = {
  name: "Tariq Mahmood",
  cnic: "42101-1234567-1",
  phone: "03001234567",
  area: "Orangi",
  members: 4,
  income: 28000,
  status: "eligible",
};

describe("Feature 05: Admin & Staff Portals (RBAC & CNIC Privacy)", () => {
  describe("R27: Roles & default capabilities", () => {
    it("R27-a: Admin has full access to every module, CNIC reveal, and staff management", () => {
      const admin = makeAdmin();

      expect(canAccessModule(admin, "families")).toBe(true);
      expect(canAccessModule(admin, "stock")).toBe(true);
      expect(canAccessModule(admin, "distribution")).toBe(true);
      expect(canAccessModule(admin, "report")).toBe(true);
      expect(canViewFullCnic(admin)).toBe(true);
      expect(canManageStaff(admin)).toBe(true);
    });
  });

  describe("R28: Admin-only staff management", () => {
    it("R28-a: Staff cannot manage staff accounts, edit permissions, or promote admins", () => {
      const fullPermStaff = makeStaff({
        families: true,
        stock: true,
        distribution: true,
        report: true,
        viewFullCnic: true,
      });

      expect(canManageStaff(fullPermStaff)).toBe(false);
    });

    it("R28-b: Admin validates and normalizes new Staff input and rejects duplicates or invalid emails", () => {
      const existing: DeskUser[] = [makeAdmin({ email: "admin@desk.org" })];

      const valid = validateNewStaffInput(
        {
          name: "  Ali Raza  ",
          email: "  Ali@Desk.org ",
          permissions: {
            families: true,
            stock: false,
            distribution: false,
            report: false,
            viewFullCnic: false,
          },
        },
        existing
      );

      expect(valid).toEqual({
        ok: true,
        name: "Ali Raza",
        email: "ali@desk.org",
        permissions: {
          families: true,
          stock: false,
          distribution: false,
          report: false,
          viewFullCnic: false,
        },
      });

      const dup = validateNewStaffInput(
        {
          name: "Duplicate",
          email: "ADMIN@DESK.ORG",
          permissions: {
            families: true,
            stock: false,
            distribution: false,
            report: false,
            viewFullCnic: false,
          },
        },
        existing
      );
      expect(dup.ok).toBe(false);

      const badEmail = validateNewStaffInput(
        {
          name: "No Email",
          email: "not-an-email",
          permissions: {
            families: false,
            stock: false,
            distribution: false,
            report: false,
            viewFullCnic: false,
          },
        },
        existing
      );
      expect(badEmail.ok).toBe(false);

      const emptyName = validateNewStaffInput(
        {
          name: "   ",
          email: "sadia@desk.org",
          permissions: {
            families: false,
            stock: false,
            distribution: false,
            report: false,
            viewFullCnic: false,
          },
        },
        existing
      );
      expect(emptyName.ok).toBe(false);
    });
  });

  describe("R29: Granular Staff permissions", () => {
    it("R29-a: Staff only accesses modules explicitly granted by Admin", () => {
      const stockOnlyStaff = makeStaff({ stock: true });

      expect(canAccessModule(stockOnlyStaff, "stock")).toBe(true);
      expect(canAccessModule(stockOnlyStaff, "families")).toBe(false);
      expect(canAccessModule(stockOnlyStaff, "distribution")).toBe(false);
      expect(canAccessModule(stockOnlyStaff, "report")).toBe(false);
      expect(canViewFullCnic(stockOnlyStaff)).toBe(false);
    });
  });

  describe("R30: Multiple Admins & last-Admin protection", () => {
    it("R30-a: promoting a Staff member to Admin keeps existing Admins (multiple Admins allowed)", () => {
      const adminA = makeAdmin({ id: "a1", email: "admin1@desk.org" });
      const staffB = makeStaff({ families: true }, { id: "s1", email: "staff1@desk.org" });

      const updated = promoteToAdmin("s1", [adminA, staffB]);
      expect(updated.ok).toBe(true);
      if (updated.ok) {
        const admins = updated.users.filter((u) => u.role === "admin");
        expect(admins.map((u) => u.id)).toEqual(["a1", "s1"]);
        expect(updated.users.find((u) => u.id === "s1")?.permissions).toEqual(
          ADMIN_PERMISSIONS
        );
      }
    });

    it("R30-b: refuses demoting the last remaining Admin, but allows demoting when multiple Admins exist", () => {
      const soleAdmin = makeAdmin({ id: "a1" });
      const staffB = makeStaff({}, { id: "s1" });

      const blocked = canDemoteAdmin("a1", [soleAdmin, staffB]);
      expect(blocked.ok).toBe(false);

      const secondAdmin = makeAdmin({ id: "a2", email: "admin2@desk.org" });
      const allowed = canDemoteAdmin("a2", [soleAdmin, secondAdmin, staffB]);
      expect(allowed.ok).toBe(true);
    });
  });

  describe("R31: Server-side CNIC redaction & reveal permission", () => {
    it("R31-a: Staff without viewFullCnic never receives raw unmasked CNIC", () => {
      const staffNoCnic = makeStaff({ families: true, viewFullCnic: false });
      const safe = sanitizeFamilyForUser(sampleFamily, staffNoCnic);

      expect(safe.maskedCnic).toBe("42101-*******-1");
      expect(safe.canRevealCnic).toBe(false);
      expect(safe.fullCnic).toBeUndefined();
      expect(JSON.stringify(safe)).not.toContain("42101-1234567-1");
    });

    it("R31-b: Admin and permitted Staff get masked default plus fullCnic for toggle reveal", () => {
      const admin = makeAdmin();
      const permittedStaff = makeStaff({ families: true, viewFullCnic: true });

      const forAdmin = sanitizeFamilyForUser(sampleFamily, admin);
      expect(forAdmin.maskedCnic).toBe("42101-*******-1");
      expect(forAdmin.canRevealCnic).toBe(true);
      expect(forAdmin.fullCnic).toBe("42101-1234567-1");

      const forStaff = sanitizeFamilyForUser(sampleFamily, permittedStaff);
      expect(forStaff.maskedCnic).toBe("42101-*******-1");
      expect(forStaff.canRevealCnic).toBe(true);
      expect(forStaff.fullCnic).toBe("42101-1234567-1");
    });
  });

  describe("R32: Unauthenticated refusal", () => {
    it("R32-a: unauthenticated user (null) is refused from every module, staff management, and CNIC reveal", () => {
      expect(canAccessModule(null, "families")).toBe(false);
      expect(canAccessModule(null, "stock")).toBe(false);
      expect(canAccessModule(null, "distribution")).toBe(false);
      expect(canAccessModule(null, "report")).toBe(false);
      expect(canManageStaff(null)).toBe(false);
      expect(canViewFullCnic(null)).toBe(false);

      const safe = sanitizeFamilyForUser(sampleFamily, null);
      expect(safe.canRevealCnic).toBe(false);
      expect(safe.fullCnic).toBeUndefined();
    });
  });

  describe("R34: Admin-only Supervisor Review queue", () => {
    it("R34-a: Admin approving a review family resolves to eligible, rejecting resolves to not_eligible", () => {
      const admin = makeAdmin();
      expect(canReviewFamilies(admin)).toBe(true);

      const approved = validateReviewDecision("review", "approve");
      expect(approved).toEqual({ ok: true, nextStatus: "eligible" });

      const rejected = validateReviewDecision("review", "reject");
      expect(rejected).toEqual({ ok: true, nextStatus: "not_eligible" });
    });

    it("R34-b: Staff user (even with all permissions) and unauthenticated user cannot approve or reject review families", () => {
      const fullStaff = makeStaff({
        families: true,
        stock: true,
        distribution: true,
        report: true,
        viewFullCnic: true,
      });

      expect(canReviewFamilies(fullStaff)).toBe(false);
      expect(canReviewFamilies(null)).toBe(false);
    });

    it("R34-c: refuses reviewing families not in review status or invalid decisions", () => {
      expect(validateReviewDecision("eligible", "approve").ok).toBe(false);
      expect(validateReviewDecision("not_eligible", "reject").ok).toBe(false);
      expect(validateReviewDecision("review", "maybe" as "approve").ok).toBe(false);
    });
  });
});
