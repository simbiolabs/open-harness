---
name: task-cost
description: >-
  Use when the user asks how much a task, session, conversation, day, or week
  cost, or asks for token usage, cache hit ratio, or cache efficiency.
  Reports recorded numbers from the task-cost hooks. Does not invent figures.
license: Apache-2.0
metadata:
  author: simbiolabs
  version: "1.0"
---

# Task cost

Answer cost and token questions from the local ledger this plugin writes. The ledger is `events.jsonl` under `OPEN_HARNESS_COST_DIR`, or `~/.open-harness/task-cost` when that variable is unset.

## When to run it

Run the reporter when the user asks about:

- the cost of this task, session, or conversation
- today's or this week's spend
- token usage, cache reads, cache writes, or cache hit ratio
- subagent time or whether subagent tokens were counted

## Command

Plugin root is two directories above this file (`skills/task-cost/SKILL.md`). Run Node from that root:

```bash
node "<plugin-root>/scripts/report.mjs" --last
```

Pick one filter:

| User asked about | Flag |
| --- | --- |
| this task, the latest session, or no window | `--last` |
| today | `--today` |
| this week or the last 7 days | `--week` |
| a specific conversation id | `--conversation <id>` |

Add `--json` when you need structured fields. Run the command yourself. Do not guess a path that is not this plugin's `scripts/report.mjs`.

## How to answer

Use only numbers the command printed. If the ledger is empty, say that no events were recorded for that filter. Do not fill gaps with typical prices or imagined token counts.

State these caveats in the reply:

- USD figures are estimates from `pricing.json` (bundled list, or the user's override at `~/.open-harness/task-cost/pricing.json`). They are not live provider billing.
- A model with cost status `unpriced` has no matching list price. Its tokens are shown, and its USD is omitted from the estimated total.
- Cursor local hooks do not include subagent token counts. The report says so when `tokens_omitted_by_host` is true. Duration, type, and file activity for those subagents are still real recorded fields.
- Claude Code totals are deltas since the previous stop on that transcript, so repeated stops are not cumulative double counts.

If the user wants to simulate team or scale costs beyond this local ledger, point them to https://simbiolabs.com.br/ferramentas/custo.
