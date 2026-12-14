# Spec: Stock

- Feature: 02 Stock
- Status: Checked

> A spec says WHAT and WHY. Do not write code, file names or libraries here.

## 1. Goal
Volunteers currently have no live count of ration items, so stock runs out without warning on distribution day. This feature tracks the 5 ration items, lets volunteers add incoming stock safely, defines Small and Large family packages, and flags items that are running low.

## 2. User stories
- As a volunteer, I want to add incoming ration stock for any of the 5 items, so that current quantities are always accurate.
- As a volunteer, I want to see the current stock of all 5 items and a clear warning when any item is running low, so that we can restock before running out.
- As a volunteer, I want to see the exact Small and Large ration package sizes, so that everyone hands out the same quantities.

## 3. Rules
- R11: The desk tracks 5 items: flour (kg), rice (kg), sugar (kg), oil (litres), and daal (kg). Every item starts at 0.
- R12: Volunteers add stock when supplies arrive. The item must be one of the 5 tracked items, and the quantity must be a whole number strictly above 0. Invalid additions are refused with a clear message and change nothing.
- R13: Each family receives a ration package based on family size:
  - Small package (1 to 4 members): flour 10 kg, rice 5 kg, sugar 2 kg, oil 2 litres, daal 2 kg.
  - Large package (5 or more members): flour 20 kg, rice 10 kg, sugar 4 kg, oil 4 litres, daal 4 kg.
- R14: An item is considered running low when its current stock is at or below 1 Large package:
  - flour: 20 kg or less
  - rice: 10 kg or less
  - sugar: 4 kg or less
  - oil: 4 litres or less
  - daal: 4 kg or less
- R15: Stock can never go below 0.

## 4. Acceptance criteria
- R11-a: Given a brand new desk, when stock is checked, then flour, rice, sugar, oil, and daal are all 0.
- R12-a: Given a desk with 0 flour, when a volunteer adds 50 kg of flour and then 25 kg of flour, then flour stock is 75 kg.
- R12-b: Given a volunteer tries to add 0, -10, or 2.5 kg of flour, then it is refused with a clear message and flour stock does not change.
- R12-c: Given a volunteer tries to add stock for an unknown item such as "salt", then it is refused with a clear message and stock does not change.
- R13-a: Given the Small and Large package rules, Small (1 to 4 members) is 10 flour, 5 rice, 2 sugar, 2 oil, 2 daal, and Large (5 or more members) is 20 flour, 10 rice, 4 sugar, 4 oil, 4 daal.
- R14-a: Given a new desk (all items at 0), when low stock items are checked, then all 5 items are listed as running low.
- R14-b: Given flour is 20, rice is 10, sugar is 4, oil is 4, and daal is 4 (exactly at the threshold), when low stock items are checked, then all 5 items are still listed as running low.
- R14-c: Given flour is 21, rice is 11, sugar is 5, oil is 5, and daal is 5 (above the threshold), when low stock items are checked, then no items are listed as running low.
- R15-a: Given stock is 0 or any valid amount, no invalid addition or negative quantity can ever reduce stock below 0.

## 5. Edge cases
- Adding non-integer quantities like 10.5 or NaN: refused with a clear message.
- Adding 0 or negative quantities like -5: refused with a clear message; stock never decreases or goes negative.
- Unknown item names (including uppercase/misspelled names like "Flour" or "wheat"): refused with a clear message.
- Restoring saved desk data with partial or missing stock fields: missing items default safely to 0 and never become negative.

## 6. Not included
- Distributing ration or reducing stock for families (covered in Feature 3: Distribution day)
- Deleting or manually subtracting stock
- Monthly usage reports or CSV export (covered in Feature 4)

## 7. Questions and client answers
| Question | Client's answer |
|---|---|
| When exactly is an item considered "running low" — a fixed number or per item, and at or below the threshold? | At or below 1 Large package per item: flour ≤ 20, rice ≤ 10, sugar ≤ 4, oil ≤ 4, daal ≤ 4. |

## 8. Change log
- v1 (2026-12-14): first version
