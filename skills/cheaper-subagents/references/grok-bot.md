# Muse and Grok Bot

Applies to `Subagent` and `CloudAgent` when the assistant is Muse or Grok Bot. Cloud agents follow the same cheap-model rule as local subagents.

## Model

Pass `model` and `model_params` on every `Subagent` and every `CloudAgent`. The default cheap call is:

```yaml
model: grok-4.7
model_params:
  reasoning_effort: low
  context: 256k
  fast: false
```

Use that set for lookup, exploration, formatting, and narrow edits. Raise `reasoning_effort` to `medium` only when the task needs it. Do not set `fast: true` unless the user asked for speed. Do not omit `model` or `model_params`: the host default is a larger, faster configuration.

`context: 256k` is the cheap window. Pass a larger window only when the inputs do not fit.

## Report

Local subagents and cloud agents share one block. A cloud agent row includes the environment tag: the environment name the launch actually used, or `unspecified` when the call had no environment field.

```
Subagents:
- Subagent (explore): grok-4.7 reasoning_effort=low context=256k fast=false — find the scanner
- CloudAgent (docs): grok-4.7 reasoning_effort=low context=256k fast=false env=all-simbio-repos — add the skill
```

`env=` is the environment tag, not a secret. One row per launch, including cloud agents that are still running. If a follow-up changes model or params, add a new row for that call.
