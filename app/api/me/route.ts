import { NextResponse } from "next/server";
import { isNeonAuthConfigured, resolveCurrentDeskUser } from "../../_server/auth";
import { isDatabaseConfigured } from "../../_server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = {
    database: isDatabaseConfigured(),
    neonAuth: isNeonAuthConfigured(),
  };

  try {
    const resolved = await resolveCurrentDeskUser();
    if (resolved.status === "authenticated") {
      return NextResponse.json({
        ok: true,
        configured,
        status: "authenticated",
        user: resolved.user,
      });
    }
    if (resolved.status === "not_invited") {
      return NextResponse.json({
        ok: true,
        configured,
        status: "not_invited",
        email: resolved.email,
        name: resolved.name,
      });
    }
    return NextResponse.json({
      ok: true,
      configured,
      status: resolved.status,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to resolve session.";
    return NextResponse.json({ ok: false, configured, error: message }, { status: 500 });
  }
}
