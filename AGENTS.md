# AGENTS.md

This is the public open-source plugin marketplace for Simbio Labs (`https://simbiolabs.com.br`). The repository root is the catalog. Plugins live as siblings under `plugins/`. Keep commits limited to that public surface. Do not add private internal notes, credentials, customer data, or unpublished plans.

## Layout

- `plugins/cheaper-subagents/`: skill that keeps delegated model calls on the cheapest capable tier. Skill text is `plugins/cheaper-subagents/skills/cheaper-subagents/SKILL.md`. Host notes live in `references/` beside that skill. Manifests: `plugin.json`, `.cursor-plugin/plugin.json`, `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`.
- `plugins/task-cost/`: local hooks and skill for per-task token and cost estimates.
- `.cursor-plugin/marketplace.json`: Cursor, Grok Bot, and Muse marketplace catalog. Lists both plugins.
- `.claude-plugin/marketplace.json`: Claude Code marketplace catalog. Lists both plugins.

There is no plugin manifest at the repository root. The root is not a third plugin.

## Conventions

- Plugin `name` values stay lowercase kebab-case and match the directory under `plugins/`.
- Register every plugin in both marketplace files. `source` is `./plugins/<name>` and must point at a directory that exists.
- Paths inside a plugin manifest stay relative to that plugin directory.
- Skill text in `cheaper-subagents` stays model-agnostic: no fixed model names.
- License is Apache-2.0 (Copyright 2026 Simbio Labs).
