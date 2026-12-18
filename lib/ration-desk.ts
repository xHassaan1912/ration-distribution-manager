/**
 * Ration Desk: the business rules.
 *
 * This file is the "contract". The lead's hidden tests call these exact names,
 * so keep every name, input and output below. You build the insides.
 *
 * Rules for this file:
 * - Only rules and data here. No React, no page code, no localStorage, no database.
 * - Every function returns a result. It never shows anything on the screen.
 */

export const AREAS = ["Naya Nazimabad", "Orangi", "Korangi", "Lyari", "Malir"] as const;
export const ITEMS = ["flour", "rice", "sugar", "oil", "daal"] as const;

export type Area = (typeof AREAS)[number];
export type Item = (typeof ITEMS)[number];
export type Status = "eligible" | "review" | "not_eligible";

/** What the volunteer types when registering a family. */
export type FamilyInput = {
  name: string;
  cnic: string; // like "42101-1234567-1"
  phone: string; // like "03001234567"
  area: string;
  members: number;
  income: number; // monthly income of the whole family, in rupees
};

export type Family = FamilyInput & { status: Status };

/** Every action returns { ok: true, ... } or { ok: false, error: "clear message" }. */
export type Fail = { ok: false; error: string };
export type Result<T = object> = ({ ok: true } & T) | Fail;

export type MonthlyReport = {
  familiesServed: number;
  byArea: Record<Area, number>; // every area, 0 if nobody was served there
  stockUsed: Record<Item, number>; // every item, 0 if none was used
  notServed: string[]; // CNICs of eligible families not served in this month, in the order they were registered
};

/** All saved data. The page saves this (for example in localStorage) and gives it back next time. */
export type DeskData = unknown;

export type RationDesk = {
  registerFamily(input: FamilyInput): Result<{ status: Status }>;
  getFamily(cnic: string): Family | undefined;
  addStock(item: string, quantity: number): Result;
  getStock(): Record<Item, number>;
  getLowStockItems(): Item[];
  distribute(cnic: string, date: string): Result<{ slip: string; package: Record<Item, number> }>; // date like "2026-12-14"
  getMonthlyReport(month: string): MonthlyReport; // month like "2026-12"
  getData(): DeskData;
};

/** Hides the middle of a CNIC: "42101-1234567-1" becomes "42101-*******-1". */
export function maskCnic(cnic: string): string {
  return cnic.replace(/^(\d{5})-?(\d{7})-?(\d)$/, "$1-*******-$3");
}

const CNIC_REGEX = /^\d{5}-\d{7}-\d$/;
const PHONE_REGEX = /^03\d{9}$/;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const SMALL_PACKAGE: Record<Item, number> = {
  flour: 10,
  rice: 5,
  sugar: 2,
  oil: 2,
  daal: 2,
};

const LARGE_PACKAGE: Record<Item, number> = {
  flour: 20,
  rice: 10,
  sugar: 4,
  oil: 4,
  daal: 4,
};

export const PACKAGES = {
  small: SMALL_PACKAGE,
  large: LARGE_PACKAGE,
} as const;

export type DistributionRecord = {
  slip: string;
  cnic: string;
  date: string;
  month: string;
  package: Record<Item, number>;
};

type SavedDeskState = {
  families?: Family[];
  stock?: Partial<Record<Item, unknown>>;
  distributions?: DistributionRecord[];
};

function validateFamilyInput(input: FamilyInput): string | null {
  if (typeof input.name !== "string" || input.name.trim().length === 0) {
    return "Head of family name is required.";
  }
  if (typeof input.cnic !== "string" || !CNIC_REGEX.test(input.cnic)) {
    return "CNIC must match 42101-1234567-1 format.";
  }
  if (typeof input.phone !== "string" || !PHONE_REGEX.test(input.phone)) {
    return "Phone must be 11 digits starting with 03.";
  }
  if (!AREAS.includes(input.area as Area)) {
    return "Area must be one of the 5 allowed areas.";
  }
  if (!Number.isInteger(input.members) || input.members < 1 || input.members > 20) {
    return "Family members must be a whole number from 1 to 20.";
  }
  if (!Number.isInteger(input.income) || input.income < 1000) {
    return "Monthly income must be a whole number of at least Rs 1,000.";
  }
  return null;
}

function computeEligibilityStatus(income: number, members: number): Status {
  if (income <= 8000 * members) return "eligible";
  if (income <= 12000 * members) return "review";
  return "not_eligible";
}

function loadSavedFamilies(saved?: DeskData): Family[] {
  if (!saved || typeof saved !== "object") return [];
  const state = saved as SavedDeskState;
  if (!Array.isArray(state.families)) return [];
  return state.families.map((family) => ({ ...family }));
}

function createEmptyStock(): Record<Item, number> {
  return {
    flour: 0,
    rice: 0,
    sugar: 0,
    oil: 0,
    daal: 0,
  };
}

function createEmptyAreaCounts(): Record<Area, number> {
  return {
    "Naya Nazimabad": 0,
    Orangi: 0,
    Korangi: 0,
    Lyari: 0,
    Malir: 0,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Formats a monthly report as CSV with masked CNICs for privacy. */
export function formatMonthlyReportCsv(
  month: string,
  report: MonthlyReport,
  families: Family[]
): string {
  const lines: string[] = [
    `Month,${escapeCsvCell(month)}`,
    `Families Served,${report.familiesServed}`,
    "",
    "Area,Families Served",
    ...AREAS.map((area) => `${escapeCsvCell(area)},${report.byArea[area]}`),
    "",
    "Item,Quantity Used",
    ...ITEMS.map((item) => `${escapeCsvCell(item)},${report.stockUsed[item]}`),
    "",
    "Eligible Families Not Served",
    "Name,CNIC,Area,Members",
  ];

  for (const cnic of report.notServed) {
    const family = families.find((f) => f.cnic === cnic);
    lines.push(
      [
        escapeCsvCell(family?.name ?? ""),
        escapeCsvCell(maskCnic(cnic)),
        escapeCsvCell(family?.area ?? ""),
        escapeCsvCell(family?.members ?? ""),
      ].join(",")
    );
  }

  return lines.join("\n");
}

function loadSavedStock(saved?: DeskData): Record<Item, number> {
  const stock = createEmptyStock();
  if (!saved || typeof saved !== "object") return stock;
  const state = saved as SavedDeskState;
  if (!state.stock || typeof state.stock !== "object") return stock;

  for (const item of ITEMS) {
    const value = state.stock[item];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
      stock[item] = value;
    }
  }
  return stock;
}

function loadSavedDistributions(saved?: DeskData): DistributionRecord[] {
  if (!saved || typeof saved !== "object") return [];
  const state = saved as SavedDeskState;
  if (!Array.isArray(state.distributions)) return [];
  return state.distributions.map((record) => ({
    ...record,
    package: { ...record.package },
  }));
}

function isValidDate(date: string): boolean {
  if (typeof date !== "string") return false;
  const match = DATE_REGEX.exec(date);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function getPackageForMembers(members: number): Record<Item, number> {
  return { ...(members <= 4 ? SMALL_PACKAGE : LARGE_PACKAGE) };
}

function formatSlipNumber(sequence: number): string {
  return `SLIP-${String(sequence).padStart(3, "0")}`;
}

/**
 * Makes a desk. With saved data (from getData), it continues from that data.
 * Each desk keeps its own data: two desks never share families, stock or slips.
 */
export function createRationDesk(saved?: DeskData): RationDesk {
  const families: Family[] = loadSavedFamilies(saved);
  const stock: Record<Item, number> = loadSavedStock(saved);
  const distributions: DistributionRecord[] = loadSavedDistributions(saved);

  return {
    registerFamily(input: FamilyInput): Result<{ status: Status }> {
      const error = validateFamilyInput(input);
      if (error) return { ok: false, error };

      if (families.some((f) => f.cnic === input.cnic)) {
        return { ok: false, error: "A family with this CNIC is already registered." };
      }

      const status = computeEligibilityStatus(input.income, input.members);
      families.push({
        ...input,
        name: input.name.trim(),
        status,
      });

      return { ok: true, status };
    },

    getFamily(cnic: string): Family | undefined {
      const found = families.find((f) => f.cnic === cnic);
      return found ? { ...found } : undefined;
    },

    addStock(item: string, quantity: number): Result {
      if (!ITEMS.includes(item as Item)) {
        return { ok: false, error: "Item must be one of: flour, rice, sugar, oil, daal." };
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return { ok: false, error: "Quantity must be a whole number above 0." };
      }
      stock[item as Item] += quantity;
      return { ok: true };
    },

    getStock(): Record<Item, number> {
      return { ...stock };
    },

    getLowStockItems(): Item[] {
      return ITEMS.filter((item) => stock[item] <= LARGE_PACKAGE[item]);
    },

    distribute(
      cnic: string,
      date: string
    ): Result<{ slip: string; package: Record<Item, number> }> {
      if (!isValidDate(date)) {
        return { ok: false, error: "Date must be a valid YYYY-MM-DD calendar date." };
      }

      const family = families.find((f) => f.cnic === cnic);
      if (!family) {
        return { ok: false, error: "This CNIC is not registered." };
      }

      if (family.status === "review") {
        return {
          ok: false,
          error: "Family is pending supervisor review and cannot receive ration yet.",
        };
      }

      if (family.status === "not_eligible") {
        return { ok: false, error: "Family is not eligible for monthly ration." };
      }

      const month = date.slice(0, 7);
      if (distributions.some((d) => d.cnic === cnic && d.month === month)) {
        return { ok: false, error: "This family has already received ration this month." };
      }

      const rationPackage = getPackageForMembers(family.members);
      const shortItem = ITEMS.find((item) => stock[item] < rationPackage[item]);
      if (shortItem) {
        return {
          ok: false,
          error: `Not enough ${shortItem} in stock for this package.`,
        };
      }

      for (const item of ITEMS) {
        stock[item] -= rationPackage[item];
      }

      const slip = formatSlipNumber(distributions.length + 1);
      distributions.push({
        slip,
        cnic,
        date,
        month,
        package: { ...rationPackage },
      });

      return { ok: true, slip, package: { ...rationPackage } };
    },

    getMonthlyReport(month: string): MonthlyReport {
      const monthDistributions = distributions.filter((record) => record.month === month);
      const byArea = createEmptyAreaCounts();
      const stockUsed = createEmptyStock();
      const servedCnics = new Set<string>();

      for (const record of monthDistributions) {
        servedCnics.add(record.cnic);
        const family = families.find((f) => f.cnic === record.cnic);
        if (family && AREAS.includes(family.area as Area)) {
          byArea[family.area as Area] += 1;
        }
        for (const item of ITEMS) {
          stockUsed[item] += record.package[item];
        }
      }

      const notServed = families
        .filter((f) => f.status === "eligible" && !servedCnics.has(f.cnic))
        .map((f) => f.cnic);

      return {
        familiesServed: monthDistributions.length,
        byArea,
        stockUsed,
        notServed,
      };
    },

    getData(): DeskData {
      return {
        families: families.map((family) => ({ ...family })),
        stock: { ...stock },
        distributions: distributions.map((record) => ({
          ...record,
          package: { ...record.package },
        })),
      };
    },
  };
}
