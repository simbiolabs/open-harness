# Codex

Applies to `spawn_agent` (Codex subagents).

## Model

Pass the cheap model and a low reasoning effort on every spawn. Do not inherit the parent session's model.

```yaml
model: gpt-5.4-mini
reasoning_effort: low
```

`gpt-5.4-mini` with `reasoning_effort: low` is the default cheap tier. Use it for lookup, exploration, and narrow edits.

Step up only the effort, to `medium`, when the task needs more judgment and the mini model is still capable. Move to a larger model only when mini cannot use the required tools or context. Never raise effort to `high` or `xhigh` to compensate for a vague prompt; narrow the task instead.

If the installed Codex build uses different cheap slugs, pass the cheapest slug that build lists, and still pass `reasoning_effort: low` unless the task cannot finish there.

## Report

```
Subagents:
- spawn_agent (explore): gpt-5.4-mini reasoning_effort=low — map the skill loader
```

One row per spawn. Repeat the exact `model` and `reasoning_effort` you sent.
