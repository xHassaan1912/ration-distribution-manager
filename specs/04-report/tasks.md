# Tasks: Monthly report

- Plan: specs/04-report/plan.md

> Each task takes 30 minutes or less. Write tests before code. Tick [x] only when the check passes.

- [x] 1 (R22–R26): Write tests for `getMonthlyReport()` (familiesServed, byArea, stockUsed, notServed order & filtering, empty month, persistence) and `formatMonthlyReportCsv()` (masked CNICs) | Files: tests/04-report.test.ts | Done when: new tests run and fail
- [x] 2 (R22–R26): Build `getMonthlyReport(month)` and `formatMonthlyReportCsv()` | Files: lib/ration-desk.ts | Done when: all tests in `tests/04-report.test.ts` pass
- [x] 3 (R22–R26): Build Report UI tab (month picker, summary KPIs, By-Area & Stock-Used tables, Eligible Not Served table with masked CNICs, and Download CSV button) | Files: app/page.tsx, app/globals.css | Done when: viewing monthly reports, switching months, masked CNICs, and downloading CSV work in the browser (`npm run dev`)
- [x] Last: run `npm test` and `npm run build`, set `specs/04-report/spec.md` status to Done | Done when: both are green
