# Spec: Distribution day

- Feature: 03 Distribution day
- Status: Done

> A spec says WHAT and WHY. Do not write code, file names or libraries here.

## 1. Goal
Currently volunteers track ration hand-outs in a paper register, which allows some families to collect twice in the same month and causes stock to run out unexpectedly. This feature lets volunteers hand out monthly ration safely by verifying registration, eligibility, monthly limits, and available stock before deducting items and issuing a slip number.

## 2. User stories
- As a volunteer, I want to look up a family by CNIC and hand out ration on a given date, so that only registered, eligible families receive ration.
- As a volunteer, I want the system to block duplicate collections within the same calendar month, so that every eligible family gets a fair share.
- As a volunteer, I want the system to automatically select the Small or Large package, check stock before deducting, and issue a unique slip number, so that stock never goes negative and every hand-out is traceable.

## 3. Rules
- R16: Only **eligible** families can receive ration. Families with status **review** or **not eligible** are refused with a clear message and nothing changes.
- R17: A CNIC that is not registered is refused with a clear message and nothing changes.
- R18: A family can receive ration only once per calendar month (`YYYY-MM`). Collecting on a date in the next calendar month is allowed. The distribution date must be a valid `YYYY-MM-DD` calendar date; empty or invalid dates are refused with a clear message.
- R19: The family receives the package matching its size:
  - Small package (1 to 4 members): flour 10 kg, rice 5 kg, sugar 2 kg, oil 2 litres, daal 2 kg.
  - Large package (5 or more members): flour 20 kg, rice 10 kg, sugar 4 kg, oil 4 litres, daal 4 kg.
  If even one item in stock is less than the required package amount, the distribution is refused with a clear message and nothing changes (no stock deducted, no slip issued, family not marked as served).
- R20: Successfully giving ration reduces each item's stock by the exact amounts in the issued package.
- R21: Every successful distribution generates a unique sequential slip number (`SLIP-001`, `SLIP-002`, ...) that continues incrementing across months and across reloads.

## 4. Acceptance criteria
- R16-a: Given a registered **eligible** family with sufficient stock, when ration is distributed on `2026-12-14`, then it succeeds and returns a slip number and the issued package.
- R16-b: Given a registered **review** family, when ration is distributed, then it is refused with a clear message, stock is unchanged, and no slip is created.
- R16-c: Given a registered **not eligible** family, when ration is distributed, then it is refused with a clear message, stock is unchanged, and no slip is created.
- R17-a: Given an unregistered CNIC `42101-9999999-9`, when ration is distributed, then it is refused with a clear message and stock is unchanged.
- R18-a: Given an eligible family already received ration on `2026-12-05`, when they try to collect again on `2026-12-20` (same calendar month), then it is refused with a clear message and stock is unchanged.
- R18-b: Given an eligible family received ration on `2026-12-28`, when they collect on `2027-01-01` (new calendar month) with sufficient stock, then it succeeds with a new slip number.
- R18-c: Given an invalid date such as `""`, `"2026-13-01"`, or `"14-12-2026"`, when ration is distributed, then it is refused with a clear message and nothing changes.
- R19-a: Given an eligible family of 4 members, when ration is distributed, then they receive the Small package (`{ flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 }`).
- R19-b: Given an eligible family of 5 members, when ration is distributed, then they receive the Large package (`{ flour: 20, rice: 10, sugar: 4, oil: 4, daal: 4 }`).
- R19-c: Given stock has enough flour, rice, sugar, and oil for a Large package, but only 3 kg of daal (needs 4 kg), when ration is distributed, then it is refused with a clear message and **none** of the 5 items are deducted.
- R20-a: Given stock starts at `{ flour: 50, rice: 25, sugar: 10, oil: 10, daal: 10 }`, when a Small package is distributed, then remaining stock is `{ flour: 40, rice: 20, sugar: 8, oil: 8, daal: 8 }`.
- R21-a: Given two valid distributions on the same desk, then the first receives `SLIP-001` and the second receives `SLIP-002`, and restoring from saved data continues at `SLIP-003`.

## 5. Edge cases
- Exact stock remaining (e.g. flour is exactly 10 kg for a Small package): distribution succeeds and flour becomes 0 (never negative).
- Failed distribution due to insufficient stock does not block the family from collecting later in the same month once stock is replenished.
- Invalid calendar dates like `2026-02-30` are rejected cleanly.
- Restoring saved desk data from Feature 1 or Feature 2 (which has no `distributions` array yet) defaults safely to an empty distribution history and starts slips at `SLIP-001`.
- Never show a full CNIC on screen in distribution confirmations or history; always mask it.

## 6. Not included
- Monthly summary report and CSV export (covered in Feature 4)
- Printing physical slips or sending SMS/WhatsApp receipts
- Supervisor override/approval for `review` families

## 7. Questions and client answers
| Question | Client's answer |
|---|---|
| What should the slip number format look like, and should it reset each month? | Sequential format `SLIP-001`, `SLIP-002`, ... continuing to increment across months. |
| Does "once a month" mean calendar month or 30 days? | Calendar month (`YYYY-MM`): a family that collects in December can collect again starting January 1. |
| Should invalid date formats be rejected? | Yes, require a valid `YYYY-MM-DD` date string and refuse invalid or empty dates with a clear error message. |

## 8. Change log
- v1 (2026-12-17): first version
