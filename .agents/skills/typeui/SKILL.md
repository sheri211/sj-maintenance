---
name: typeui
description: Optional TypeUI MCP integration for curated design systems and UI prompts in Codex.
---

# TypeUI MCP integration

TypeUI offers curated design systems, prompts and layout variations through an MCP server.

- Codex setup: https://www.typeui.sh/docs/guides/codex
- Plugin repository: https://github.com/bergside/typeui
- MCP endpoint: `https://mcp.typeui.sh`

This integration is optional and is **not considered installed or authenticated** merely because this file exists. Do not claim to have called the MCP server unless a successful tool session exists.

Owner-driven installation:
```powershell
codex plugin marketplace add bergside/typeui --sparse .agents/plugins --ref main
codex plugin add typeui@bergside
```
Review vendor authentication, privacy and terms before connecting. For this project, adapt selected references to the SJ design tokens; never copy demo branding without review.
