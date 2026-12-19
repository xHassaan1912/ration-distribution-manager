import crypto from "crypto";
import dns from "node:dns";
import { NextResponse } from "next/server";

dns.setDefaultResultOrder("ipv4first");
import { createNeonAuth, type NeonAuth } from "@neondatabase/auth/next/server";
import {
  ADMIN_PERMISSIONS,
  canAccessModule,
  canManageStaff,
  normalizeEmail,
  type DeskModule,
  type DeskUser,
} from "../../lib/access-control";
import {
  createDeskUser,
  findDeskUserByEmail,
  isDatabaseConfigured,
  listDeskUsers,
} from "./db";

export function isNeonAuthConfigured(): boolean {
  const baseUrl = process.env.NEON_AUTH_BASE_URL?.trim() ?? "";
  const secret = process.env.NEON_AUTH_COOKIE_SECRET?.trim() ?? "";
  return baseUrl.length > 0 && secret.length >= 32;
}

let cachedAuth: NeonAuth | null = null;

/**
 * Lazily creates the Neon Auth server instance at runtime so `next build`
 * succeeds even when `.env.local` is not present.
 */
export function getNeonAuth(): NeonAuth {
  if (!isNeonAuthConfigured()) {
    throw new Error(
      "Neon Auth is not configured. Set NEON_AUTH_BASE_URL and a 32+ char NEON_AUTH_COOKIE_SECRET in .env.local."
    );
  }
  if (!cachedAuth) {
    cachedAuth = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!.trim(),
      cookies: {
        secret: process.env.NEON_AUTH_COOKIE_SECRET!.trim(),
      },
    });
  }
  return cachedAuth;
}

export type SessionResolution =
  | { status: "unconfigured" }
  | { status: "unauthenticated" }
  | { status: "not_invited"; email: string; name: string }
  | { status: "authenticated"; user: DeskUser };

export async function resolveCurrentDeskUser(): Promise<SessionResolution> {
  if (!isDatabaseConfigured() || !isNeonAuthConfigured()) {
    return { status: "unconfigured" };
  }

  const auth = getNeonAuth();
  const sessionResult = await auth.getSession();
  const sessionUser = sessionResult?.data?.user;

  if (!sessionUser?.email) {
    return { status: "unauthenticated" };
  }

  const email = normalizeEmail(sessionUser.email);
  const displayName =
    (typeof sessionUser.name === "string" && sessionUser.name.trim()) ||
    email.split("@")[0];

  const existing = await findDeskUserByEmail(email);
  if (existing) {
    return { status: "authenticated", user: existing };
  }

  // Bootstrap the very first user on an empty database as Admin.
  const allUsers = await listDeskUsers();
  if (allUsers.length === 0) {
    const firstAdmin = await createDeskUser({
      id: sessionUser.id || crypto.randomUUID(),
      email,
      name: displayName,
      role: "admin",
      permissions: { ...ADMIN_PERMISSIONS },
    });
    return { status: "authenticated", user: firstAdmin };
  }

  return { status: "not_invited", email, name: displayName };
}

export async function requireAuthenticatedUser(): Promise<
  { ok: true; user: DeskUser } | { ok: false; response: NextResponse }
> {
  const resolved = await resolveCurrentDeskUser();
  if (resolved.status === "unconfigured") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error:
            "Database and Neon Auth are not configured yet. Add DATABASE_URL, NEON_AUTH_BASE_URL, and NEON_AUTH_COOKIE_SECRET to .env.local.",
        },
        { status: 503 }
      ),
    };
  }
  if (resolved.status === "unauthenticated") {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Please sign in to continue." },
        { status: 401 }
      ),
    };
  }
  if (resolved.status === "not_invited") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error:
            "Your account is not registered as Staff or Admin yet. Ask an Admin to add your email in the Admin Portal.",
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user: resolved.user };
}

export async function requireModuleAccess(
  module: DeskModule
): Promise<{ ok: true; user: DeskUser } | { ok: false; response: NextResponse }> {
  const authCheck = await requireAuthenticatedUser();
  if (!authCheck.ok) return authCheck;

  if (!canAccessModule(authCheck.user, module)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: `Access denied: your account does not have permission for the ${module} module.`,
        },
        { status: 403 }
      ),
    };
  }
  return authCheck;
}

export async function requireAdminAccess(): Promise<
  { ok: true; user: DeskUser } | { ok: false; response: NextResponse }
> {
  const authCheck = await requireAuthenticatedUser();
  if (!authCheck.ok) return authCheck;

  if (!canManageStaff(authCheck.user)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: "Access denied: only Admins can manage Staff accounts, permissions, or Admin roles.",
        },
        { status: 403 }
      ),
    };
  }
  return authCheck;
}
