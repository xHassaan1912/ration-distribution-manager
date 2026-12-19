import { NextResponse } from "next/server";
import {
  canAccessModule,
  canViewFullCnic,
  sanitizeFamilyForUser,
} from "../../../lib/access-control";
import {
  formatMonthlyReportCsv,
  maskCnic,
  type Item,
} from "../../../lib/ration-desk";
import { requireAuthenticatedUser } from "../../_server/auth";
import { loadDeskFromDb } from "../../_server/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authCheck = await requireAuthenticatedUser();
  if (!authCheck.ok) return authCheck.response;
  const { user } = authCheck;

  try {
    const url = new URL(request.url);
    const month = url.searchParams.get("month") || new Date().toISOString().slice(0, 7);

    const { desk, families, distributions } = await loadDeskFromDb();
    const allowCnicReveal = canViewFullCnic(user);

    const safeFamilies = canAccessModule(user, "families")
      ? families.map((f) => sanitizeFamilyForUser(f, user))
      : [];

    const stock =
      canAccessModule(user, "stock") || canAccessModule(user, "distribution")
        ? desk.getStock()
        : null;

    const lowStockItems: Item[] =
      canAccessModule(user, "stock") || canAccessModule(user, "distribution")
        ? desk.getLowStockItems()
        : [];

    const safeDistributions = canAccessModule(user, "distribution")
      ? distributions.map((record) => {
          const fam = families.find((f) => f.cnic === record.cnic);
          return {
            slip: record.slip,
            date: record.date,
            month: record.month,
            package: record.package,
            familyName: fam ? fam.name : "Registered Family",
            area: fam ? fam.area : "—",
            maskedCnic: maskCnic(record.cnic),
            canRevealCnic: allowCnicReveal,
            ...(allowCnicReveal ? { fullCnic: record.cnic } : {}),
          };
        })
      : [];

    let reportPayload = null;
    if (canAccessModule(user, "report")) {
      const rawReport = desk.getMonthlyReport(month);
      const notServedSafe = rawReport.notServed
        .map((cnic) => families.find((f) => f.cnic === cnic))
        .filter((f): f is NonNullable<typeof f> => Boolean(f))
        .map((f) => sanitizeFamilyForUser(f, user));

      reportPayload = {
        month,
        familiesServed: rawReport.familiesServed,
        byArea: rawReport.byArea,
        stockUsed: rawReport.stockUsed,
        notServed: notServedSafe,
        csv: formatMonthlyReportCsv(month, rawReport, families),
      };
    }

    return NextResponse.json({
      ok: true,
      families: safeFamilies,
      stock,
      lowStockItems,
      distributions: safeDistributions,
      report: reportPayload,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load desk data.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
