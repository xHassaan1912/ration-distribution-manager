/**
 * Pure Admin & Staff access-control and CNIC visibility rules.
 * No React, no localStorage, no database imports.
 */
import { maskCnic, type Family, type Result, type Status } from "./ration-desk";

export type UserRole = "admin" | "staff";
export type DeskModule = "families" | "stock" | "distribution" | "report";
export type ReviewDecision = "approve" | "reject";

export type StaffPermissions = {
  families: boolean;
  stock: boolean;
  distribution: boolean;
  report: boolean;
  viewFullCnic: boolean;
};

export type DeskUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  permissions: StaffPermissions;
};

export type NewStaffInput = {
  name: string;
  email: string;
  permissions: StaffPermissions;
};

export type SafeFamilyView = Omit<Family, "cnic"> & {
  id: string;
  maskedCnic: string;
  canRevealCnic: boolean;
  fullCnic?: string;
};

export const ADMIN_PERMISSIONS: Readonly<StaffPermissions> = {
  families: true,
  stock: true,
  distribution: true,
  report: true,
  viewFullCnic: true,
};

export const DEFAULT_STAFF_PERMISSIONS: Readonly<StaffPermissions> = {
  families: true,
  stock: false,
  distribution: false,
  report: false,
  viewFullCnic: false,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function canManageStaff(user: DeskUser | null): boolean {
  return user !== null && user.role === "admin";
}

export function canReviewFamilies(user: DeskUser | null): boolean {
  return user !== null && user.role === "admin";
}

export function validateReviewDecision(
  currentStatus: Status,
  decision: string
): Result<{ nextStatus: Status }> {
  if (currentStatus !== "review") {
    return {
      ok: false,
      error: "Only families currently in Supervisor Review status can be approved or rejected.",
    };
  }
  if (decision === "approve") {
    return { ok: true, nextStatus: "eligible" };
  }
  if (decision === "reject") {
    return { ok: true, nextStatus: "not_eligible" };
  }
  return { ok: false, error: 'Decision must be either "approve" or "reject".' };
}

export function canAccessModule(user: DeskUser | null, module: DeskModule): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return Boolean(user.permissions[module]);
}

export function canViewFullCnic(user: DeskUser | null): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return Boolean(user.permissions.viewFullCnic);
}

function hashFamilyKey(cnic: string): string {
  let hash = 2166136261;
  for (let i = 0; i < cnic.length; i++) {
    hash ^= cnic.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fam_${(hash >>> 0).toString(16)}`;
}

/**
 * Strips raw CNIC from family payloads unless the user is explicitly allowed
 * to reveal full CNICs (Admin or Staff granted `viewFullCnic`).
 */
export function sanitizeFamilyForUser(
  family: Family,
  user: DeskUser | null
): SafeFamilyView {
  const allowed = canViewFullCnic(user);
  const masked = maskCnic(family.cnic);
  const base: SafeFamilyView = {
    id: hashFamilyKey(family.cnic),
    name: family.name,
    phone: family.phone,
    area: family.area,
    members: family.members,
    income: family.income,
    status: family.status,
    maskedCnic: masked,
    canRevealCnic: allowed,
  };
  if (allowed) {
    base.fullCnic = family.cnic;
  }
  return base;
}

export function validateNewStaffInput(
  input: NewStaffInput,
  existingUsers: DeskUser[]
): Result<{ name: string; email: string; permissions: StaffPermissions }> {
  if (typeof input.name !== "string" || input.name.trim().length === 0) {
    return { ok: false, error: "Staff name is required." };
  }
  if (typeof input.email !== "string" || !EMAIL_REGEX.test(input.email.trim())) {
    return { ok: false, error: "A valid staff email address is required." };
  }

  const normalizedEmail = normalizeEmail(input.email);
  if (existingUsers.some((u) => normalizeEmail(u.email) === normalizedEmail)) {
    return { ok: false, error: "A user with this email already exists." };
  }

  return {
    ok: true,
    name: input.name.trim(),
    email: normalizedEmail,
    permissions: {
      families: Boolean(input.permissions.families),
      stock: Boolean(input.permissions.stock),
      distribution: Boolean(input.permissions.distribution),
      report: Boolean(input.permissions.report),
      viewFullCnic: Boolean(input.permissions.viewFullCnic),
    },
  };
}

/**
 * Promotes a Staff user to Admin while keeping all existing Admins as Admin
 * (multiple Admins allowed).
 */
export function promoteToAdmin(
  targetUserId: string,
  users: DeskUser[]
): Result<{ users: DeskUser[] }> {
  const exists = users.some((u) => u.id === targetUserId);
  if (!exists) {
    return { ok: false, error: "User not found." };
  }

  const nextUsers = users.map((u) =>
    u.id === targetUserId
      ? { ...u, role: "admin" as const, permissions: { ...ADMIN_PERMISSIONS } }
      : { ...u, permissions: { ...u.permissions } }
  );

  return { ok: true, users: nextUsers };
}

/**
 * Allows demoting an Admin back to Staff only if at least one other Admin remains.
 */
export function canDemoteAdmin(targetUserId: string, users: DeskUser[]): Result {
  const target = users.find((u) => u.id === targetUserId);
  if (!target) {
    return { ok: false, error: "User not found." };
  }
  if (target.role !== "admin") {
    return { ok: true };
  }

  const adminCount = users.filter((u) => u.role === "admin").length;
  if (adminCount <= 1) {
    return {
      ok: false,
      error: "Cannot demote the last remaining Admin. Promote another Admin first.",
    };
  }
  return { ok: true };
}
