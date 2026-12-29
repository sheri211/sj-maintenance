# SJ Maintenance design system (2.0)

Audience: vehicle owners first, workshop teams second. Persian-first RTL with English LTR parity. Arabic is not a supported locale.

## Product direction
A premium, calm automotive workspace rather than a glossy concept dashboard. The interface prioritizes task clarity, vehicle context, legible records and trustworthy system states. Use graphite, neutral surfaces and silver actions; reserve red for focused emphasis and actual alerts.

## Tokens
The source of truth is the 2.0 token layer at the end of `app/styles.css`. Dark and light themes must both remain supported. Typography uses bundled Vazirmatn for Persian and a native system sans-serif fallback for Latin text. Use tabular numerals for costs, odometer values and counts.

## Layout
- Desktop: persistent right-side navigation in RTL, compact top bar, centered content column with a 1440px maximum.
- Mobile: off-canvas navigation and fixed five-destination bottom navigation; forms collapse to one column.
- Dashboard: one concise hero, real metrics derived from stored data, then recent activity. Do not invent charts, statuses or counts.
- Data-heavy pages: favor readable tables, lists and clear filters over repeated decorative cards.
- Forms: explicit labels, clear validation, 46px controls and consistent spacing.

## Interaction and accessibility
- Maintain visible keyboard focus, semantic labels, 44px minimum touch targets, WCAG AA text contrast, reduced-motion support and no horizontal overflow at 360px.
- Preserve all existing element IDs, data attributes and JS selectors; styling must not break application behavior.
- Provide honest empty, loading, offline, error and permission states.
- Test Persian RTL and English LTR, dark and light themes, desktop and 360px mobile.

## Implementation note
The 2.0 layer is intentionally appended after legacy component rules to preserve the existing vanilla HTML/CSS/JavaScript architecture and its tested selectors. Consolidation of older duplicate rules should happen only after browser regression tests and is a separate maintenance task.
