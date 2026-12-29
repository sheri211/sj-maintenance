# SJ Maintenance Product Design System 3.0

## Product intent
A premium automotive ownership and workshop workspace. The interface should feel like a precise technical instrument: calm, structured, legible and trustworthy. It is not a marketing dashboard and must not invent vehicle-health scores, telemetry, online states or performance metrics.

## Information architecture
- Primary destinations: Overview, Vehicles, Maintenance, Diagnostics and SJ Assistant.
- Secondary groups: Maintenance tools; Workshop & business; Technical data & sources; Account & data.
- Dashboard order: product context and primary actions, actionable insights derived from saved records, factual record counts, then recent activity.
- Technical pages prioritize source provenance, applicability limits, units, and evidence over decorative presentation.
- Ownership expenses remain separate from workshop invoices to avoid double counting.

## Visual language
- Palette: graphite and neutral surfaces, cool silver for primary actions, restrained red for active navigation and warnings, green/amber/blue only for semantic status.
- Typography: bundled Vazirmatn for Persian, system sans for Latin; clear heading scale and tabular numerals for money, odometer and measurements.
- Geometry: compact 8–12px radii, thin neutral borders, low-elevation surfaces, no glow-heavy nested cards.
- Layout: persistent desktop navigation, compact utility bar, readable content column; off-canvas navigation and fixed five-item bottom bar on mobile.
- Prefer open lists and tables for records. Use panels only when they establish a meaningful grouping.

## Interaction and accessibility
- Preserve existing IDs, data attributes, JS hooks and data behavior.
- Keyboard focus must remain visible; controls have at least 44px interaction height.
- Forms keep explicit labels, clear validation, stable focus and readable error states.
- Honor reduced motion; prevent horizontal page overflow at 360px. Data tables may scroll within their own wrapper.
- Support Persian RTL and English LTR, dark and light themes. Arabic is not a supported locale.
- Never imply a real vehicle diagnostic capability or data verification state unless the underlying connector, protocol and evidence establish it.

## Responsive behavior
- Desktop: 264px navigation rail, 68px utility bar, centered content up to 1480px.
- Tablet/mobile: drawer navigation below 900px; five-destination bottom navigation; forms collapse to one column below 600px.
- Keep important actions reachable and avoid fixed overlays obscuring form controls or page content.

## Implementation and verification
The current app is vanilla HTML/CSS/JavaScript with Android and Electron shells. Do not migrate frameworks without an architecture decision. The design layer overrides legacy visual declarations while preserving application selectors and behavior. Required validation: quality gate, PWA build, APK build, Playwright Chromium flows, RTL/LTR, dark/light, 360px/desktop, keyboard focus, overflow and browser-console checks. A successful build alone is not visual sign-off.


## Bilingual runtime localization

- Static interface copy is translated through `app/sj-i18n.js`; the translation layer must be included in every packaged web asset set via `scripts/prepare_web_assets.py`.
- Elements with explicit `data-fa` / `data-en` labels remain the source of truth. The runtime translator applies them in both directions and translates other authored Persian text nodes, placeholders, titles and accessible labels.
- User-entered content, vehicle names, diagnostic responses and technical identifiers are not machine-translated. This avoids changing customer data or altering the meaning of source-backed technical content.
- New static UI copy must receive an English translation. Both directions must be tested after dynamic rendering.


### Mobile header and English workflow coverage

- The compact mobile header hides the redundant active-vehicle caption while preserving the selector and page title.
- Database readiness, workshop labels/status filters, assistant starter prompts and long technical/legal explanations must be localized in English; user-entered names and source-provided technical content remain unchanged.
- Playwright checks that the mobile page title is not clipped and verifies English copy in dashboard, workshop and assistant workflows.
