import { describe, expect, it } from "vitest";
import {
  AREAS,
  createRationDesk,
  maskCnic,
  type FamilyInput,
} from "../lib/ration-desk";

function validFamily(overrides: Partial<FamilyInput> = {}): FamilyInput {
  return {
    name: "Tariq Mahmood",
    cnic: "42101-1234567-1",
    phone: "03001234567",
    area: "Orangi",
    members: 4,
    income: 28000,
    ...overrides,
  };
}

describe("Feature 01: Families", () => {
  describe("R9: Mask CNIC", () => {
    it("R9-a: hides the middle 7 digits of a standard CNIC", () => {
      expect(maskCnic("42101-1234567-1")).toBe("42101-*******-1");
    });

    it("R9-a edge: masks different valid CNICs correctly", () => {
      expect(maskCnic("42201-7654321-3")).toBe("42201-*******-3");
      expect(maskCnic("42501-0000000-9")).toBe("42501-*******-9");
    });
  });

  describe("R1: Head of family name", () => {
    it("R1-a: accepts a valid head of family name", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(validFamily({ name: "Tariq Mahmood" }));
      expect(res.ok).toBe(true);
      expect(desk.getFamily("42101-1234567-1")?.name).toBe("Tariq Mahmood");
    });

    it("R1-b: refuses empty or whitespace-only head name", () => {
      const desk = createRationDesk();
      const empty = desk.registerFamily(validFamily({ name: "" }));
      const spaces = desk.registerFamily(validFamily({ name: "   " }));

      expect(empty.ok).toBe(false);
      if (!empty.ok) expect(empty.error.length).toBeGreaterThan(0);
      expect(spaces.ok).toBe(false);
      expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
    });
  });

  describe("R2: CNIC format", () => {
    it("R2-a: accepts valid CNIC format 5-7-1", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(validFamily({ cnic: "42101-1234567-1" }));
      expect(res.ok).toBe(true);
    });

    it("R2-b: refuses invalid CNIC formats", () => {
      const desk = createRationDesk();
      const badCnics = [
        "4210112345671",
        "4210-1234567-1",
        "42101-123456-1",
        "42101-1234567-12",
        "4210a-1234567-1",
      ];

      for (const cnic of badCnics) {
        const res = desk.registerFamily(validFamily({ cnic }));
        expect(res.ok).toBe(false);
        expect(desk.getFamily(cnic)).toBeUndefined();
      }
    });
  });

  describe("R3: Phone number", () => {
    it("R3-a: accepts an 11-digit phone starting with 03", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(validFamily({ phone: "03001234567" }));
      expect(res.ok).toBe(true);
    });

    it("R3-b: refuses invalid phone numbers", () => {
      const desk = createRationDesk();
      const badPhones = [
        "02112345678",
        "0300123456",
        "030012345678",
        "0300-1234567",
        "0300123456a",
      ];

      for (const phone of badPhones) {
        const res = desk.registerFamily(validFamily({ phone }));
        expect(res.ok).toBe(false);
      }
    });
  });

  describe("R4: Area", () => {
    it("R4-a: accepts every allowed Karachi area", () => {
      const desk = createRationDesk();
      AREAS.forEach((area, i) => {
        const res = desk.registerFamily(
          validFamily({ area, cnic: `42101-123456${i}-1` })
        );
        expect(res.ok).toBe(true);
      });
    });

    it("R4-b: refuses an area outside the 5 allowed areas", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(validFamily({ area: "Clifton" }));
      expect(res.ok).toBe(false);
      expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
    });
  });

  describe("R5: Family members", () => {
    it("R5-a: accepts 1 member and 20 members", () => {
      const desk = createRationDesk();
      expect(
        desk.registerFamily(
          validFamily({ cnic: "42101-1111111-1", members: 1, income: 5000 })
        ).ok
      ).toBe(true);
      expect(
        desk.registerFamily(
          validFamily({ cnic: "42101-2222222-2", members: 20, income: 50000 })
        ).ok
      ).toBe(true);
    });

    it("R5-b: refuses 0, negative, 21, and decimal members", () => {
      const desk = createRationDesk();
      for (const members of [0, -1, 21, 3.5]) {
        const res = desk.registerFamily(validFamily({ members }));
        expect(res.ok).toBe(false);
      }
    });
  });

  describe("R6: Monthly income", () => {
    it("R6-a: accepts whole monthly income of Rs 1,000", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(validFamily({ members: 1, income: 1000 }));
      expect(res.ok).toBe(true);
    });

    it("R6-b: refuses income of Rs 0, 999, negative, or decimal", () => {
      const desk = createRationDesk();
      for (const income of [0, 999, -500, 5000.5]) {
        const res = desk.registerFamily(validFamily({ income }));
        expect(res.ok).toBe(false);
      }
    });
  });

  describe("R7: Duplicate CNIC", () => {
    it("R7-a: refuses registering the same CNIC twice without altering saved family", () => {
      const desk = createRationDesk();
      const first = desk.registerFamily(
        validFamily({ name: "Tariq Mahmood", cnic: "42101-1234567-1" })
      );
      expect(first.ok).toBe(true);

      const second = desk.registerFamily(
        validFamily({ name: "Sadia Bibi", cnic: "42101-1234567-1" })
      );
      expect(second.ok).toBe(false);
      if (!second.ok) expect(second.error.length).toBeGreaterThan(0);
      expect(desk.getFamily("42101-1234567-1")?.name).toBe("Tariq Mahmood");
    });
  });

  describe("R10: Save nothing on error, isolation, and persistence", () => {
    it("R10-a: saves nothing when registration fails", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(
        validFamily({ cnic: "42101-1234567-1", phone: "bad-phone" })
      );
      expect(res.ok).toBe(false);
      expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
    });

    it("keeps two desk instances completely isolated and restores via getData()", () => {
      const deskA = createRationDesk();
      const deskB = createRationDesk();

      deskA.registerFamily(validFamily({ cnic: "42101-1234567-1" }));
      expect(deskB.getFamily("42101-1234567-1")).toBeUndefined();

      const restored = createRationDesk(deskA.getData());
      expect(restored.getFamily("42101-1234567-1")?.name).toBe("Tariq Mahmood");
    });
  });

  describe("R8: Eligibility status", () => {
    it("R8-a: marks exact Rs 8,000 per person and minimum Rs 1,000 as eligible", () => {
      const desk = createRationDesk();
      const res8000 = desk.registerFamily(
        validFamily({ cnic: "42101-1000001-1", members: 4, income: 32000 })
      );
      expect(res8000).toEqual({ ok: true, status: "eligible" });
      expect(desk.getFamily("42101-1000001-1")?.status).toBe("eligible");

      const res1000 = desk.registerFamily(
        validFamily({ cnic: "42101-1000002-1", members: 1, income: 1000 })
      );
      expect(res1000).toEqual({ ok: true, status: "eligible" });
    });

    it("R8-b: marks Rs 8,000.33 per person (24,001 / 3) as review without rounding", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(
        validFamily({ cnic: "42101-1000003-1", members: 3, income: 24001 })
      );
      expect(res).toEqual({ ok: true, status: "review" });
      expect(desk.getFamily("42101-1000003-1")?.status).toBe("review");
    });

    it("R8-c: marks exact Rs 12,000 per person (36,000 / 3) as review", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(
        validFamily({ cnic: "42101-1000004-1", members: 3, income: 36000 })
      );
      expect(res).toEqual({ ok: true, status: "review" });
      expect(desk.getFamily("42101-1000004-1")?.status).toBe("review");
    });

    it("R8-d: marks Rs 12,000.33 per person (36,001 / 3) as not_eligible", () => {
      const desk = createRationDesk();
      const res = desk.registerFamily(
        validFamily({ cnic: "42101-1000005-1", members: 3, income: 36001 })
      );
      expect(res).toEqual({ ok: true, status: "not_eligible" });
      expect(desk.getFamily("42101-1000005-1")?.status).toBe("not_eligible");
    });
  });
});
