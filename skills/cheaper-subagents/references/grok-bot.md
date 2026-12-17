# Muse and Grok Bot

Applies to `Subagent` and `CloudAgent` when the assistant is Muse or Grok Bot. Cloud agents follow the same cheap-model rule as local subagents.

## Parameters

Pass `model` and `model_params` on every `Subagent` and every `CloudAgent`:

```yaml
model: <cheapest-capable-model>
model_params:
  reasoning_effort: low
  context: <smallest-context>
  fast: false
```

1. Read the allowed model list for that call. Pass the cheapest capable slug. Lookup, exploration, formatting, and narrow edits stay on that tier.
2. Set `reasoning_effort` to the lowest value that can finish the task (usually `low`). Step up one step only for heavier judgment (architecture, security, billing, migrations).
3. Set `context` to the smallest window that fits the inputs. `<smallest-context>` is that size, not a fixed default.
4. Set `fast: false` unless the user explicitly asked for speed over cost.
5. Do not omit `model` or `model_params`. The host default is a larger, faster configuration, and that default is not allowed.

## Report

Local subagents and cloud agents share one block. A cloud agent row includes the environment tag: the environment name the launch actually used, or `unspecified` when the call had no environment field.

```
Subagents:
- Subagent (explore): <cheapest-capable-model> reasoning_effort=low context=<smallest-context> fast=false - find the scanner
- CloudAgent (docs): <cheapest-capable-model> reasoning_effort=low context=<smallest-context> fast=false env=<environment-or-unspecified> - add the skill
```

`env=` is the environment tag, not a secret. One row per launch, including cloud agents that are still running. If a follow-up changes model or params, add a new row for that call. Print the values you sent.
