# Spec: Admin & Staff Portals (Neon DB + Neon Auth)

- Feature: 05 Admin & Staff Portals (Optional Levels 2 & 3)
- Status: Done

> A spec says WHAT and WHY. Do not write code, file names or libraries here.

## 1. Goal
Currently any visitor can access every feature on the desk and data only lives in one browser. To run a real welfare desk safely across multiple volunteers and supervisors, we need a shared database and two role-based portals (**Admin Portal** and **Staff Portal**) backed by server-side login so Admins control staff accounts, granular permissions, Admin promotions, and who is allowed to reveal full CNICs.

## 2. User stories
- As an Admin, I want to add Staff members by email and choose exactly which modules each Staff member can access (Families, Stock, Distribution, Report, and Reveal Full CNIC), so that volunteers only see and do what they are authorized for.
- As an Admin, I want to promote a Staff member to Admin (supporting multiple Admins), so that leadership can be shared or handed over smoothly.
- As an Admin (or a Staff member explicitly granted CNIC reveal permission), I want CNICs to stay masked by default on screen with a Show/Hide toggle to reveal a CNIC when verifying an identity, so that privacy is protected on screen while authorized users can verify full numbers.
- As a Staff member, I want to sign in to my Staff Portal and see only the modules my Admin granted me, with the server blocking any unauthorized actions.
- As a welfare desk team, I want families, stock, distributions, and user permissions stored in a shared database so all volunteers work from the same live data.

## 3. Rules
- R27 (Roles & Portals): Every signed-in user belongs to either the **Admin** role or the **Staff** role. The very first user who signs up on a fresh database automatically becomes an **Admin**.
- R28 (Admin-only Staff Management): Only an **Admin** can add new Staff members, change a Staff member's permissions, or promote a Staff member to **Admin**. Any Staff attempt to perform these actions is refused on the server (403 Forbidden).
- R29 (Granular Staff Permissions): Each Staff member has 5 independent permissions controlled solely by Admins:
  - `families`: view and register families
  - `stock`: view and add stock
  - `distribution`: view distribution history and hand out ration
  - `report`: view monthly reports and download CSV
  - `viewFullCnic`: allowed to toggle and view unmasked CNICs
  Admins automatically have all permissions.
- R30 (Multiple Admins / Role Promotion): An Admin can promote any Staff member to **Admin** while keeping the existing Admin as an **Admin** (multiple Admins allowed). An Admin can also demote another Admin back to Staff, but the last remaining Admin can never be demoted or removed so the desk is never locked out.
- R31 (CNIC Privacy & Reveal Override): CNICs are always **masked by default** on screen (`42101-*******-1`) for every user. For Staff without `viewFullCnic` permission, the server **never sends the unmasked CNIC** in API responses. For Admins and Staff with `viewFullCnic` permission, the UI shows a masked CNIC by default with a Show/Hide toggle to reveal the full CNIC when needed.
- R32 (Server-Side Enforcement): Every action (registering families, adding stock, distributing ration, viewing reports, managing staff) is checked on the server against the signed-in user's session and database permissions—never trusted from the browser alone.
- R33 (Shared Database Persistence): Families, stock, distributions, and staff/admin access records are stored in a relational Postgres database (`DATABASE_URL` kept only in `.env.local` and Vercel environment variables, never committed to Git).
- R34 (Admin-Only Supervisor Review): Only an **Admin** can review families with status **review** and either **approve** them (changing status to **eligible**) or **reject** them (changing status to **not eligible**). Staff users are blocked on the server (403 Forbidden), and families that are not currently in **review** status cannot be reviewed.

## 4. Acceptance criteria
- R27-a: Given an Admin user and a Staff user, when permissions are evaluated, then the Admin has full access to all 5 capabilities and admin management, while the Staff user only has the permissions explicitly granted.
- R28-a: Given a Staff user tries to add a staff member, update permissions, or promote a user to Admin, then the access check refuses the action with a clear error.
- R28-b: Given an Admin adds a new Staff member with email `"ali@desk.org"`, name `"Ali Raza"`, and `{ families: true, stock: false, distribution: false, report: false, viewFullCnic: false }`, then the Staff member is accepted with normalized lowercase email and exact permissions.
- R29-a: Given a Staff member has `{ families: false, stock: true, distribution: false, report: false, viewFullCnic: false }`, when checked for `stock`, it is allowed; when checked for `families`, `distribution`, or `report`, it is refused.
- R30-a: Given Admin A promotes Staff B to Admin, then both Admin A and Admin B have role `admin` (multiple Admins allowed).
- R30-b: Given only 1 Admin exists, when an attempt is made to demote that last Admin to Staff, then it is refused with a clear error.
- R31-a: Given a family with CNIC `"42101-1234567-1"`, when sanitized for a Staff user **without** `viewFullCnic`, then `cnic` is `"42101-*******-1"` and `canRevealCnic` is `false` (no raw CNIC sent).
- R31-b: Given a family with CNIC `"42101-1234567-1"`, when sanitized for an Admin or a Staff user **with** `viewFullCnic`, then `maskedCnic` is `"42101-*******-1"`, `fullCnic` is `"42101-1234567-1"`, and `canRevealCnic` is `true`.
- R32-a: Given an unauthenticated request (no user session), when any protected action is checked, then it is refused.
- R34-a: Given an Admin reviews a family in `review` status, when they choose `"approve"`, then the decision resolves to `"eligible"`, and when they choose `"reject"`, then it resolves to `"not_eligible"`.
- R34-b: Given a Staff user (even with all 5 staff permissions enabled) tries to approve or reject a `review` family, then it is refused.
- R34-c: Given an Admin tries to review a family that is already `"eligible"` or `"not_eligible"`, or passes an invalid decision, then it is refused with a clear error.

## 5. Edge cases
- Duplicate staff email (including different casing like `"Ali@Desk.org"` vs `"ali@desk.org"`): normalized to lowercase and rejected if already exists.
- Invalid email format or empty name when adding staff: rejected with a clear message.
- Missing `.env.local` (during `npm run build`, CI tests, or before the user adds Neon keys): build and unit tests still succeed cleanly, and the UI displays a clear setup guide explaining how to configure `.env.local` instead of crashing.
- Pre-added Staff email signs up later through Neon Auth: automatically matched to their Admin-configured Staff role and permissions.
- All existing Feature 1–4 business rules (`lib/ration-desk.ts`) and 55 unit tests remain completely intact and passing.

## 6. Not included
- Email invitations / SMTP delivery (Admin adds the Staff email, and Staff signs up/signs in using that email in Neon Auth)
- Deleting registered families or deleting past distribution slips
- Audit log export

## 7. Questions and client answers
| Question | Client's answer |
|---|---|
| Should this use localStorage or full server-side auth + database? | Full server-side login with Neon Auth (Better Auth) and Neon Postgres database (Optional Levels 2 & 3). |
| How should Admin/Staff CNIC visibility work with Rule R9? | Keep CNIC masked by default; Admin and Staff granted `viewFullCnic` permission get a Show/Hide toggle to reveal full CNIC. |
| When Admin promotes a Staff member to Admin, what happens to the old Admin? | Multiple Admins are allowed — promoting a Staff member keeps the old Admin as Admin too. |
| Should this live on its own branch? | Yes, `feature-5-admin-staff-portal` so Feature 2/3/4 PRs remain clean. |

## 8. Change log
- v1 (2026-12-18): first version
- v1.1 (2026-12-19): added R34 Admin-only Supervisor Review queue to approve or reject `review` families
