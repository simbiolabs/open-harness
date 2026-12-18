# AGENTS.md

This is the public open-source plugin repository for Simbio Labs (`https://simbiolabs.com.br`). It publishes harness skills and host manifests. Keep commits limited to that public surface. Do not add private internal notes, credentials, customer data, or unpublished plans.

## Layout

- `skills/`: one directory per skill, each with `SKILL.md`. Host-specific notes live in `references/` beside that skill.
- `plugin.json`: Agent Plugins open-standard manifest (`name`: `open-harness`).
- `.cursor-plugin/plugin.json`: Cursor, Grok Bot, and Muse marketplace manifest.
- `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`: Claude Code plugin and marketplace entry.
- `.codex-plugin/plugin.json`: Codex plugin manifest.

## Conventions

- The root plugin `name` stays `open-harness` (lowercase kebab-case) in the root manifests. Extra plugins live under `plugins/<name>/` and are registered in both marketplace files.
- Manifest paths stay relative to the repo root and must point at files or directories that exist.
- License is Apache-2.0 (Copyright 2026 Simbio Labs).
