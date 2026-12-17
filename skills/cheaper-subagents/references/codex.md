# Codex

Applies to `spawn_agent` (Codex subagents).

## Parameters

Pass `model` and `reasoning_effort` on every spawn. Do not inherit the parent session's model.

```yaml
model: <cheapest-capable-model>
reasoning_effort: low
```

1. Read the model list this Codex build accepts for `spawn_agent`.
2. Pass the cheapest capable slug. Lookup, exploration, formatting, and narrow edits stay on that tier.
3. Set `reasoning_effort` to the lowest value that build supports and that can finish the task (usually `low`).
4. Step up one effort step, or one model tier, only when the task needs heavier judgment (architecture, security, billing, migrations) and the cheaper setting cannot finish it. Do not raise effort to compensate for a vague prompt. Narrow the task instead.
5. Do not omit either field. The parent session's model is not a choice.

## Report

```
Subagents:
- spawn_agent (explore): <cheapest-capable-model> reasoning_effort=low - map the skill loader
```

One row per spawn. Repeat the exact `model` and `reasoning_effort` you sent.
