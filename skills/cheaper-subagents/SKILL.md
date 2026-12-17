---
name: cheaper-subagents
description: >-
  Use when spawning any subagent, worker, cloud agent, or delegated model
  call. Always pass the cheapest model tier that can do that task, and end
  the reply with every launch, its role, and the exact model and parameters.
license: Apache-2.0
metadata:
  author: simbiolabs
  version: "1.0"
---

# Cheaper subagents

A subagent is any model run you start besides your own turn: a typed helper, a worker, a cloud agent, or a delegated tool call. The host default is often a flagship model. That default is not allowed.

## Choose the model

Before the call, name the cheapest tier that can finish the task.

1. Read the host's allowed model list for that call. Use only a slug that list accepts.
2. Rank tiers by cost: smallest / fastest / lowest reasoning first, flagship last.
3. Pick the cheapest tier that still has the tools, context, and judgment the task needs. Exploration, lookup, formatting, and narrow edits stay on the cheapest tier. Architecture, security, billing, and migrations may step up one tier, and only for that call.
4. Pass the model on the call. Omitting it is a violation, because the host then picks its default.
5. Pass the cheap parameters the host supports: lowest reasoning effort that still solves the task, the smallest context window that fits the inputs, and fast mode off unless the user asked for speed over cost.
6. Do not retry a rejected slug with a more expensive model. Fix the slug or drop the unknown parameter and stay on the cheap tier.

If the host has no model parameter, say so in the launch report and do not pretend a default was a choice.

## Report every launch

The last block of the user-facing reply is the launch report. Nothing about the task comes after it. One row per launch, in launch order. If you launched none, the block is one line: `Subagents: none.`

```
Subagents:
- <role>: <model> <params> — <task in one line>
```

`<role>` is the helper type or a short job name. `<model>` is the slug you passed. `<params>` is every model parameter you passed (`reasoning_effort`, context window, fast on/off, and any other key). `<task>` is what you asked it to do, not its output.

Print what you sent. Do not invent effort, speed, or context the host did not accept.

Host-specific parameter names live in `references/` next to this file. Read only the file for the host you are running in. The rule above does not change per host.
