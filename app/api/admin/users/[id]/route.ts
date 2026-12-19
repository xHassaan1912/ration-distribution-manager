import { NextResponse } from "next/server";
import {
  ADMIN_PERMISSIONS,
  canDemoteAdmin,
  promoteToAdmin,
  type StaffPermissions,
  type UserRole,
} from "../../../../../lib/access-control";
import { requireAdminAccess } from "../../../../_server/auth";
import { listDeskUsers, updateDeskUserAccess } from "../../../../_server/db";

export const dynamic = "force-dynamic";

type RouteCtx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: RouteCtx) {
  const adminCheck = await requireAdminAccess();
  if (!adminCheck.ok) return adminCheck.response;

  try {
    const { id } = await ctx.params;
    const body = (await request.json()) as {
      role?: UserRole;
      permissions?: Partial<StaffPermissions>;
    };

    const allUsers = await listDeskUsers();
    const target = allUsers.find((u) => u.id === id);
    if (!target) {
      return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
    }

    const nextRole: UserRole =
      body.role === "admin" || body.role === "staff" ? body.role : target.role;

    if (nextRole === "admin" && target.role !== "admin") {
      const promoted = promoteToAdmin(id, allUsers);
      if (!promoted.ok) {
        return NextResponse.json(promoted, { status: 400 });
      }
      const updated = await updateDeskUserAccess(id, "admin", { ...ADMIN_PERMISSIONS });
      return NextResponse.json({ ok: true, user: updated });
    }

    if (nextRole === "staff" && target.role === "admin") {
      const demoteCheck = canDemoteAdmin(id, allUsers);
      if (!demoteCheck.ok) {
        return NextResponse.json(demoteCheck, { status: 400 });
      }
    }

    const nextPermissions: StaffPermissions =
      nextRole === "admin"
        ? { ...ADMIN_PERMISSIONS }
        : {
            families:
              body.permissions?.families !== undefined
                ? Boolean(body.permissions.families)
                : target.permissions.families,
            stock:
              body.permissions?.stock !== undefined
                ? Boolean(body.permissions.stock)
                : target.permissions.stock,
            distribution:
              body.permissions?.distribution !== undefined
                ? Boolean(body.permissions.distribution)
                : target.permissions.distribution,
            report:
              body.permissions?.report !== undefined
                ? Boolean(body.permissions.report)
                : target.permissions.report,
            viewFullCnic:
              body.permissions?.viewFullCnic !== undefined
                ? Boolean(body.permissions.viewFullCnic)
                : target.permissions.viewFullCnic,
          };

    const updated = await updateDeskUserAccess(id, nextRole, nextPermissions);
    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update user access.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
