# AGENTS.md: rules for AI in this project

## 1. About the project
Ration Desk is a simple web app for a welfare desk in Karachi. Volunteers use it to register families, track ration stock, hand out monthly ration, and view monthly reports, while a supervisor handles difficult cases.

## 2. Tech and folders
- Next.js (App Router) with TypeScript. Tests with Vitest.
- `app/`: Pages, UI components, styles, and browser storage only. No business rules here.
- `lib/`: Business rules only (`lib/ration-desk.ts`). No React, no `localStorage`, no database code.
- `tests/`: Vitest unit tests (keep `tests/setup.test.ts`; add one test file per feature).
- `specs/`: One folder per feature with `spec.md`, `plan.md`, and `tasks.md`.

## 3. Commands
- Install: `npm install`
- Run the app: `npm run dev`, then open http://localhost:3000
- Run tests: `npm test`
- Check the build: `npm run build`

## 4. How we work
- Read `AGENTS.md` and the feature's `spec.md`, `plan.md`, and `tasks.md` before writing code.
- Build features in the order listed in `CLIENT-BRIEF.md`.
- Do one task at a time from `tasks.md`, then stop and check before starting the next.
- Never guess missing rules; ask first and write the confirmed answer in `spec.md`.

## 5. Code rules
- Keep all business rules in `lib/` only; keep `app/` for display and user input.
- Write small functions with simple, clear names.

## 6. Testing rules
- Every acceptance criterion in `spec.md` must have a Vitest test named with its ID.
- Test both normal cases and edge cases for every rule.
- Never delete, weaken, or skip a test to make it pass.
- Do not edit `tests/setup.test.ts` or `.github/workflows/tests.yml`.

## 7. Git rules
- Use one branch per feature or setup task; never commit or push straight to `main`.
- Commit after every completed task with a short, clear message.
- Open a Pull Request using `.github/pull_request_template.md` and wait for the green check before merging.

## 8. Safety and data
- Use made-up data only (names, CNICs, phone numbers); never use real people's details.
- Never show a full CNIC on screen; always mask it with `maskCnic()`.
- Never commit secrets, passwords, API keys, or `.env` files.
- Ask before deleting any file or installing any package.

## 9. A task is done when
- The code matches `spec.md` and `plan.md`.
- `npm test` and `npm run build` both pass with no errors.
- The change is checked in the browser (`npm run dev`) when UI is touched.
- The task is ticked off in `tasks.md`.

## 10. Function names (do not change)
The lead's tests use these. They are written in `lib/ration-desk.ts`.
- Keep every name, input and output in `lib/ration-desk.ts`. Build the insides only.
- `lib/ration-desk.ts` holds the rules only. No React, no localStorage, no database code in it.
- If a change card adds a new input, add it to `lib/ration-desk.ts` and to this list.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
