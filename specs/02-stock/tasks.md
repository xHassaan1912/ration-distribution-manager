# Tasks: Stock

- Plan: specs/02-stock/plan.md

> Each task takes 30 minutes or less. Write tests before code. Tick [x] only when the check passes.

- [x] 1 (R11, R12, R15): Write tests for initial stock, `addStock()` validation, accumulation, isolation, and `getData()` persistence | Files: tests/02-stock.test.ts | Done when: new tests run and fail
- [x] 2 (R11, R12, R15): Build `getStock()`, `addStock()`, and stock persistence in `createRationDesk()` / `getData()` | Files: lib/ration-desk.ts | Done when: task 1 tests pass
- [ ] 3 (R13, R14): Write tests for `getLowStockItems()` at 0, exact 1 Large package threshold, and above threshold | Files: tests/02-stock.test.ts | Done when: new tests run and fail
- [ ] 4 (R13, R14): Build package constants and `getLowStockItems()` | Files: lib/ration-desk.ts | Done when: task 3 tests pass
- [ ] 5 (R11–R15): Build Stock UI tab (live 5-item inventory cards, low-stock warning banner/badges, Add Stock form, and Small/Large package guide) with `localStorage` persistence | Files: app/page.tsx, app/globals.css | Done when: adding stock, validation errors, low-stock warnings, and refresh persistence all work in the browser (`npm run dev`)
- [ ] Last: run `npm test` and `npm run build`, set `specs/02-stock/spec.md` status to Done | Done when: both are green
