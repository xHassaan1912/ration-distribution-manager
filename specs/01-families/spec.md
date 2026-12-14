# Spec: Families

- Feature: 01 Families
- Status: Checked

> A spec says WHAT and WHY. Do not write code, file names or libraries here.

## 1. Goal
Volunteers currently register families in paper notebooks and WhatsApp, which causes duplicate entries, inconsistent eligibility decisions, and exposed CNIC numbers. This feature lets volunteers register families with validated details, automatically determine eligibility status, and view families with masked CNICs.

## 2. User stories
- As a volunteer, I want to register a family with validated details, so that only accurate and unique family records are saved.
- As a volunteer, I want the system to calculate whether a family is eligible, needs review, or is not eligible, so that every family is judged by the same rule.
- As a volunteer, I want CNIC numbers to be masked on screen, so that families' personal identity numbers stay private.

## 3. Rules
- R1: Every family must have a non-empty name for the head of the family.
- R2: CNIC must have the format 5 digits, dash, 7 digits, dash, 1 digit (for example: 42101-1234567-1). While typing in the form, dashes are inserted automatically so the volunteer does not have to type them manually.
- R3: Phone number must be 11 digits and start with 03 (for example: 03001234567). While typing in the form, a dash is inserted automatically after the first 4 digits (for example: 0300-1234567) for readability, while saving and validating the 11 digits.
- R4: Area must be one of the 5 allowed areas: Naya Nazimabad, Orangi, Korangi, Lyari, Malir.
- R5: Family members must be a whole number from 1 to 20.
- R6: Monthly income of the whole family must be a whole number of rupees and at least Rs 1,000 (negative numbers and amounts below Rs 1,000 are not allowed).
- R7: The same CNIC cannot be registered more than once.
- R8: Eligibility status is decided from exact income per person (monthly income divided by family members, with no rounding):
  - up to Rs 8,000 per person: **eligible**
  - more than Rs 8,000 and up to Rs 12,000 per person: **review** (requires supervisor permission; no ration immediately)
  - more than Rs 12,000 per person: **not eligible**
- R9: Never display a full CNIC on screen. Always mask the middle 7 digits so 42101-1234567-1 is shown as 42101-*******-1.
- R10: If any input is invalid or a rule is broken, save nothing and show a clear error message.

## 4. Acceptance criteria
- R1-a: Given a family with head name "Tariq Mahmood" and all other fields valid, when registered, then it is accepted.
- R1-b: Given a family with an empty or spaces-only head name, when registered, then it is refused with a clear message and not saved.
- R2-a: Given CNIC "42101-1234567-1" and valid details, when registered, then it is accepted.
- R2-b: Given an invalid CNIC such as "4210112345671" or "4210-1234567-1", when registered, then it is refused with a clear message and not saved.
- R2-c: Given a volunteer types "4210112345671" into the CNIC field on screen, then the field automatically formats it as "42101-1234567-1".
- R3-a: Given phone "03001234567" and valid details, when registered, then it is accepted.
- R3-b: Given an invalid phone such as "02112345678" or "0300123456" (10 digits), when registered, then it is refused with a clear message and not saved.
- R3-c: Given a volunteer types "03001234567" into the phone field on screen, then the field automatically formats it as "0300-1234567" and submits the 11 digits "03001234567".
- R4-a: Given area "Orangi" (one of the 5 allowed areas) and valid details, when registered, then it is accepted.
- R4-b: Given area "Clifton" (not in the 5 allowed areas), when registered, then it is refused with a clear message and not saved.
- R5-a: Given 1 member or 20 members and valid details, when registered, then it is accepted.
- R5-b: Given 0 members, 21 members, or 3.5 members, when registered, then it is refused with a clear message and not saved.
- R6-a: Given monthly income Rs 1,000 and 1 member, when registered, then it is accepted as eligible.
- R6-b: Given monthly income Rs 0, Rs 999, -500, or 5000.5, when registered, then it is refused with a clear message and not saved.
- R7-a: Given CNIC "42101-1234567-1" is already registered, when another family tries to register with "42101-1234567-1", then it is refused with a clear message and the existing record is unchanged.
- R8-a: Given monthly income Rs 32,000 and 4 members (Rs 8,000 per person), when registered, then status is **eligible**.
- R8-b: Given monthly income Rs 24,001 and 3 members (Rs 8,000.33 per person), when registered, then status is **review**.
- R8-c: Given monthly income Rs 36,000 and 3 members (Rs 12,000 per person), when registered, then status is **review**.
- R8-d: Given monthly income Rs 36,001 and 3 members (Rs 12,000.33 per person), when registered, then status is **not eligible**.
- R9-a: Given CNIC "42101-1234567-1", when shown on screen or masked, then it appears as "42101-*******-1".
- R10-a: Given any invalid registration attempt, when we look up that CNIC afterward, then no family is saved.

## 5. Edge cases
- Head name with leading or trailing spaces (e.g. "  Sadia Bibi  "): spaces-only is rejected; valid names with spaces around them are trimmed or accepted cleanly.
- Negative income (e.g. -1000) and income below Rs 1,000 (e.g. 0 or 999): rejected.
- Exact threshold boundaries: Rs 8,000.00 is eligible; Rs 8,000.01 / Rs 8,000.33 is review; Rs 12,000.00 is review; Rs 12,000.01 / Rs 12,000.33 is not eligible.
- Members boundary: 1 and 20 are accepted; 0, -1, 21, and non-whole numbers like 2.5 are rejected.
- Duplicate CNIC with different name/phone: still rejected without overwriting the original family.

## 6. Not included
- Deleting or editing registered families
- Approving or changing the status of "review" families
- Stock tracking, ration distribution, and monthly reports
- SMS, WhatsApp notifications, or printing

## 7. Questions and client answers
| Question | Client's answer |
|---|---|
| What is the minimum allowed monthly income, and are negative incomes allowed? | Monthly income must be a whole number of at least Rs 1,000. Negative values and amounts under Rs 1,000 are rejected. |
| If income divided by members has a decimal like Rs 8,000.33, is it eligible or review? | No rounding: anything above Rs 8,000 (e.g. Rs 8,000.1 to Rs 12,000) goes to review; anything above Rs 12,000 is not eligible. |
| What happens to a "review" family in this version? | They require supervisor permission and cannot receive ration immediately; there is no approval flow in this version. |
| Should volunteers type dashes manually for CNIC and phone numbers? | No. The form should insert dashes automatically while typing (42101-1234567-1 for CNIC, 0300-1234567 for phone display) while keeping the 11-digit phone rule intact. |

## 8. Change log
- v1 (2026-12-14): first version
- v1.1 (2026-12-14): added automatic dash formatting for CNIC and phone inputs in the form
