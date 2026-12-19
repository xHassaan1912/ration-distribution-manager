import { NextResponse } from "next/server";
import { maskCnic, type FamilyInput } from "../../../lib/ration-desk";
import { requireModuleAccess } from "../../_server/auth";
import { insertFamilyToDb, loadDeskFromDb } from "../../_server/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authCheck = await requireModuleAccess("families");
  if (!authCheck.ok) return authCheck.response;

  try {
    const body = (await request.json()) as Partial<FamilyInput>;
    const { desk } = await loadDeskFromDb();

    const input: FamilyInput = {
      name: typeof body.name === "string" ? body.name : "",
      cnic: typeof body.cnic === "string" ? body.cnic : "",
      phone: typeof body.phone === "string" ? body.phone : "",
      area: typeof body.area === "string" ? body.area : "",
      members: Number(body.members),
      income: Number(body.income),
    };

    const result = desk.registerFamily(input);
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }

    const savedFamily = desk.getFamily(input.cnic);
    if (!savedFamily) {
      return NextResponse.json(
        { ok: false, error: "Could not read registered family." },
        { status: 500 }
      );
    }

    await insertFamilyToDb(savedFamily);
    return NextResponse.json({
      ok: true,
      status: result.status,
      maskedCnic: maskCnic(savedFamily.cnic),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to register family.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
