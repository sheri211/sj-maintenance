# SJ Maintenance Agent Instructions

Before changing the application, inspect the current repository, preserve existing user work, read the relevant architecture/design/security documents, and identify the target platform.

## Mandatory UI quality skills
For any UI/UX, frontend, responsive, localization or visual change:
1. Read `.agents/skills/cross-platform-ui-quality/SKILL.md`, `docs/UI-QUALITY-STANDARD.md` and `docs/DESIGN_SYSTEM.md`.
2. Apply the Taste Skill approach (distinctive art direction and critique-first refinement), current Vercel Web Design Guidelines for web surfaces, and TypeUI/Awesome Design Skills as reference systems only.
3. Reuse the SJ engineering practices: frontend-art-direction, visual-ui-ux-engineering, design-system-governance, responsive-rtl-engineering, accessibility-wcag-engineering and cross-platform-ui-quality, visual-regression-qa from the SJ AI Engineering Library when available. If unavailable locally, consult the linked canonical source; do not claim a skill was installed.
4. Preserve the current automotive identity unless a documented design review justifies a change.
5. Use Playwright CLI for live web/PWA inspection. Keep the existing Chromium end-to-end suite as deterministic regression coverage. Do not use Playwright as a substitute for Android/iOS/Electron native checks.
6. Record tested commit, viewports, locales, screenshots, commands and results. Do not claim visual verification without an actual browser run.

## Engineering constraints
- Never fabricate vehicle data, OEM coverage, diagnostics, API connectivity, cloud sync, signing or test results.
- Keep safety-critical automotive advice and diagnostics evidence-based; identify mock fixtures explicitly.
- Preserve secrets and user vehicle data; never commit credentials or personal records.
- Run relevant tests and report failures and untested areas. A preview build is not a production release.
