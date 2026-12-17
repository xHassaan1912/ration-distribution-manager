# Tasks: Distribution day

- Plan: specs/03-distribution/plan.md

> Each task takes 30 minutes or less. Write tests before code. Tick [x] only when the check passes.

- [x] 1 (R16, R17, R18): Write tests for eligibility checks, unregistered CNIC refusal, once-per-calendar-month rule, and date validation | Files: tests/03-distribution.test.ts | Done when: new tests run and fail
- [x] 2 (R19, R20, R21): Write tests for Small/Large package selection, atomic insufficient-stock refusal, stock deduction, sequential slip numbers, isolation, and `getData()` persistence | Files: tests/03-distribution.test.ts | Done when: new tests run and fail
- [x] 3 (R16–R21): Build `distribute(cnic, date)` and `distributions` persistence in `createRationDesk()` / `getData()` | Files: lib/ration-desk.ts | Done when: all tests in `tests/03-distribution.test.ts` pass
- [x] 4 (R16–R21): Build Distribution UI tab (Distribute Ration form, slip confirmation, recent distributions table with masked CNICs, live stock/low-stock sync, and `localStorage` persistence) | Files: app/page.tsx, app/globals.css | Done when: distributing ration, refusals, stock updates, masked CNICs, and refresh persistence all work in the browser (`npm run dev`)
- [x] Last: run `npm test` and `npm run build`, set `specs/03-distribution/spec.md` status to Done | Done when: both are green
