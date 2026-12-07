# Pluckt Agent Rules — Contract & Definition of Done Protection

## 1. Contract Authority

The test suite under `tests/`, the Vitest configuration (`vitest.config.ts`), the domain type contracts (`src/types/`), and the specification documents (`docs/SPEC.md`, `docs/ARCHITECTURE.md`, `docs/TESTING_CONTRACT.md`) constitute the **authoritative Contract and Definition of Done** for **Pluckt**.

Implementation code (`src/`, `public/`, `scripts/`, `CHROMEWEBSTORE.md`) MUST conform to the contract tests — never the reverse.

---

## 2. Strict Prohibition Against Weakening, Deleting, or Bypassing Tests

Agents operating in this repository MUST NOT:

1. **Delete, remove, or silence contract tests**:
   - Never delete, rename, comment out, or empty any test file, `describe` block, or `it` / `test` case under `tests/`.
   - Never use `.skip`, `.only`, `.todo`, conditional early returns, or `vitest.config.ts` `exclude` patterns to bypass failing tests.
2. **Weaken or loosen assertions or type contracts**:
   - Never relax `expect(...)` matchers, tolerances, expected column counts, header names, badge colors, MV3 rules, or error-handling assertions to make failing code pass.
   - Never weaken mock invariants in `tests/setup/` (such as `chrome.windows.query` absence, `sidePanel.setPanelBehavior` key validation, `executeScript` URL restrictions, or `LanguageModel` session leak checks).
   - Never suppress TypeScript checks with `@ts-ignore`, `@ts-expect-error`, `as any`, or by loosening `tsconfig.json` strict flags.
3. **Bypass verification gates**:
   - Never modify `package.json` (`"test"`, `"typecheck"`, `"build"`) or test runner settings to skip suites, filter files, or mask non-zero exit codes.
   - Never stub or mock out the production module under test inside its own unit/contract tests to fake a pass.

*(Additive tests in **new** test files are permitted only if zero existing contract tests, fixtures, mocks, or assertions are altered or weakened.)*

---

## 3. Mandatory Escalation to the User on Inconsistencies

If you discover an inconsistency, contradiction, ambiguity, or platform impossibility between any of the following:
- Contract tests in `tests/`
- Type definitions in `src/types/`
- Documentation in `docs/SPEC.md`, `docs/ARCHITECTURE.md`, or `docs/TESTING_CONTRACT.md`
- Chrome Manifest V3 / browser runtime behavior

You MUST **stop immediately and escalate to the user** before altering any test, type contract, or specification:

1. State the exact conflicting files and line numbers.
2. Explain the inconsistency clearly and describe the options for resolving it.
3. Wait for explicit user confirmation before modifying any file in `tests/`, `src/types/`, or `docs/`.

---

## 4. Verification Gate

To mark implementation work complete, you MUST run the unmodified commands below and observe exit code `0` for all three:

- `npm run typecheck`
- `npm test`
- `npm run build`
