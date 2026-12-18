# Plan: Monthly report

- Spec: specs/04-report/spec.md

> A plan says HOW. Do not add new rules here. If a rule is missing, add it to the spec first.

## 1. Approach
Implement `getMonthlyReport(month)` and a pure CSV formatter helper `formatMonthlyReportCsv(month, report, families)` inside `lib/ration-desk.ts`. Write Vitest unit tests in `tests/04-report.test.ts` before implementing the functions. Then add a **Report** tab in `app/page.tsx` with a month selector (`YYYY-MM`), KPI summary cards, By-Area breakdown table, Stock Used breakdown table, Eligible Families Not Served table (with masked CNICs), and a **Download CSV** button.

## 2. Files
| File | New or changed | What it does |
|---|---|---|
| lib/ration-desk.ts | changed | Implements `getMonthlyReport(month)` and `formatMonthlyReportCsv()` |
| tests/04-report.test.ts | new | Unit tests covering every acceptance criterion R22-a through R26-a |
| app/page.tsx | changed | Adds Report navigation tab, month picker, summary cards, By-Area & Stock-Used tables, Not-Served table (masked CNICs), and Download CSV button |
| app/globals.css | changed | Adds styling for report header controls and two-column breakdown grid |

## 3. Data
`getMonthlyReport("2026-12")` returns:
```json
{
  "familiesServed": 2,
  "byArea": {
    "Naya Nazimabad": 0,
    "Orangi": 1,
    "Korangi": 0,
    "Lyari": 1,
    "Malir": 0
  },
  "stockUsed": {
    "flour": 30,
    "rice": 15,
    "sugar": 6,
    "oil": 6,
    "daal": 6
  },
  "notServed": ["42101-3333333-3"]
}
```

## 4. Functions
| Function | Input | Output | Rules |
|---|---|---|---|
| getMonthlyReport(month) | `YYYY-MM` string | `MonthlyReport` | R22–R25 |
| formatMonthlyReportCsv(month, report, families) | month, `MonthlyReport`, `Family[]` | CSV string with masked CNICs | R26, R9 |

## 5. Screens
The Report view (accessible via top navigation tabs alongside Families, Stock, and Distribution) shows:
- A month picker (`input type="month"`, defaulting to the current `YYYY-MM`) and a **Download CSV** button.
- Summary KPI cards: Families Served, Eligible Not Served, Total Stock Items Issued.
- Two side-by-side breakdown cards: **Families Served by Area** (all 5 areas, including 0) and **Stock Used This Month** (all 5 items with units, including 0).
- **Eligible Families Not Served** table showing Head of Family Name, **masked CNIC** (`maskCnic()`), Phone, Area, and Members.

## 6. Test plan
| Test name | Checks criterion | Test file |
|---|---|---|
| R22-a counts only families served in the requested month | R22-a | tests/04-report.test.ts |
| R22-b returns 0 familiesServed for a month with no distributions | R22-b | tests/04-report.test.ts |
| R23-a includes all 5 areas with accurate counts including 0 | R23-a | tests/04-report.test.ts |
| R24-a sums stock used across Small and Large packages in that month | R24-a | tests/04-report.test.ts |
| R24-b returns 0 for all 5 items in an empty month | R24-b | tests/04-report.test.ts |
| R25-a lists unserved eligible families in registration order excluding review and not_eligible | R25-a | tests/04-report.test.ts |
| R25-b returns empty notServed list when all eligible families were served | R25-b | tests/04-report.test.ts |
| R26-a formats CSV with all sections and masked CNICs only | R26-a | tests/04-report.test.ts |

## 7. Risks
- Accidentally leaking unmasked CNICs into the CSV export or UI. Mitigate by passing every CNIC through `maskCnic()` inside `formatMonthlyReportCsv()` and `app/page.tsx`, and asserting in `R26-a` that the raw CNIC does not appear anywhere in the CSV output.
- CSV injection / commas in names breaking columns. Mitigate by properly quoting CSV cells containing commas or quotes.
- Including distributions from other months. Mitigate by filtering `distributions` strictly on `record.month === month`.
