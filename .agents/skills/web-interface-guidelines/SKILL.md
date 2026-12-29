---
name: web-interface-guidelines
description: Audit web and PWA interfaces for accessibility, forms, interaction, motion, responsive layout, localization and performance.
---

# Vercel Web Interface Guidelines

Canonical source: https://github.com/vercel-labs/web-interface-guidelines
Live rules: https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md

## Required use
Before a web UI review, fetch/read the current upstream `command.md`; do not rely on this summary as a replacement for live rules. Apply only rules relevant to this app's web/PWA surface.

## SJ Maintenance checklist
- Use semantic buttons for actions and anchors for navigation. Every icon-only action needs an accessible name.
- Every input needs a label; use appropriate input types, autocomplete and inputmode.
- Keep visible `:focus-visible` styles and full keyboard operation.
- Keep touch targets at least 44×44 CSS px where practical.
- Respect `prefers-reduced-motion`; avoid `transition: all`.
- Prevent horizontal overflow at 360 CSS px and test RTL/LTR, long text and mixed-direction VIN/OBD identifiers.
- Use `Intl.DateTimeFormat` and `Intl.NumberFormat`; never hardcode locale-sensitive number formats.
- Give images dimensions; lazy-load below-fold media.
- Handle loading, empty, error, offline and permission-denied states.
- Confirm destructive actions or provide undo; do not silently discard unsaved data.
- Use `aria-live` for meaningful asynchronous status changes.
- Ensure native selects remain legible in Windows dark mode.
- Check safe areas, software keyboards, dialogs and sticky controls.

## Reporting
Group findings by file and line, state impact, and distinguish automated checks from manual review. Do not claim WCAG conformance based on an automated scan alone.
