# Plan: Stock

- Spec: specs/02-stock/spec.md

> A plan says HOW. Do not add new rules here. If a rule is missing, add it to the spec first.

## 1. Approach
Add pure stock tracking, validation, package definitions, low-stock threshold checks, and persistence inside `lib/ration-desk.ts` while keeping all existing Feature 1 functions and tests intact. Write Vitest unit tests in `tests/02-stock.test.ts` before implementing the functions. Then add a clean Saylani-themed Stock tab/section in `app/page.tsx` so volunteers can switch between Families and Stock, add incoming supplies, see live stock levels with low-stock warning badges, and view the Small/Large package reference table.

## 2. Files
| File | New or changed | What it does |
|---|---|---|
| lib/ration-desk.ts | changed | Implements `addStock`, `getStock`, `getLowStockItems`, package constants, and includes `stock` in `getData()` / `createRationDesk(saved)` |
| tests/02-stock.test.ts | new | Unit tests covering every acceptance criterion R11-a through R15-a |
| app/page.tsx | changed | Adds navigation tab for Stock, Add Stock form, live 5-item inventory cards with low-stock warnings, and Small/Large package guide |
| app/globals.css | changed | Adds styling for navigation tabs, stock cards, low-stock warning badges, and package reference table |

## 3. Data
Extended saved desk state returned by `getData()`:
```json
{
  "families": [],
  "stock": {
    "flour": 50,
    "rice": 25,
    "sugar": 10,
    "oil": 10,
    "daal": 10
  }
}
```

## 4. Functions
| Function | Input | Output | Rules |
|---|---|---|---|
| addStock(item, quantity) | item name, whole number > 0 | `{ ok: true }` or `{ ok: false, error }` | R11, R12, R15 |
| getStock() | none | `Record<Item, number>` (fresh copy) | R11, R15 |
| getLowStockItems() | none | `Item[]` in `ITEMS` order | R13, R14 |
| getData() / createRationDesk(saved) | optional `DeskData` | includes `families` and `stock` | R11, R15 |

## 5. Screens
The Stock view (accessible via top navigation tabs alongside Families) shows:
- A low-stock alert banner when one or more items are running low, listing which items need restocking.
- 5 live inventory cards (`Flour kg`, `Rice kg`, `Sugar kg`, `Oil litres`, `Daal kg`) showing current quantity and a clear "Low Stock" warning badge or "Healthy" badge.
- An "Add Stock" form (Item dropdown + Quantity input + Add Stock button) with clear success/error feedback.
- A Small vs Large package reference table (1–4 members vs 5+ members) for volunteers.
- All stock updates persist in `localStorage` under the same `ration-desk-data` key alongside registered families.

## 6. Test plan
| Test name | Checks criterion | Test file |
|---|---|---|
| R11-a all 5 items start at 0 | R11-a | tests/02-stock.test.ts |
| R12-a adding valid quantities accumulates stock | R12-a | tests/02-stock.test.ts |
| R12-b zero, negative, and decimal quantities are refused | R12-b | tests/02-stock.test.ts |
| R12-c unknown item name is refused without changing stock | R12-c | tests/02-stock.test.ts |
| R14-a new desk reports all 5 items as low stock | R14-a | tests/02-stock.test.ts |
| R14-b items exactly at 1 Large package threshold are low stock | R14-b | tests/02-stock.test.ts |
| R14-c items above 1 Large package threshold are not low stock | R14-c | tests/02-stock.test.ts |
| R15-a stock never goes below 0 and persists via getData() | R15-a | tests/02-stock.test.ts |

## 7. Risks
- External callers mutating the object returned by `getStock()`. Mitigate by returning a shallow copy `{ ...stock }`.
- Loading old `localStorage` data saved during Feature 1 (which has `families` but no `stock`). Mitigate by defaulting any missing stock item to `0` and clamping invalid/negative saved values to `0`.
- Shared stock state leaking between two `createRationDesk()` instances. Mitigate by creating a fresh `stock` object per desk instance.
