# SJ Maintenance design system (1.5.0)

Audience: car owners on a phone first, workshop staff on a phone or desktop. Language: Persian (RTL) first.
Concept: a dark, industrial garage console with a silver "metal" primary action and one red accent.
The one memorable element is the hero with the car silhouette; everything else stays quiet.

## Tokens (`app/styles.css`)

| Role | Dark | Light |
|---|---|---|
| Background | `#07080a` | `#eef0f3` |
| Surface | `#111317` | `#ffffff` |
| Text | `#f3f4f6` | `#101216` |
| Muted text | `#9aa1ad` | `#5d6572` |
| Accent / alert (graphics) | `#e3202f` | `#c9121f` |
| Alert (text) | `#ff6b76` | `#c9121f` |
| Success / warning (light text-safe) | `#3ecf8e` / `#f0b429` | `#0b7a4f` / `#8a5a00` |

Type: Vazirmatn (bundled, OFL). Scale 12 / 14 / 16 / 20 / 28 / 40 px; body line height 1.5.
Spacing: 4 px base unit. Radius varies by importance: metrics 14, items 16, panels 20, hero 26.

## Rules the test suite enforces (`tests/e2e/smoke.mjs`)

- Text is at least 12 px and meets WCAG AA contrast (4.5:1, 3:1 for large text) in both themes.
- Buttons, links, fields and chips are at least 44 x 44 px.
- Every form field has a label or `aria-label`.
- No page scrolls sideways at 360, 390, 768 or 1440 px.
- Focus is always visible (2 px red ring); animations stop under `prefers-reduced-motion`.

CI stores desktop and mobile dashboard screenshots as visual evidence. Not covered by automated checks: text over gradient backgrounds (hero) still needs manual review, and English mode translates only part of the interface.
