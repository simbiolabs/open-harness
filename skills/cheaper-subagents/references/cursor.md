# Cursor

Applies to Cursor subagents and workers (`CreateAgent` and the same call under any earlier name).

## Parameters

Pass `model` on every launch. The value is a slug from the allowed list on that call.

1. Read that list. Rank it by cost: smallest, lowest reasoning, and non-fast first. Flagship last.
2. Pass the cheapest slug that still has the tools, context, and judgment the task needs. Lookup, exploration, formatting, and narrow edits stay on that cheapest capable tier.
3. Step up one tier only when the task needs heavier judgment (architecture, security, billing, migrations), and only for that call.
4. Do not pass a `-fast` slug unless the user explicitly asked for speed over cost. Do not append `-fast` or an effort word the catalog did not list.
5. Do not omit `model`. If it is omitted, Cursor runs the coordinator's model, which is often the expensive parent.

## Report

```
Subagents:
- explore: <cheapest-capable-model> - find the harness path classifier
```

One row per `CreateAgent` call. `<cheapest-capable-model>` is the slug you passed. Include workers that run in the background. If a later message changes their model, update the row with the slug you sent.
