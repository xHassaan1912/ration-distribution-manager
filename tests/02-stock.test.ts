import { describe, expect, it } from "vitest";
import { createRationDesk, ITEMS } from "../lib/ration-desk";

describe("Feature 02: Stock", () => {
  describe("R11: Initial stock", () => {
    it("R11-a: all 5 items start at 0 on a brand new desk", () => {
      const desk = createRationDesk();
      expect(desk.getStock()).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
    });

    it("R11-a edge: mutating the object returned by getStock() does not alter internal stock", () => {
      const desk = createRationDesk();
      const snapshot = desk.getStock();
      snapshot.flour = 999;

      expect(desk.getStock().flour).toBe(0);
    });
  });

  describe("R12: Adding stock", () => {
    it("R12-a: adding valid quantities accumulates stock accurately", () => {
      const desk = createRationDesk();
      const first = desk.addStock("flour", 50);
      const second = desk.addStock("flour", 25);

      expect(first).toEqual({ ok: true });
      expect(second).toEqual({ ok: true });
      expect(desk.getStock().flour).toBe(75);
    });

    it("R12-a edge: accepts valid additions for all 5 tracked items", () => {
      const desk = createRationDesk();
      for (const item of ITEMS) {
        const res = desk.addStock(item, 10);
        expect(res).toEqual({ ok: true });
      }
      expect(desk.getStock()).toEqual({
        flour: 10,
        rice: 10,
        sugar: 10,
        oil: 10,
        daal: 10,
      });
    });

    it("R12-b: refuses zero, negative, decimal, and non-finite quantities without changing stock", () => {
      const desk = createRationDesk();
      desk.addStock("flour", 20);

      for (const badQty of [0, -10, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
        const res = desk.addStock("flour", badQty);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
      }

      expect(desk.getStock().flour).toBe(20);
    });

    it("R12-c: refuses unknown, misspelled, or wrong-case item names without changing stock", () => {
      const desk = createRationDesk();
      desk.addStock("rice", 15);

      for (const badItem of ["salt", "Flour", "wheat", ""]) {
        const res = desk.addStock(badItem, 10);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
      }

      expect(desk.getStock()).toEqual({
        flour: 0,
        rice: 15,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
    });
  });

  describe("R15: Non-negative stock, isolation, and persistence", () => {
    it("R15-a: stock never goes below 0 and persists across getData() / createRationDesk()", () => {
      const deskA = createRationDesk();
      const deskB = createRationDesk();

      const negAttempt = deskA.addStock("oil", -5);
      expect(negAttempt.ok).toBe(false);
      expect(deskA.getStock().oil).toBe(0);

      deskA.addStock("flour", 40);
      deskA.addStock("daal", 8);

      // Isolation: deskB must remain unaffected
      expect(deskB.getStock()).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });

      // Persistence: restoring from getData() preserves stock
      const restored = createRationDesk(deskA.getData());
      expect(restored.getStock()).toEqual({
        flour: 40,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 8,
      });
    });

    it("R15-a edge: restoring partial or negative saved stock defaults missing/invalid items safely to 0", () => {
      const restored = createRationDesk({
        families: [],
        stock: { flour: 30, rice: -10, sugar: 2.5 },
      });

      expect(restored.getStock()).toEqual({
        flour: 30,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
    });
  });

  describe("R13 & R14: Low stock warnings (1 Large package threshold)", () => {
    it("R14-a: new desk (all items at 0) reports all 5 items as running low in ITEMS order", () => {
      const desk = createRationDesk();
      expect(desk.getLowStockItems()).toEqual(["flour", "rice", "sugar", "oil", "daal"]);
    });

    it("R13-a / R14-b: items exactly at 1 Large package threshold (20, 10, 4, 4, 4) are still running low", () => {
      const desk = createRationDesk();
      desk.addStock("flour", 20);
      desk.addStock("rice", 10);
      desk.addStock("sugar", 4);
      desk.addStock("oil", 4);
      desk.addStock("daal", 4);

      expect(desk.getLowStockItems()).toEqual(["flour", "rice", "sugar", "oil", "daal"]);
    });

    it("R14-c: items above 1 Large package threshold (21, 11, 5, 5, 5) are not running low", () => {
      const desk = createRationDesk();
      desk.addStock("flour", 21);
      desk.addStock("rice", 11);
      desk.addStock("sugar", 5);
      desk.addStock("oil", 5);
      desk.addStock("daal", 5);

      expect(desk.getLowStockItems()).toEqual([]);
    });

    it("R14-c edge: mixed stock returns only low items in ITEMS order", () => {
      const desk = createRationDesk();
      desk.addStock("flour", 50); // healthy
      desk.addStock("rice", 10);  // low (at threshold)
      desk.addStock("sugar", 5);  // healthy
      desk.addStock("oil", 3);    // low (below threshold)
      desk.addStock("daal", 20);  // healthy

      expect(desk.getLowStockItems()).toEqual(["rice", "oil"]);
    });
  });
});
