# Claude Code

Applies to the `Agent` tool (subagents spawned from Claude Code).

## Model

Pass `model` on every `Agent` call. The cheapest capable tier is:

```yaml
model: haiku
```

Use `haiku` for lookup, exploration, formatting, and narrow edits. Step up to `sonnet` only when the task needs a larger judgment call (security, billing, schema, concurrency). Do not pass `opus` unless the user named it for that task.

If this Claude Code build accepts an alias such as `haiku` and also a dated id, pass the alias `haiku` so the host resolves the current cheap tier.

Omitting `model` lets Claude Code inherit the parent, which is often a flagship. Pass the field anyway.

## Report

```
Subagents:
- Agent (explore): haiku — list skill directories
```

One row per `Agent` call. Include the `subagent_type` when you set one.
