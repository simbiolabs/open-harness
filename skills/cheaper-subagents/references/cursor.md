# Cursor

Applies to Cursor subagents and workers (`CreateAgent` and the same call under any earlier name).

## Model

Pass `model` on every launch. Use the cheapest slug the call's allowed list contains.

Prefer this order when the slug exists: `grok-4.7-low`, then `composer-2.5`, then a `medium` tier, then `high`. Do not use `xhigh`, `max`, or a `-fast` slug unless the parent turn is already on that slug or the user asked for it.

`grok-4.7-low` is the usual cheapest capable tier for lookup, exploration, and narrow edits. Fast is off when the slug has no `-fast` suffix. Do not append `-fast` or an effort word the catalog did not list.

If `model` is omitted, Cursor runs the coordinator's model, which is often the expensive parent. That is the failure this skill exists to stop.

## Report

```
Subagents:
- explore: grok-4.7-low — find the harness path classifier
```

One row per `CreateAgent` call. Include workers that run in the background; update the row if a later message changes their model.
