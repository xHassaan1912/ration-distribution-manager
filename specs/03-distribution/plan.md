# Plan: Distribution day

- Spec: specs/03-distribution/spec.md

> A plan says HOW. Do not add new rules here. If a rule is missing, add it to the spec first.

## 1. Approach
Implement all distribution validation, package selection, atomic stock checking/deduction, sequential slip generation, and distribution history persistence inside `lib/ration-desk.ts`. Write Vitest unit tests in `tests/03-distribution.test.ts` before implementing each rule. Then add a **Distribution** tab in `app/page.tsx` so volunteers can enter a family's CNIC (with auto-dash formatting) and date, hand out ration, see the issued slip and package details (with masked CNIC), and review recent distribution records persisted in `localStorage`.

## 2. Files
| File | New or changed | What it does |
|---|---|---|
| lib/ration-desk.ts | changed | Implements `distribute(cnic, date)`, date validation, package lookup, atomic stock deduction, sequential slip numbering, and `distributions` persistence in `getData()` / `createRationDesk(saved)` |
| tests/03-distribution.test.ts | new | Unit tests covering every acceptance criterion R16-a through R21-a |
| app/page.tsx | changed | Adds Distribution navigation tab, Distribute Ration form (CNIC + date), slip confirmation banner, and recent distributions table with masked CNICs |
| app/globals.css | changed | Adds styling for slip badge and distribution summary card |

## 3. Data
Extended saved desk state returned by `getData()`:
```json
{
  "families": [],
  "stock": {
    "flour": 40,
    "rice": 20,
    "sugar": 8,
    "oil": 8,
    "daal": 8
  },
  "distributions": [
    {
      "slip": "SLIP-001",
      "cnic": "42101-1234567-1",
      "date": "2026-12-14",
      "month": "2026-12",
      "package": {
        "flour": 10,
        "rice": 5,
        "sugar": 2,
        "oil": 2,
        "daal": 2
      }
    }
  ]
}
```

## 4. Functions
| Function | Input | Output | Rules |
|---|---|---|---|
| distribute(cnic, date) | CNIC string, `YYYY-MM-DD` date string | `{ ok: true, slip, package }` or `{ ok: false, error }` | R16–R21 |
| getData() / createRationDesk(saved) | optional `DeskData` | includes `families`, `stock`, and `distributions` | R18, R20, R21 |

## 5. Screens
The Distribution view (accessible via top navigation tabs alongside Families and Stock) shows:
- A "Distribute Monthly Ration" form with CNIC input (auto-formats dashes like `42101-1234567-1`), Date input (defaults to today's `YYYY-MM-DD`), and a "Hand Out Ration" button.
- A clear feedback banner showing either the refusal reason (unregistered, review/not eligible, already collected this month, insufficient stock, or invalid date) or a success confirmation with the **Slip Number**, **masked CNIC**, and **package size** (Small/Large).
- A Recent Distributions table displaying Slip Number, Date, Family Name, **masked CNIC** (`maskCnic()`), Area, and Package size.
- Stock counts and low-stock badges in the header/Stock tab update immediately after every distribution, and everything persists in `localStorage`.

## 6. Test plan
| Test name | Checks criterion | Test file |
|---|---|---|
| R16-a eligible family receives ration with slip and package | R16-a | tests/03-distribution.test.ts |
| R16-b review family is refused without changing stock | R16-b | tests/03-distribution.test.ts |
| R16-c not_eligible family is refused without changing stock | R16-c | tests/03-distribution.test.ts |
| R17-a unregistered CNIC is refused | R17-a | tests/03-distribution.test.ts |
| R18-a same family cannot collect twice in the same calendar month | R18-a | tests/03-distribution.test.ts |
| R18-b same family can collect again in the next calendar month | R18-b | tests/03-distribution.test.ts |
| R18-c invalid or empty date is refused | R18-c | tests/03-distribution.test.ts |
| R19-a 1-4 members receive Small package | R19-a | tests/03-distribution.test.ts |
| R19-b 5+ members receive Large package | R19-b | tests/03-distribution.test.ts |
| R19-c insufficient stock for any single item refuses and changes nothing | R19-c | tests/03-distribution.test.ts |
| R20-a valid distribution deducts exact package quantities from stock | R20-a | tests/03-distribution.test.ts |
| R21-a slip numbers increment sequentially and persist via getData() | R21-a | tests/03-distribution.test.ts |

## 7. Risks
- Partial stock deduction if one item is short. Mitigate by checking all 5 items in `ITEMS` before deducting any item.
- Invalid calendar dates passing a simple regex (e.g. `2026-02-30`). Mitigate by parsing year/month/day and verifying the UTC `Date` round-trips to the exact same year, month, and day.
- Slip number collision after reload from `localStorage`. Mitigate by computing the next slip number from `distributions.length + 1` (or max existing slip sequence + 1) and persisting `distributions` in `getData()`.
- Showing a full CNIC in distribution history or feedback. Mitigate by always wrapping CNICs with `maskCnic()` in `app/page.tsx`.
