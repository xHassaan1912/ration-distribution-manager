import { NextResponse } from "next/server";
import { maskCnic } from "../../../lib/ration-desk";
import { requireModuleAccess } from "../../_server/auth";
import { loadDeskFromDb, saveDistributionAndStockToDb } from "../../_server/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authCheck = await requireModuleAccess("distribution");
  if (!authCheck.ok) return authCheck.response;

  try {
    const body = (await request.json()) as { cnic?: string; date?: string };
    const cnic = typeof body.cnic === "string" ? body.cnic : "";
    const date = typeof body.date === "string" ? body.date : "";

    const { desk } = await loadDeskFromDb();
    const result = desk.distribute(cnic, date);
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }

    await saveDistributionAndStockToDb(
      {
        slip: result.slip,
        cnic,
        date,
        month: date.slice(0, 7),
        package: result.package,
      },
      desk.getStock()
    );

    return NextResponse.json({
      ok: true,
      slip: result.slip,
      package: result.package,
      maskedCnic: maskCnic(cnic),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to distribute ration.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
