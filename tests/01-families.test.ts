import { describe, expect, it } from "vitest";
import { maskCnic } from "../lib/ration-desk";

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
});
