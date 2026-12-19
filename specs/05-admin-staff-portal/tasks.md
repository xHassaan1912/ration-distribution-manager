# Tasks: Admin & Staff Portals (Neon DB + Neon Auth)

- Plan: specs/05-admin-staff-portal/plan.md

> Each task takes 30 minutes or less. Write tests before code. Tick [x] only when the check passes.

- [x] 1 (R27–R32): Write unit tests for Admin/Staff roles, granular permissions, multiple Admins, last-Admin protection, and server-side CNIC redaction | Files: tests/05-admin-staff-portal.test.ts | Done when: new tests run and fail
- [x] 2 (R27–R32): Build pure RBAC & CNIC sanitization rules | Files: lib/access-control.ts | Done when: task 1 tests pass
- [x] 3 (R32, R33): Build Neon Postgres DB layer (`app/_server/db.ts`), lazy Neon Auth server helper (`app/_server/auth.ts`), client helper (`app/_client/auth-client.ts`), and all server-enforced API routes (`app/api/*`) | Files: app/_server/db.ts, app/_server/auth.ts, app/_client/auth-client.ts, app/api/** | Done when: `npm test` and `npm run build` pass cleanly without `.env.local`
- [x] 4 (R27–R33): Build Admin Portal & Staff Portal UI (Login/Sign Up, Staff & Access management tab, permission-gated tabs, CNIC Show/Hide reveal toggle, and `.env.local` setup notice) | Files: app/page.tsx, app/globals.css | Done when: `npm test` and `npm run build` pass and portals render cleanly
- [x] Last: run `npm test` and `npm run build`, set `specs/05-admin-staff-portal/spec.md` status to Done | Done when: both are green
