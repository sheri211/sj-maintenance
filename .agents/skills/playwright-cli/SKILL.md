---
name: playwright-cli
description: Use Playwright CLI for live browser exploration, accessibility snapshots, interaction checks and screenshot evidence for SJ Maintenance web/PWA.
---

# Playwright CLI

Official guide: https://playwright.dev/docs/getting-started-cli
Upstream skill: https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/skills/playwright-cli/SKILL.md

## Setup
Use Node 22+. Prefer the project-local Playwright CLI when Playwright 1.59 or newer is already installed:
```powershell
npx --no-install playwright --version
npx playwright cli --help
```
If no compatible local CLI exists:
```powershell
npm install -g @playwright/cli@latest
playwright-cli --help
```

## Workflow
1. Start the actual PWA build or development server and use its reported URL/port.
2. Open it with `npx playwright cli open http://127.0.0.1:PORT`.
3. Capture the accessibility tree with `npx playwright cli snapshot`.
4. Use `find`, `click`, `fill`, `select` and `press` to explore actual user flows.
5. Capture desktop and mobile screenshots. Inspect both RTL and LTR and dark/light themes.
6. Check console errors, requests, keyboard focus, reduced motion, overflow and real form behavior.
7. Close the browser session. Keep deterministic assertions in the existing Playwright E2E suite; CLI exploration does not replace regression tests.

## Safety and evidence
Use test fixtures only in isolated test data. Never use real customer or vehicle records in CI. Do not submit real external forms, trigger paid services or claim physical OBD compatibility from a mocked browser fixture. Record commit, URL, browser, viewport, locale, theme, commands and artifacts.
