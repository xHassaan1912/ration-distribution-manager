# Plan: Admin & Staff Portals (Neon DB + Neon Auth)

- Spec: specs/05-admin-staff-portal/spec.md

> A plan says HOW. Do not add new rules here. If a rule is missing, add it to the spec first.

## 1. Approach
Keep all pure RBAC/permission rules in `lib/access-control.ts` (zero React, zero DB, zero `localStorage`) so every rule is unit-tested in Vitest alongside the unchanged `lib/ration-desk.ts`. Implement Neon Postgres persistence (`@neondatabase/serverless`) and Neon Auth (`@neondatabase/auth`) inside `app/_server/` and Next.js App Router API Route Handlers (`app/api/*`), initializing Neon Auth lazily so `npm run build` and CI tests never fail when `.env.local` is absent. Update `app/page.tsx` to provide Sign In / Sign Up, an **Admin Portal** (with Staff & Access management + CNIC Show/Hide toggle), and a **Staff Portal** (showing only granted modules, with server-enforced API security).

## 2. Files
| File | New or changed | What it does |
|---|---|---|
| lib/access-control.ts | new | Pure TypeScript RBAC rules: `UserRole`, `StaffPermissions`, `DeskUser`, `canAccessModule`, `canManageStaff`, `canViewFullCnic`, `sanitizeFamilyForUser`, `validateNewStaffInput`, `canDemoteAdmin` |
| tests/05-admin-staff-portal.test.ts | new | Unit tests covering R27-a through R32-a and edge cases |
| app/_server/db.ts | new | Neon Postgres client, idempotent schema setup (`desk_users`, `families`, `stock`, `distributions`), and data load/save helpers |
| app/_server/auth.ts | new | Lazy Neon Auth server helper, session resolution, first-user Admin bootstrap, pre-added Staff linking, and server-side permission guards |
| app/_client/auth-client.ts | new | Client-side Neon Auth (`createAuthClient`) |
| app/api/auth/[...path]/route.ts | new | Lazy Neon Auth Better Auth catch-all route handler (`GET`, `POST`) |
| app/api/me/route.ts | new | Returns current authenticated `DeskUser` profile, role, permissions, and configuration status |
| app/api/desk/route.ts | new | `GET` returns server-authorized desk data (families with server-side CNIC redaction, stock, low stock, distributions, monthly report) |
| app/api/families/route.ts | new | `POST` enforces `families` permission on server, runs `registerFamily()`, saves to Postgres |
| app/api/stock/route.ts | new | `POST` enforces `stock` permission on server, runs `addStock()`, saves to Postgres |
| app/api/distribute/route.ts | new | `POST` enforces `distribution` permission on server, runs `distribute()`, saves to Postgres |
| app/api/admin/users/route.ts | new | Admin-only `GET` (list users) and `POST` (add Staff member with chosen permissions) |
| app/api/admin/users/[id]/route.ts | new | Admin-only `PATCH` (update Staff permissions, promote to Admin, or demote non-last Admin) |
| app/page.tsx | changed | Adds Neon Auth Login/Sign Up portal, Admin Portal (Staff & Access tab + CNIC Show/Hide toggle), Staff Portal (permission-scoped tabs), and DB API sync |
| app/globals.css | changed | Adds styling for login screen, role badges, Admin Staff management panel, permission toggle chips, and CNIC reveal button |

## 3. Data
Postgres tables created automatically on first request in `app/_server/db.ts`:
- `desk_users`: `id TEXT PRIMARY KEY`, `email TEXT UNIQUE NOT NULL`, `name TEXT NOT NULL`, `role TEXT NOT NULL` (`'admin' | 'staff'`), `can_families BOOLEAN`, `can_stock BOOLEAN`, `can_distribution BOOLEAN`, `can_report BOOLEAN`, `can_view_full_cnic BOOLEAN`, `created_at TIMESTAMPTZ`
- `families`: `cnic TEXT PRIMARY KEY`, `name TEXT`, `phone TEXT`, `area TEXT`, `members INTEGER`, `income INTEGER`, `status TEXT`, `created_at TIMESTAMPTZ`
- `stock`: `item TEXT PRIMARY KEY`, `quantity INTEGER NOT NULL CHECK (quantity >= 0)`
- `distributions`: `slip TEXT PRIMARY KEY`, `cnic TEXT NOT NULL REFERENCES families(cnic)`, `date TEXT NOT NULL`, `month TEXT NOT NULL`, `package JSONB NOT NULL`, `created_at TIMESTAMPTZ`

## 4. Functions
| Function | Input | Output | Rules |
|---|---|---|---|
| canAccessModule(user, module) | `DeskUser \| null`, module name | `boolean` | R27, R29, R32 |
| canManageStaff(user) | `DeskUser \| null` | `boolean` | R28, R32 |
| canViewFullCnic(user) | `DeskUser \| null` | `boolean` | R29, R31 |
| sanitizeFamilyForUser(family, user) | `Family`, `DeskUser \| null` | Safe DTO (raw CNIC omitted unless `canViewFullCnic`) | R31 |
| validateNewStaffInput(input, existingUsers) | email, name, permissions, existing users | `Result<{ email, name, permissions }>` | R28, R29 |
| canDemoteAdmin(targetId, users) | target user id, `DeskUser[]` | `Result` | R30 |

## 5. Screens
- **Login / Sign Up screen** (when not signed in and Neon Auth is configured): Email + Password sign-in / sign-up powered by Neon Auth, with clear badge explaining that the first account becomes Admin and Admin-added Staff sign in with their assigned email.
- **Setup Notice banner** (if `.env.local` is not configured yet): Shows exact `.env.local` keys needed (`DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`).
- **Admin Portal**:
  - Top bar shows signed-in user name, `Admin Portal` badge, and **Sign Out** button.
  - Shows all 4 desk tabs plus **Staff & Access** tab.
  - **Staff & Access** tab lets Admin add a Staff member (Name, Email, checkboxes for `Families`, `Stock`, `Distribution`, `Report`, `View Full CNIC`), toggle any Staff member's permissions live, and click **Make Admin** (or **Make Staff** when >1 Admin exists).
  - Families & Report tables keep CNICs masked by default (`42101-*******-1`) with a per-row **Show / Hide** toggle button.
- **Staff Portal**:
  - Top bar shows signed-in user name, `Staff Portal` badge, and **Sign Out** button.
  - Displays only the tabs permitted by Admin (or a clear message if no permissions are enabled yet).
  - Never receives or shows full CNICs unless Admin granted `View Full CNIC`, in which case the masked-by-default Show/Hide toggle appears.

## 6. Test plan
| Test name | Checks criterion | Test file |
|---|---|---|
| R27-a Admin has full access while Staff only has granted permissions | R27-a | tests/05-admin-staff-portal.test.ts |
| R28-a Staff is refused from managing staff or promoting admins | R28-a | tests/05-admin-staff-portal.test.ts |
| R28-b Admin validates and normalizes new Staff input | R28-b | tests/05-admin-staff-portal.test.ts |
| R29-a Staff module checks allow granted and refuse ungranted modules | R29-a | tests/05-admin-staff-portal.test.ts |
| R30-a Promoting a Staff member keeps existing Admins (multiple Admins) | R30-a | tests/05-admin-staff-portal.test.ts |
| R30-b Demoting the last remaining Admin is refused | R30-b | tests/05-admin-staff-portal.test.ts |
| R31-a Staff without viewFullCnic never receives unmasked CNIC | R31-a | tests/05-admin-staff-portal.test.ts |
| R31-b Admin and permitted Staff get masked default plus fullCnic reveal | R31-b | tests/05-admin-staff-portal.test.ts |
| R32-a Unauthenticated user is refused from all actions | R32-a | tests/05-admin-staff-portal.test.ts |

## 7. Risks
- Neon Auth crashing `next build` when `NEON_AUTH_COOKIE_SECRET` is missing during CI or before `.env.local` is filled. Mitigate by creating the Neon Auth instance lazily inside a runtime function instead of top-level module scope.
- Leaking raw CNICs in API responses to Staff who don't have `viewFullCnic`. Mitigate by running every family and distribution record through `sanitizeFamilyForUser()` on the server before returning JSON.
- Breaking Feature 1–4 Vitest tests or `lib/ration-desk.ts` contract. Mitigate by keeping `lib/ration-desk.ts` completely untouched and placing new RBAC rules in `lib/access-control.ts`.
