import { NextResponse } from "next/server";
import { requireModuleAccess } from "../../_server/auth";
import { loadDeskFromDb, saveStockToDb } from "../../_server/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authCheck = await requireModuleAccess("stock");
  if (!authCheck.ok) return authCheck.response;

  try {
    const body = (await request.json()) as { item?: string; quantity?: number };
    const { desk } = await loadDeskFromDb();

    const result = desk.addStock(String(body.item ?? ""), Number(body.quantity));
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }

    const updatedStock = desk.getStock();
    await saveStockToDb(updatedStock);

    return NextResponse.json({
      ok: true,
      stock: updatedStock,
      lowStockItems: desk.getLowStockItems(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to add stock.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
