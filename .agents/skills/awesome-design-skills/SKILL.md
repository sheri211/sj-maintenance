---
name: awesome-design-skills
description: Discover and adapt curated design-system references without copying their branding or weakening SJ product usability.
---

# Awesome Design Skills / TypeUI references

Registry: https://github.com/bergside/awesome-design-skills
TypeUI: https://github.com/bergside/typeui
TypeUI documentation: https://www.typeui.sh/docs

## Selection for SJ Maintenance
Use the registry as a reference catalog, not as a brand template. The current direction is a restrained combination of:
- `minimal`: whitespace, clear typography, limited decoration and task focus.
- `premium`: precise spacing, polished component states and consistent hierarchy.

Adapt both to `docs/DESIGN_SYSTEM.md`. Do not import sample colors, fonts, brand language or components blindly. Keep Vazirmatn for Persian and the established graphite/silver/red tokens.

## TypeUI workflow
1. Browse candidate styles and explain why one suits the screen.
2. Compare contrast, RTL support, density, touch targets and keyboard behavior.
3. Reuse semantic tokens; do not generate one-off design tokens for a single screen.
4. Record the chosen reference slug and the specific adaptations.

## Optional Codex MCP integration
TypeUI MCP is not assumed to be installed or authenticated. Setup requires owner action:
```powershell
codex plugin marketplace add bergside/typeui --sparse .agents/plugins --ref main
codex plugin add typeui@bergside
```
MCP endpoint: `https://mcp.typeui.sh`. Follow the vendor's authentication and privacy prompts before enabling it.
