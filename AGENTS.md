# SJ Maintenance — Agent Working Agreement

Before changing code, inspect the current branch, repository guidance, affected implementation, tests, and current CI. Preserve existing user work and do not reset, clean, force-push, or overwrite unrelated changes.

## Required engineering and design standards

Read and apply [docs/AI_SKILLS_STANDARD.md](docs/AI_SKILLS_STANDARD.md) for every relevant task. For UI work, also read [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).

- Use the existing app architecture: this project is a vanilla HTML/CSS/JavaScript PWA with Android and Electron shells. Do not migrate it to React or add a framework merely because an external skill gives that as a default.
- Use the user-requested Taste Skill, Web Design Guidelines, Awesome Design, and Playwright CLI standards as documented in the skills standard. Verify exact source files before claiming a skill was fully loaded.
- Follow the current OpenAI Codex plugin guidance for frontend concepting, implementation, accessibility, responsive design, and browser QA where applicable.
- Prefer meaningful hierarchy, typography, spacing, restrained colors, purposeful imagery, and open layouts. Avoid decorative filler, fake metrics, repetitive card grids, unnecessary nested panels, and excessive gradients/glow.
- Preserve Persian-first RTL and complete English LTR parity for any UI surface being changed. Never add Arabic as a supported locale.
- Every user-visible control must perform a real action or be clearly disabled with an honest explanation. Never invent data, API responses, diagnostic capability, or success states.
- Keep diagnostic operations read-only unless a separately reviewed, explicit safety design authorizes otherwise. Never claim OEM verification or live vehicle compatibility without evidence.
- Respect least privilege, tenant isolation, consent, secure credential storage, and no secrets in source, logs, or client bundles.

## Required UI workflow

1. Inspect the actual target flow, current tokens, existing components, and user-facing copy.
2. Define the visual direction and the complete screen/state scope before changing styles or markup.
3. Reuse existing tokens and components; record intentional deviations.
4. Implement small, focused changes in the existing stack.
5. Run the project checks and Playwright Chromium E2E. Check desktop and a 360px mobile viewport, RTL and LTR, light and dark themes, keyboard focus, touch targets, overflow, and console errors.
6. Review actual browser screenshots after the change. A successful build alone is not visual QA.
7. Report exact files, commands, results, screenshot evidence, and remaining risks. Never claim a screenshot was captured if it was not.

## GitHub workflow

- Work on the active feature branch and build commits on the latest observed branch head/tree.
- Use expected-SHA protection for branch updates; never force-push.
- Keep PR #12 open and unmerged unless the repository owner explicitly requests a merge.
- Group related changes into coherent commits; verify CI after each commit.
