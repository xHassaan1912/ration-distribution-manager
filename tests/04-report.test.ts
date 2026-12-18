import { describe, expect, it } from "vitest";
import {
  createRationDesk,
  formatMonthlyReportCsv,
  type Area,
  type Family,
  type RationDesk,
} from "../lib/ration-desk";

function seedPlentyOfStock(desk: RationDesk) {
  desk.addStock("flour", 500);
  desk.addStock("rice", 250);
  desk.addStock("sugar", 100);
  desk.addStock("oil", 100);
  desk.addStock("daal", 100);
}

function registerEligible(
  desk: RationDesk,
  name: string,
  cnic: string,
  area: Area,
  members: number
) {
  const res = desk.registerFamily({
    name,
    cnic,
    phone: "03001234567",
    area,
    members,
    income: 5000 * members,
  });
  expect(res).toEqual({ ok: true, status: "eligible" });
}

describe("Feature 04: Monthly report", () => {
  describe("R22: Families served in a month", () => {
    it("R22-a: counts only families served in the requested month", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligible(desk, "Tariq Mahmood", "42101-1111111-1", "Orangi", 4);
      registerEligible(desk, "Sadia Bibi", "42101-2222222-2", "Lyari", 5);

      expect(desk.distribute("42101-1111111-1", "2026-12-05").ok).toBe(true);
      expect(desk.distribute("42101-2222222-2", "2026-12-18").ok).toBe(true);
      expect(desk.distribute("42101-1111111-1", "2027-01-03").ok).toBe(true);

      expect(desk.getMonthlyReport("2026-12").familiesServed).toBe(2);
      expect(desk.getMonthlyReport("2027-01").familiesServed).toBe(1);
    });

    it("R22-b: returns 0 familiesServed for a month with no distributions", () => {
      const desk = createRationDesk();
      expect(desk.getMonthlyReport("2026-11").familiesServed).toBe(0);
    });
  });

  describe("R23: Breakdown by area", () => {
    it("R23-a: includes every allowed area with accurate counts including 0", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligible(desk, "Family 1", "42101-1111111-1", "Orangi", 3);
      registerEligible(desk, "Family 2", "42101-2222222-2", "Orangi", 6);
      registerEligible(desk, "Family 3", "42101-3333333-3", "Lyari", 2);

      desk.distribute("42101-1111111-1", "2026-12-10");
      desk.distribute("42101-2222222-2", "2026-12-12");
      desk.distribute("42101-3333333-3", "2026-12-14");

      expect(desk.getMonthlyReport("2026-12").byArea).toEqual({
        "Naya Nazimabad": 0,
        Orangi: 2,
        Korangi: 0,
        Lyari: 1,
        Malir: 0,
      });
    });
  });

  describe("R24: Stock used in a month", () => {
    it("R24-a: sums stock used across Small and Large packages in that month", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligible(desk, "Small Family", "42101-1111111-1", "Orangi", 4);
      registerEligible(desk, "Large Family", "42101-2222222-2", "Malir", 5);

      desk.distribute("42101-1111111-1", "2026-12-10"); // Small: 10, 5, 2, 2, 2
      desk.distribute("42101-2222222-2", "2026-12-11"); // Large: 20, 10, 4, 4, 4
      desk.distribute("42101-1111111-1", "2027-01-02"); // Different month, must not count

      expect(desk.getMonthlyReport("2026-12").stockUsed).toEqual({
        flour: 30,
        rice: 15,
        sugar: 6,
        oil: 6,
        daal: 6,
      });
    });

    it("R24-b: returns 0 for all 5 items in an empty month", () => {
      const desk = createRationDesk();
      expect(desk.getMonthlyReport("2026-11").stockUsed).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
    });
  });

  describe("R25: Eligible families not served", () => {
    it("R25-a: lists unserved eligible families in registration order and excludes review and not_eligible", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);

      registerEligible(desk, "Family A", "42101-1111111-1", "Orangi", 3);
      registerEligible(desk, "Family B", "42101-2222222-2", "Lyari", 4);
      desk.registerFamily({
        name: "Review Family",
        cnic: "42101-3333333-3",
        phone: "03003333333",
        area: "Korangi",
        members: 3,
        income: 30000, // review
      });
      desk.registerFamily({
        name: "Not Eligible Family",
        cnic: "42101-4444444-4",
        phone: "03004444444",
        area: "Malir",
        members: 2,
        income: 30000, // not_eligible
      });
      registerEligible(desk, "Family C", "42101-5555555-5", "Naya Nazimabad", 6);

      // Serve only Family B in 2026-12, and Family A in 2027-01
      desk.distribute("42101-2222222-2", "2026-12-14");
      desk.distribute("42101-1111111-1", "2027-01-05");

      expect(desk.getMonthlyReport("2026-12").notServed).toEqual([
        "42101-1111111-1",
        "42101-5555555-5",
      ]);

      // Persistence check: restored desk produces identical report
      const restored = createRationDesk(desk.getData());
      expect(restored.getMonthlyReport("2026-12")).toEqual(
        desk.getMonthlyReport("2026-12")
      );
    });

    it("R25-b: returns empty notServed list when all eligible families were served", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligible(desk, "Family A", "42101-1111111-1", "Orangi", 2);
      desk.distribute("42101-1111111-1", "2026-12-14");

      expect(desk.getMonthlyReport("2026-12").notServed).toEqual([]);
    });
  });

  describe("R26: CSV export with masked CNICs", () => {
    it("R26-a: formats CSV with all sections and masks all CNICs", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligible(desk, "Tariq Mahmood", "42101-1111111-1", "Orangi", 4);
      registerEligible(desk, "Sadia Bibi", "42101-2222222-2", "Lyari", 5);

      desk.distribute("42101-1111111-1", "2026-12-14");

      const report = desk.getMonthlyReport("2026-12");
      const families = (desk.getData() as { families: Family[] }).families;
      const csv = formatMonthlyReportCsv("2026-12", report, families);

      expect(csv).toContain("2026-12");
      expect(csv).toContain("Families Served,1");
      expect(csv).toContain("Orangi,1");
      expect(csv).toContain("Malir,0");
      expect(csv).toContain("flour,10");
      expect(csv).toContain("Sadia Bibi");
      expect(csv).toContain("42101-*******-2");
      // Raw unmasked CNIC must NEVER appear in the CSV
      expect(csv).not.toContain("42101-2222222-2");
      expect(csv).not.toContain("42101-1111111-1");
    });
  });
});
