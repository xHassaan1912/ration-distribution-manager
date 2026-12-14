# Plan: Families

- Spec: specs/01-families/spec.md

> A plan says HOW. Do not add new rules here. If a rule is missing, add it to the spec first.

## 1. Approach
Implement all family validation, eligibility calculation, CNIC masking, and isolated in-memory state inside `lib/ration-desk.ts` using pure TypeScript functions. Write Vitest unit tests in `tests/01-families.test.ts` before implementing each rule. Then build the Families registration form and masked family list UI in `app/`, saving and restoring desk state via `localStorage` using `getData()` and `createRationDesk(saved)`.

## 2. Files
| File | New or changed | What it does |
|---|---|---|
| lib/ration-desk.ts | changed | Implements `maskCnic`, `createRationDesk`, `registerFamily`, `getFamily`, and `getData` |
| tests/01-families.test.ts | new | Unit tests covering every acceptance criterion R1-a through R10-a |
| app/page.tsx | changed | Families registration form, validation/status feedback, and registered families list with masked CNICs |

## 3. Data
Saved desk state returned by `getData()` and accepted by `createRationDesk(saved)`:
```json
{
  "families": [
    {
      "name": "Tariq Mahmood",
      "cnic": "42101-1234567-1",
      "phone": "03001234567",
      "area": "Orangi",
      "members": 4,
      "income": 28000,
      "status": "eligible"
    }
  ]
}
```

## 4. Functions
| Function | Input | Output | Rules |
|---|---|---|---|
| maskCnic(cnic) | CNIC string | Masked string `"42101-*******-1"` | R9 |
| createRationDesk(saved?) | Optional saved `DeskData` | Isolated `RationDesk` instance | R7, R10 |
| registerFamily(input) | `FamilyInput` | `{ ok: true, status }` or `{ ok: false, error }` | R1–R8, R10 |
| getFamily(cnic) | CNIC string | `Family \| undefined` | R7, R10 |
| getData() | none | Serializable `DeskData` snapshot | R10 |

## 5. Screens
The Families screen shows:
- A registration form with inputs for Head of Family Name, CNIC (auto-formats digits with dashes as `42101-1234567-1` while typing), Phone (auto-formats digits with a dash as `0300-1234567` while typing, and strips the dash to `03001234567` before calling `registerFamily()`), Area dropdown (`Naya Nazimabad`, `Orangi`, `Korangi`, `Lyari`, `Malir`), Family Members (`1`–`20`), Monthly Income (`Rs`), and a Register button.
- A clear feedback banner showing either the saved family's status (`eligible`, `review`, or `not_eligible`) or the validation error message.
- A table/list of registered families displaying name, **masked CNIC** (`maskCnic()`), phone, area, members, income, and status badge. Data persists across page reloads in `localStorage`.

## 6. Test plan
| Test name | Checks criterion | Test file |
|---|---|---|
| R1-a valid head name is accepted | R1-a | tests/01-families.test.ts |
| R1-b empty or whitespace head name is refused | R1-b | tests/01-families.test.ts |
| R2-a valid CNIC format is accepted | R2-a | tests/01-families.test.ts |
| R2-b invalid CNIC format is refused | R2-b | tests/01-families.test.ts |
| R3-a valid 03 phone number is accepted | R3-a | tests/01-families.test.ts |
| R3-b invalid phone number is refused | R3-b | tests/01-families.test.ts |
| R4-a allowed area is accepted | R4-a | tests/01-families.test.ts |
| R4-b unknown area is refused | R4-b | tests/01-families.test.ts |
| R5-a members 1 and 20 are accepted | R5-a | tests/01-families.test.ts |
| R5-b members 0, 21, and decimal are refused | R5-b | tests/01-families.test.ts |
| R6-a monthly income Rs 1,000 is accepted | R6-a | tests/01-families.test.ts |
| R6-b income Rs 0, 999, negative, or decimal is refused | R6-b | tests/01-families.test.ts |
| R7-a duplicate CNIC is refused without changing saved family | R7-a | tests/01-families.test.ts |
| R8-a exact Rs 8,000 per person is eligible | R8-a | tests/01-families.test.ts |
| R8-b Rs 8,000.33 per person is review | R8-b | tests/01-families.test.ts |
| R8-c exact Rs 12,000 per person is review | R8-c | tests/01-families.test.ts |
| R8-d Rs 12,000.33 per person is not eligible | R8-d | tests/01-families.test.ts |
| R9-a maskCnic hides middle 7 digits | R9-a | tests/01-families.test.ts |
| R10-a invalid registration saves nothing | R10-a | tests/01-families.test.ts |

## 7. Risks
- Floating-point division inaccuracy when checking `income / members <= 8000` or `<= 12000`. Mitigate by using exact integer comparison (`income <= 8000 * members` and `income <= 12000 * members`).
- Accidentally rendering a full CNIC in the UI or error message. Mitigate by always passing CNICs through `maskCnic()` before display.
- Shared mutable state between two `createRationDesk()` instances. Mitigate by keeping all state inside the factory closure and returning cloned data from `getData()`.
- Corrupted `localStorage` JSON on page load. Mitigate by wrapping `JSON.parse` in a `try/catch` fallback to an empty desk.
