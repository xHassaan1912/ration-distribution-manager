import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  DEFAULT_STAFF_PERMISSIONS,
  validateNewStaffInput,
  type StaffPermissions,
} from "../../../../lib/access-control";
import { requireAdminAccess } from "../../../_server/auth";
import { createDeskUser, listDeskUsers } from "../../../_server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const adminCheck = await requireAdminAccess();
  if (!adminCheck.ok) return adminCheck.response;

  try {
    const users = await listDeskUsers();
    return NextResponse.json({ ok: true, users });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load users.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const adminCheck = await requireAdminAccess();
  if (!adminCheck.ok) return adminCheck.response;

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      permissions?: Partial<StaffPermissions>;
    };

    const existingUsers = await listDeskUsers();
    const validated = validateNewStaffInput(
      {
        name: String(body.name ?? ""),
        email: String(body.email ?? ""),
        permissions: {
          ...DEFAULT_STAFF_PERMISSIONS,
          ...(body.permissions ?? {}),
        },
      },
      existingUsers
    );

    if (!validated.ok) {
      return NextResponse.json(validated, { status: 400 });
    }

    const created = await createDeskUser({
      id: crypto.randomUUID(),
      email: validated.email,
      name: validated.name,
      role: "staff",
      permissions: validated.permissions,
    });

    return NextResponse.json({ ok: true, user: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create staff member.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
