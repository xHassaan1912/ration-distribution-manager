import dns from "node:dns";
import { neon } from "@neondatabase/serverless";
import {
  ADMIN_PERMISSIONS,
  normalizeEmail,
  type DeskUser,
  type StaffPermissions,
  type UserRole,
} from "../../lib/access-control";
import {
  ITEMS,
  createRationDesk,
  type DistributionRecord,
  type Family,
  type Item,
  type RationDesk,
} from "../../lib/ration-desk";

// Prefer IPv4 first on networks where IPv6 routes stall or time out.
dns.setDefaultResultOrder("ipv4first");

function isTransientNetworkError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const text = String(err) + " " + String((err as { sourceError?: unknown }).sourceError ?? "");
  return /fetch failed|UND_ERR_CONNECT_TIMEOUT|ETIMEDOUT|ECONNRESET/i.test(text);
}

async function withDbRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (!isTransientNetworkError(err)) throw err;
    await new Promise((resolve) => setTimeout(resolve, 600));
    return await fn();
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured in .env.local.");
  }
  return neon(url);
}

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS desk_users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
          can_families BOOLEAN NOT NULL DEFAULT FALSE,
          can_stock BOOLEAN NOT NULL DEFAULT FALSE,
          can_distribution BOOLEAN NOT NULL DEFAULT FALSE,
          can_report BOOLEAN NOT NULL DEFAULT FALSE,
          can_view_full_cnic BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS families (
          cnic TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          phone TEXT NOT NULL,
          area TEXT NOT NULL,
          members INTEGER NOT NULL,
          income INTEGER NOT NULL,
          status TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS stock (
          item TEXT PRIMARY KEY,
          quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0)
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS distributions (
          slip TEXT PRIMARY KEY,
          cnic TEXT NOT NULL REFERENCES families(cnic),
          date TEXT NOT NULL,
          month TEXT NOT NULL,
          package JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      for (const item of ITEMS) {
        await sql`
          INSERT INTO stock (item, quantity)
          VALUES (${item}, 0)
          ON CONFLICT (item) DO NOTHING
        `;
      }
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
}

type DbUserRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  can_families: boolean;
  can_stock: boolean;
  can_distribution: boolean;
  can_report: boolean;
  can_view_full_cnic: boolean;
};

function mapUserRow(row: DbUserRow): DeskUser {
  const role: UserRole = row.role === "admin" ? "admin" : "staff";
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role,
    permissions:
      role === "admin"
        ? { ...ADMIN_PERMISSIONS }
        : {
            families: Boolean(row.can_families),
            stock: Boolean(row.can_stock),
            distribution: Boolean(row.can_distribution),
            report: Boolean(row.can_report),
            viewFullCnic: Boolean(row.can_view_full_cnic),
          },
  };
}

export async function listDeskUsers(): Promise<DeskUser[]> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT id, email, name, role, can_families, can_stock, can_distribution, can_report, can_view_full_cnic
      FROM desk_users
      ORDER BY created_at ASC, email ASC
    `) as DbUserRow[];
    return rows.map(mapUserRow);
  });
}

export async function findDeskUserByEmail(email: string): Promise<DeskUser | null> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    const normalized = normalizeEmail(email);
    const rows = (await sql`
      SELECT id, email, name, role, can_families, can_stock, can_distribution, can_report, can_view_full_cnic
      FROM desk_users
      WHERE LOWER(email) = ${normalized}
      LIMIT 1
    `) as DbUserRow[];
    return rows.length > 0 ? mapUserRow(rows[0]) : null;
  });
}

export async function createDeskUser(user: DeskUser): Promise<DeskUser> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    const normalized = normalizeEmail(user.email);
    const perms = user.role === "admin" ? ADMIN_PERMISSIONS : user.permissions;
    const rows = (await sql`
      INSERT INTO desk_users (
        id, email, name, role, can_families, can_stock, can_distribution, can_report, can_view_full_cnic
      )
      VALUES (
        ${user.id},
        ${normalized},
        ${user.name.trim()},
        ${user.role},
        ${perms.families},
        ${perms.stock},
        ${perms.distribution},
        ${perms.report},
        ${perms.viewFullCnic}
      )
      RETURNING id, email, name, role, can_families, can_stock, can_distribution, can_report, can_view_full_cnic
    `) as DbUserRow[];
    return mapUserRow(rows[0]);
  });
}

export async function updateDeskUserAccess(
  id: string,
  role: UserRole,
  permissions: StaffPermissions
): Promise<DeskUser | null> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    const perms = role === "admin" ? ADMIN_PERMISSIONS : permissions;
    const rows = (await sql`
      UPDATE desk_users
      SET
        role = ${role},
        can_families = ${perms.families},
        can_stock = ${perms.stock},
        can_distribution = ${perms.distribution},
        can_report = ${perms.report},
        can_view_full_cnic = ${perms.viewFullCnic}
      WHERE id = ${id}
      RETURNING id, email, name, role, can_families, can_stock, can_distribution, can_report, can_view_full_cnic
    `) as DbUserRow[];
    return rows.length > 0 ? mapUserRow(rows[0]) : null;
  });
}

export async function loadDeskFromDb(): Promise<{
  desk: RationDesk;
  families: Family[];
  distributions: DistributionRecord[];
}> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();

    const familyRows = (await sql`
      SELECT cnic, name, phone, area, members, income, status
      FROM families
      ORDER BY created_at ASC, cnic ASC
    `) as Family[];

    const stockRows = (await sql`
      SELECT item, quantity FROM stock
    `) as { item: string; quantity: number }[];

    const distRows = (await sql`
      SELECT slip, cnic, date, month, package
      FROM distributions
      ORDER BY created_at ASC, slip ASC
    `) as {
      slip: string;
      cnic: string;
      date: string;
      month: string;
      package: Record<Item, number> | string;
    }[];

    const stockMap: Partial<Record<Item, number>> = {};
    for (const row of stockRows) {
      if (ITEMS.includes(row.item as Item)) {
        stockMap[row.item as Item] = Number(row.quantity);
      }
    }

    const distributions: DistributionRecord[] = distRows.map((row) => ({
      slip: row.slip,
      cnic: row.cnic,
      date: row.date,
      month: row.month,
      package:
        typeof row.package === "string"
          ? (JSON.parse(row.package) as Record<Item, number>)
          : row.package,
    }));

    const desk = createRationDesk({
      families: familyRows,
      stock: stockMap,
      distributions,
    });

    return { desk, families: familyRows, distributions };
  });
}

export async function insertFamilyToDb(family: Family): Promise<void> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    await sql`
      INSERT INTO families (cnic, name, phone, area, members, income, status)
      VALUES (
        ${family.cnic},
        ${family.name},
        ${family.phone},
        ${family.area},
        ${family.members},
        ${family.income},
        ${family.status}
      )
    `;
  });
}

export async function updateFamilyStatusInDb(
  cnic: string,
  nextStatus: Family["status"]
): Promise<Family | null> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    const rows = (await sql`
      UPDATE families
      SET status = ${nextStatus}
      WHERE cnic = ${cnic} AND status = 'review'
      RETURNING cnic, name, phone, area, members, income, status
    `) as Family[];
    return rows.length > 0 ? rows[0] : null;
  });
}

export async function saveStockToDb(stock: Record<Item, number>): Promise<void> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    for (const item of ITEMS) {
      await sql`
        INSERT INTO stock (item, quantity)
        VALUES (${item}, ${stock[item]})
        ON CONFLICT (item) DO UPDATE SET quantity = EXCLUDED.quantity
      `;
    }
  });
}

export async function saveDistributionAndStockToDb(
  record: DistributionRecord,
  stock: Record<Item, number>
): Promise<void> {
  return withDbRetry(async () => {
    await ensureSchema();
    const sql = getSql();
    await sql`
      INSERT INTO distributions (slip, cnic, date, month, package)
      VALUES (
        ${record.slip},
        ${record.cnic},
        ${record.date},
        ${record.month},
        ${JSON.stringify(record.package)}::jsonb
      )
    `;
    await saveStockToDb(stock);
  });
}
