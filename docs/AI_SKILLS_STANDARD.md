# AI Coding, Design and QA Skill Standard

**Applies to:** SJ Maintenance and future SJ applications unless a project has a more specific architecture or safety constraint.

**Purpose:** Turn useful agent skills into repeatable engineering practice. A skill is guidance, not proof that code is correct; every implementation still requires source review, tests and evidence.

## 1. Primary references inspected

The current official OpenAI Codex plugin repository is [openai/plugins](https://github.com/openai/plugins). Its web-app collection includes:

- `frontend-app-builder`: visual direction, complete-screen concepting, design tokens, component planning, faithful implementation, and design review.
- `frontend-testing-debugging`: identify a real user flow, choose the available browser path, inspect console and DOM, exercise interactions, capture screenshots, and report untested areas.
- `react-best-practices`: performance guidance for React/Next.js projects. Apply only where the project's stack uses React; do not introduce React into this vanilla-JS application solely to follow a default.
- `shadcn-best-practices`: use only if shadcn/ui is actually part of the project.

The older [openai/skills](https://github.com/openai/skills) repository is marked deprecated in its own README and directs users to the plugins repository and current Codex documentation. Do not treat the deprecated catalog as the current source of truth.

Additional official/primary references:
- [Microsoft Playwright CLI](https://github.com/microsoft/playwright-cli): browser automation, interaction inspection and screenshot capture.
- [Playwright documentation](https://playwright.dev/docs/intro): reliable browser testing and screenshot workflows.
- [OpenAI Codex skills documentation](https://developers.openai.com/codex/skills): skill discovery and usage.

## 2. User-mandated standards

The project owner explicitly requires these named standards to be considered on every applicable UI or application task:

- **Taste Skill:** avoid generic template design; make deliberate choices about hierarchy, density, typography, rhythm, composition and restraint. Remove visual elements that do not help the user complete a task.
- **Web Design Guidelines:** responsive behavior, semantic HTML, keyboard access, readable contrast, clear focus, accessible labels, predictable navigation, loading/empty/error states, and mobile-first usability.
- **Awesome Design:** use as an inspiration/discovery lens, not as permission to copy assets or layouts. Verify source, license, attribution and implementation fit before reusing any material.
- **Playwright CLI:** verify the running product, not just source code. Exercise meaningful user paths, inspect browser errors, capture desktop/mobile screenshots, and compare the rendered result against the intended design.

The exact repositories or installed source files for the three named design skills were not supplied in this task. Their standards are captured here as project requirements; do not claim their complete source text was inspected unless it is actually available in the active environment.

## 3. Product design rules for SJ

- Brand: premium automotive intelligence and maintenance workspace; dark graphite/black, silver, and restrained red. Red is an accent and alert color, not a surface color for every control.
- Persian is the default language and uses RTL; English uses LTR. Arabic is intentionally not a supported locale.
- Use bundled Vazirmatn fonts where applicable. Keep numeric values aligned and legible.
- Build around real automotive workflows: vehicle context, maintenance history, reminders, ownership costs, workshop records, diagnostic evidence, technical sources, and provider connections.
- Prefer a strong information hierarchy, calm navigation, open lists/tables, and a small number of purposeful panels. Do not automatically turn every data point into a card.
- No fake dashboard totals, placeholder chart data, false online indicators, simulated API success, or unsupported vehicle-health claims.
- Distinguish user-entered, locally stored, imported, provider-supplied, and verified technical information. Show source and verification state where technical facts are presented.
- Include useful empty, loading, offline, permission-denied, validation-error, and recovery states.

## 4. Implementation rules

- The existing application is a vanilla HTML/CSS/JavaScript PWA with Android and Electron shells. Preserve this architecture unless a documented engineering decision proves that a migration is needed.
- Reuse the current CSS variables, shared UI helpers, navigation patterns, form semantics and storage boundaries.
- Keep data/state logic separate from presentation where practical. Avoid giant event handlers and duplicate DOM behavior.
- Use semantic elements, explicit labels, accessible names, keyboard support, visible focus, reduced-motion support and minimum 44px touch targets.
- Avoid untrusted HTML injection. Prefer text nodes and safe DOM APIs for provider/user content.
- Keep external API connectors read-only by default, origin-restricted, timeout-bounded, size-bounded, schema-validated and consent-driven.
- Do not persist secrets in localStorage, plaintext files, logs or source control. Use platform secure storage where supported; fail closed where it is not.

## 5. Required visual and functional QA

For any meaningful UI change:

1. State the target flow in one sentence (entry → action → expected result).
2. Run the existing project E2E tests; use Playwright Chromium when the Browser runtime is unavailable or not connected.
3. Verify the actual rendered page is not blank and has no framework overlay or relevant console/page errors.
4. Exercise at least one primary interaction and assert the resulting state, not just that the click succeeded.
5. Inspect desktop and 360px mobile layouts; check RTL/LTR and both themes when those modes are affected.
6. Check horizontal overflow, clipped text, focus order, touch target size, labels, contrast and reduced motion.
7. Capture screenshots outside the repository unless the owner explicitly requests committed screenshots. Do not present a generated concept image as a screenshot of the running application.
8. Keep a short mismatch list between intended design and rendered UI; fix material differences before claiming completion.

For this project, the canonical automated browser suite is `tests/e2e/smoke.mjs`; the Electron shell suite is `tests/e2e/desktop.mjs`. CI may package debug-signed APKs when owner signing secrets are absent; never describe those as production-signed releases.

## 6. Automotive and security constraints take precedence

Visual polish never overrides technical truth or safety. OEM torque, fluid capacity, wiring, fitment, DTC definitions, ECU capability and service procedures must be sourced and applicability-bounded. If evidence is insufficient, say so and abstain. Never claim real ABS/SRS/TCM access, UDS, DoIP, J2534, programming, or OEM-level diagnostics without tested hardware/protocol support and appropriate evidence.

## 7. Change and handoff discipline

- Inspect the branch head and PR state before writing.
- Preserve unrelated work and existing behavior.
- Add or update tests for behavior changes; do not weaken tests to make CI green.
- Run relevant unit, static, build and E2E checks.
- Report changed files, commit SHA, exact test results, CI state, screenshot evidence, residual risks and reproduction steps.
- Keep PR #12 open and unmerged unless the owner explicitly requests otherwise.
