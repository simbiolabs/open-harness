# cheaper-subagents

Skill for [Cursor](https://cursor.com), Claude Code, Codex, Muse, and Grok Bot. When you spawn a subagent, worker, cloud agent, or other delegated model call, pass the cheapest model tier that can finish that task, then end the reply with every launch, its role, and the exact model and parameters.

The skill text and `references/` stay model-agnostic. They tell the agent to read the host's allowed model list and pick the cheapest capable slug. They do not name a fixed model.

Host-specific parameter names live in `skills/cheaper-subagents/references/`:

| Host | File |
| --- | --- |
| Cursor | `references/cursor.md` |
| Claude Code | `references/claude-code.md` |
| Codex | `references/codex.md` |
| Muse and Grok Bot | `references/grok-bot.md` |

## Install

This plugin ships inside the [simbiolabs/open-harness](https://github.com/simbiolabs/open-harness) marketplace. Install steps for the marketplace (Cursor Team Marketplace, Public Marketplace, CLI, and a local symlink) are in the [repository README](../../README.md).

To load only this plugin from a local checkout:

```bash
mkdir -p ~/.cursor/plugins/local
ln -s "$(pwd)" ~/.cursor/plugins/local/cheaper-subagents
```

Run that from `plugins/cheaper-subagents`. Restart the client so it loads `~/.cursor/plugins/local/cheaper-subagents`.

## License

Apache License 2.0. Copyright 2026 Simbio Labs.
