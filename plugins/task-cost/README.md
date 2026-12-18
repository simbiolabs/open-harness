# task-cost

Local hooks and a skill that record per-task token usage, cache hit ratio, subagent activity, and estimated USD spend for [Cursor](https://cursor.com) and [Claude Code](https://code.claude.com).

List prices live in [`pricing.json`](pricing.json). They are optional public list prices for local estimates. They are not invoices and they are not live billing. Override any key by writing the same JSON shape to `~/.open-harness/task-cost/pricing.json` (or `$OPEN_HARNESS_COST_DIR/pricing.json`).

Team and scale simulations: [simbiolabs.com.br/ferramentas/custo](https://simbiolabs.com.br/ferramentas/custo).

## What gets recorded

Storage directory: `$OPEN_HARNESS_COST_DIR` or `~/.open-harness/task-cost`.

| File | Role |
| --- | --- |
| `events.jsonl` | One JSON object per parent stop or subagent stop |
| `turns.json` | Cursor `generation_id` start markers used to compute `duration_ms` |
| `watermarks.json` | Claude Code transcript message ids already counted |
| `pricing.json` | Optional user price overrides |

Cursor `stop` stores `conversation_id`, `generation_id`, `model`, `model_id`, `model_params`, `status`, `loop_count`, and token fields. Cursor's `input_tokens` include cache read and cache write tokens, so the collector stores `uncached_input_tokens = max(0, input_tokens - cache_read_tokens - cache_write_tokens)`. Missing token fields stay `null`.

Cursor `subagentStop` stores id, type, model, status, duration, message count, tool calls, and modified files. `tokens_available` is `false` because Cursor local hooks do not expose subagent token counts.

Claude Code `Stop` and `SubagentStop` read `transcript_path` or `agent_transcript_path`, retry twice (150ms apart) if the JSONL file is not flushed yet, and sum `assistant` messages that carry `usage`. Message ids are deduped. A watermark keeps later stops in the same session to the new lines only. Claude usage `input_tokens` are treated as the uncached input count. Cache read and cache write come from `cache_read_input_tokens` and `cache_creation_input_tokens`.

## Report

```bash
node plugins/task-cost/scripts/report.mjs --last
node plugins/task-cost/scripts/report.mjs --today
node plugins/task-cost/scripts/report.mjs --week
node plugins/task-cost/scripts/report.mjs --conversation <id>
node plugins/task-cost/scripts/report.mjs --last --json
```

The skill `task-cost` tells the agent to run this reporter when you ask what a task, day, or week cost.

## Hooks

Cursor (`hooks/hooks.json`): `beforeSubmitPrompt`, `stop`, `subagentStop`.

Claude Code (`hooks/claude-hooks.json`): `Stop`, `SubagentStop`.

Both call `scripts/collect.mjs`. The script prints `{}` and exits 0, including on empty or malformed stdin, so a collector failure does not block the host.

## Tests

```bash
node --test plugins/task-cost/scripts/collect.test.mjs
```

## License

Apache License 2.0. Copyright 2026 Simbio Labs.
