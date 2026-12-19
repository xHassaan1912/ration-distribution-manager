import { NextResponse } from "next/server";
import {
  canReviewFamilies,
  validateReviewDecision,
} from "../../../../lib/access-control";
import { maskCnic } from "../../../../lib/ration-desk";
import { requireAuthenticatedUser } from "../../../_server/auth";
import { loadDeskFromDb, updateFamilyStatusInDb } from "../../../_server/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authCheck = await requireAuthenticatedUser();
  if (!authCheck.ok) return authCheck.response;

  if (!canReviewFamilies(authCheck.user)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Access denied: only Admins (Supervisors) can approve or reject families under review.",
      },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { cnic?: string; decision?: string };
    const cnic = typeof body.cnic === "string" ? body.cnic.trim() : "";
    const decision = typeof body.decision === "string" ? body.decision.trim() : "";

    if (!cnic) {
      return NextResponse.json(
        { ok: false, error: "Family CNIC is required." },
        { status: 400 }
      );
    }

    const { desk } = await loadDeskFromDb();
    const family = desk.getFamily(cnic);
    if (!family) {
      return NextResponse.json(
        { ok: false, error: "Family not found." },
        { status: 404 }
      );
    }

    const check = validateReviewDecision(family.status, decision);
    if (!check.ok) {
      return NextResponse.json(check, { status: 400 });
    }

    const updated = await updateFamilyStatusInDb(family.cnic, check.nextStatus);
    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "Family status already changed. Refresh and try again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: updated.status,
      name: updated.name,
      maskedCnic: maskCnic(updated.cnic),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to submit review decision.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
