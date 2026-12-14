# Tasks: Families

- Plan: specs/01-families/plan.md

> Each task takes 30 minutes or less. Write tests before code. Tick [x] only when the check passes.

- [x] 1 (R9): Write tests for `maskCnic()` | Files: tests/01-families.test.ts | Done when: tests run and fail
- [ ] 2 (R9): Build `maskCnic()` | Files: lib/ration-desk.ts | Done when: task 1 tests pass
- [ ] 3 (R1–R7, R10): Write tests for family validation, duplicate CNIC, isolation, and save-nothing on error | Files: tests/01-families.test.ts | Done when: new tests run and fail
- [ ] 4 (R1–R7, R10): Build `createRationDesk()`, `registerFamily()` validation, `getFamily()`, and `getData()` | Files: lib/ration-desk.ts | Done when: task 3 tests pass
- [ ] 5 (R6, R8): Write tests for eligibility boundaries (Rs 1,000 min, Rs 8,000, Rs 8,000.33, Rs 12,000, Rs 12,000.33) | Files: tests/01-families.test.ts | Done when: new tests run and fail
- [ ] 6 (R8): Build exact eligibility status calculation | Files: lib/ration-desk.ts | Done when: task 5 tests pass
- [ ] 7 (R1–R10): Build Families registration form (with auto-dash formatting for CNIC and phone inputs), status/error messages, masked CNIC list, and `localStorage` persistence | Files: app/page.tsx | Done when: auto-dash typing, registering, validation errors, masked CNICs, and refresh persistence all work in the browser (`npm run dev`)
- [ ] Last: run `npm test` and `npm run build`, set `specs/01-families/spec.md` status to Done | Done when: both are green
