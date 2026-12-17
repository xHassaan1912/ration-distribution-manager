import { describe, expect, it } from "vitest";
import { createRationDesk, type RationDesk } from "../lib/ration-desk";

function seedPlentyOfStock(desk: RationDesk) {
  desk.addStock("flour", 200);
  desk.addStock("rice", 100);
  desk.addStock("sugar", 50);
  desk.addStock("oil", 50);
  desk.addStock("daal", 50);
}

function registerEligibleFamily(
  desk: RationDesk,
  cnic = "42101-1234567-1",
  members = 4
) {
  const res = desk.registerFamily({
    name: "Tariq Mahmood",
    cnic,
    phone: "03001234567",
    area: "Orangi",
    members,
    income: 5000 * members,
  });
  expect(res).toEqual({ ok: true, status: "eligible" });
}

describe("Feature 03: Distribution day", () => {
  describe("R16: Eligibility check", () => {
    it("R16-a: distributes ration to an eligible family and returns slip and package", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligibleFamily(desk, "42101-1234567-1", 4);

      const res = desk.distribute("42101-1234567-1", "2026-12-14");
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.slip).toBe("SLIP-001");
        expect(res.package).toEqual({
          flour: 10,
          rice: 5,
          sugar: 2,
          oil: 2,
          daal: 2,
        });
      }
    });

    it("R16-b: refuses a review family and leaves stock unchanged", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      const reg = desk.registerFamily({
        name: "Sadia Bibi",
        cnic: "42101-2222222-2",
        phone: "03002222222",
        area: "Lyari",
        members: 3,
        income: 30000, // Rs 10,000/person -> review
      });
      expect(reg).toEqual({ ok: true, status: "review" });

      const before = desk.getStock();
      const res = desk.distribute("42101-2222222-2", "2026-12-14");
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
      expect(desk.getStock()).toEqual(before);
    });

    it("R16-c: refuses a not_eligible family and leaves stock unchanged", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      const reg = desk.registerFamily({
        name: "Kamran Ali",
        cnic: "42101-3333333-3",
        phone: "03003333333",
        area: "Malir",
        members: 2,
        income: 30000, // Rs 15,000/person -> not_eligible
      });
      expect(reg).toEqual({ ok: true, status: "not_eligible" });

      const before = desk.getStock();
      const res = desk.distribute("42101-3333333-3", "2026-12-14");
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
      expect(desk.getStock()).toEqual(before);
    });
  });

  describe("R17: Registered CNIC check", () => {
    it("R17-a: refuses an unregistered CNIC and leaves stock unchanged", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      const before = desk.getStock();

      const res = desk.distribute("42101-9999999-9", "2026-12-14");
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
      expect(desk.getStock()).toEqual(before);
    });
  });

  describe("R18: Once per calendar month and date validation", () => {
    it("R18-a: refuses a second distribution for the same family in the same calendar month", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligibleFamily(desk, "42101-1234567-1", 4);

      const first = desk.distribute("42101-1234567-1", "2026-12-05");
      expect(first.ok).toBe(true);
      const stockAfterFirst = desk.getStock();

      const second = desk.distribute("42101-1234567-1", "2026-12-20");
      expect(second.ok).toBe(false);
      if (!second.ok) expect(second.error.length).toBeGreaterThan(0);
      expect(desk.getStock()).toEqual(stockAfterFirst);
    });

    it("R18-b: allows the same family to collect again in the next calendar month", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligibleFamily(desk, "42101-1234567-1", 4);

      const dec = desk.distribute("42101-1234567-1", "2026-12-28");
      expect(dec.ok).toBe(true);

      const jan = desk.distribute("42101-1234567-1", "2027-01-01");
      expect(jan.ok).toBe(true);
      if (jan.ok) expect(jan.slip).toBe("SLIP-002");
    });

    it("R18-c: refuses empty, malformed, or impossible calendar dates", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligibleFamily(desk, "42101-1234567-1", 4);
      const before = desk.getStock();

      for (const badDate of ["", "2026-13-01", "14-12-2026", "2026-02-30", "2026-12"]) {
        const res = desk.distribute("42101-1234567-1", badDate);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
      }

      expect(desk.getStock()).toEqual(before);
    });
  });

  describe("R19: Package sizing and atomic stock check", () => {
    it("R19-a: assigns Small package to a family of 4 members", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligibleFamily(desk, "42101-1000001-1", 4);

      const res = desk.distribute("42101-1000001-1", "2026-12-14");
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.package).toEqual({
          flour: 10,
          rice: 5,
          sugar: 2,
          oil: 2,
          daal: 2,
        });
      }
    });

    it("R19-b: assigns Large package to a family of 5 members", () => {
      const desk = createRationDesk();
      seedPlentyOfStock(desk);
      registerEligibleFamily(desk, "42101-1000002-1", 5);

      const res = desk.distribute("42101-1000002-1", "2026-12-14");
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.package).toEqual({
          flour: 20,
          rice: 10,
          sugar: 4,
          oil: 4,
          daal: 4,
        });
      }
    });

    it("R19-c: refuses atomically when any single item is short and allows retry after restocking", () => {
      const desk = createRationDesk();
      desk.addStock("flour", 20);
      desk.addStock("rice", 10);
      desk.addStock("sugar", 4);
      desk.addStock("oil", 4);
      desk.addStock("daal", 3); // 1 kg short for Large package (needs 4)
      registerEligibleFamily(desk, "42101-1000003-1", 5);

      const before = desk.getStock();
      const failed = desk.distribute("42101-1000003-1", "2026-12-14");
      expect(failed.ok).toBe(false);
      if (!failed.ok) expect(failed.error.length).toBeGreaterThan(0);
      expect(desk.getStock()).toEqual(before);

      // Restock missing 1 kg of daal -> same family should now succeed in the same month
      desk.addStock("daal", 1);
      const retry = desk.distribute("42101-1000003-1", "2026-12-14");
      expect(retry.ok).toBe(true);
      expect(desk.getStock()).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
    });
  });

  describe("R20: Stock deduction", () => {
    it("R20-a: deducts exact package quantities from stock on successful distribution", () => {
      const desk = createRationDesk();
      desk.addStock("flour", 50);
      desk.addStock("rice", 25);
      desk.addStock("sugar", 10);
      desk.addStock("oil", 10);
      desk.addStock("daal", 10);
      registerEligibleFamily(desk, "42101-1000004-1", 3);

      const res = desk.distribute("42101-1000004-1", "2026-12-14");
      expect(res.ok).toBe(true);
      expect(desk.getStock()).toEqual({
        flour: 40,
        rice: 20,
        sugar: 8,
        oil: 8,
        daal: 8,
      });
    });
  });

  describe("R21: Sequential slip numbers, isolation, and persistence", () => {
    it("R21-a: generates sequential slip numbers and persists across getData() / createRationDesk()", () => {
      const deskA = createRationDesk();
      const deskB = createRationDesk();
      seedPlentyOfStock(deskA);
      seedPlentyOfStock(deskB);

      registerEligibleFamily(deskA, "42101-1000011-1", 4);
      registerEligibleFamily(deskA, "42101-1000012-1", 6);
      registerEligibleFamily(deskA, "42101-1000013-1", 2);
      registerEligibleFamily(deskB, "42101-1000011-1", 4);

      const first = deskA.distribute("42101-1000011-1", "2026-12-10");
      const second = deskA.distribute("42101-1000012-1", "2026-12-11");
      expect(first.ok && first.slip).toBe("SLIP-001");
      expect(second.ok && second.slip).toBe("SLIP-002");

      // Isolation: deskB starts its own sequence at SLIP-001
      const otherDeskFirst = deskB.distribute("42101-1000011-1", "2026-12-10");
      expect(otherDeskFirst.ok && otherDeskFirst.slip).toBe("SLIP-001");

      // Persistence: restored desk remembers prior distributions and continues at SLIP-003
      const restored = createRationDesk(deskA.getData());
      const dupAfterReload = restored.distribute("42101-1000011-1", "2026-12-15");
      expect(dupAfterReload.ok).toBe(false);

      const third = restored.distribute("42101-1000013-1", "2026-12-15");
      expect(third.ok && third.slip).toBe("SLIP-003");
    });
  });
});
