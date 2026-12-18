# Spec: Monthly report

- Feature: 04 Monthly report
- Status: Done

> A spec says WHAT and WHY. Do not write code, file names or libraries here.

## 1. Goal
At the end of each month, volunteers currently do not know how many families were helped, which areas received ration, how much stock was used, or which eligible families were missed. This feature generates a monthly summary report for any `YYYY-MM` month and lets volunteers download it as a CSV file.

## 2. User stories
- As a volunteer, I want to see how many families received ration in a chosen month and the breakdown by area, so that we can report our outreach accurately.
- As a volunteer, I want to see how much of each ration item was used in that month, so that we can plan restocking for next month.
- As a volunteer, I want to see which eligible families did not receive ration in that month, so that we can follow up with them.
- As a volunteer, I want to download the monthly report as a CSV file with masked CNICs, so that I can share it safely with donors and supervisors.

## 3. Rules
- R22: The monthly report shows the total number of families who received ration in the selected month (`YYYY-MM`).
- R23: The monthly report shows how many families received ration in each of the 5 areas (`Naya Nazimabad`, `Orangi`, `Korangi`, `Lyari`, `Malir`), including areas with `0`.
- R24: The monthly report shows the total quantity used in that month for each of the 5 items (`flour`, `rice`, `sugar`, `oil`, `daal`), including items with `0`.
- R25: The monthly report lists every **eligible** family that did not receive ration in that month, in the exact order they were registered. Families with status **review** or **not eligible** are never included in this list.
- R26: Volunteers can download the monthly report as a CSV file (`ration-report-YYYY-MM.csv`) containing the summary, area breakdown, stock used, and eligible families not served. CNICs shown on screen and exported in the CSV are always masked (`42101-*******-1`).

## 4. Acceptance criteria
- R22-a: Given 2 families received ration in `2026-12` and 1 family received ration in `2027-01`, when the report for `2026-12` is generated, then `familiesServed` is `2`.
- R22-b: Given no distributions occurred in `2026-11`, when the report for `2026-11` is generated, then `familiesServed` is `0`.
- R23-a: Given 2 families in `Orangi` and 1 in `Lyari` received ration in `2026-12`, when the report for `2026-12` is generated, then `byArea` is `{ "Naya Nazimabad": 0, Orangi: 2, Korangi: 0, Lyari: 1, Malir: 0 }`.
- R24-a: Given 1 Small package and 1 Large package were distributed in `2026-12`, when the report for `2026-12` is generated, then `stockUsed` is `{ flour: 30, rice: 15, sugar: 6, oil: 6, daal: 6 }`.
- R24-b: Given no distributions occurred in `2026-11`, when the report for `2026-11` is generated, then `stockUsed` has `0` for all 5 items.
- R25-a: Given 3 eligible families (A, B, C registered in that order), 1 review family, and 1 not-eligible family, and only family B received ration in `2026-12`, when the report for `2026-12` is generated, then `notServed` contains `[A.cnic, C.cnic]` in registration order (excluding B, review, and not-eligible families).
- R25-b: Given all eligible families received ration in `2026-12`, when the report for `2026-12` is generated, then `notServed` is empty (`[]`).
- R26-a: Given a monthly report for `2026-12`, when converted to CSV, then it contains the month summary, all 5 areas, all 5 stock items, and any unserved eligible families with masked CNICs (never a full unmasked CNIC).

## 5. Edge cases
- Month with zero distributions: returns `familiesServed: 0`, all 5 areas `0`, all 5 items `0`, and all registered eligible families in `notServed`.
- Desk with zero registered families: returns all zeros and `notServed: []`.
- Multiple months of data: distributions in `2027-01` must not affect the `2026-12` report or mark a family as served in `2026-12`.
- Restoring saved desk data via `getData()` / `createRationDesk(saved)` produces the exact same monthly report.

## 6. Not included
- Printing or PDF export
- Multi-month charts or year-to-date rollups
- Sending reports over SMS or WhatsApp

## 7. Questions and client answers
| Question | Client's answer |
|---|---|
| Should the downloaded CSV include all report sections with masked CNICs for privacy? | Yes, `ration-report-YYYY-MM.csv` should include Families Served, By Area, Stock Used, and Eligible Families Not Served, with masked CNICs (`maskCnic()`). |

## 8. Change log
- v1 (2026-12-17): first version
