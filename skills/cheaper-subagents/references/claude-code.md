# Claude Code

Applies to the `Agent` tool (subagents spawned from Claude Code).

## Parameters

Pass `model` on every `Agent` call:

```yaml
model: <cheapest-capable-model>
```

1. Read the model list this Claude Code build accepts for `Agent`.
2. Pass the cheapest capable slug for the task. Lookup, exploration, formatting, and narrow edits stay on that tier.
3. Step up one tier only when the task needs heavier judgment (architecture, security, billing, migrations), and only for that call.
4. If the same tier is listed both as a short alias and as a dated id, pass the alias so the host resolves the current cheap tier.
5. Do not omit `model`. Omitting it lets Claude Code inherit the parent, which is often a flagship.

## Report

```
Subagents:
- Agent (explore): <cheapest-capable-model> - list skill directories
```

One row per `Agent` call. Include the `subagent_type` when you set one. Print the `model` value you sent.
