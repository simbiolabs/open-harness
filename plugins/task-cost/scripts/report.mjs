#!/usr/bin/env node
// Summarize events.jsonl written by collect.mjs. Zero dependencies.

import { readEvents, round8, storageDir } from "./cost-lib.mjs";

function parseArgs(argv) {
  const opts = { mode: "last", json: false, conversation: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") opts.json = true;
    else if (arg === "--last") opts.mode = "last";
    else if (arg === "--today") opts.mode = "today";
    else if (arg === "--week") opts.mode = "week";
    else if (arg === "--conversation") {
      opts.mode = "conversation";
      opts.conversation = argv[i + 1];
      i += 1;
      if (!opts.conversation) throw new Error("--conversation needs an id");
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

function startOfLocalDay(ms) {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function selectEvents(events, opts, now) {
  if (opts.mode === "conversation") {
    return events.filter((event) => event.conversation_id === opts.conversation);
  }
  if (opts.mode === "today") {
    const start = startOfLocalDay(now);
    return events.filter((event) => Date.parse(event.ts) >= start);
  }
  if (opts.mode === "week") {
    const start = now - 7 * 24 * 60 * 60 * 1000;
    return events.filter((event) => Date.parse(event.ts) >= start);
  }
  let latest = null;
  for (const event of events) {
    if (!event.conversation_id) continue;
    const ts = Date.parse(event.ts);
    if (!latest || ts >= latest.ts) latest = { id: event.conversation_id, ts };
  }
  if (!latest) return [];
  return events.filter((event) => event.conversation_id === latest.id);
}

function addNum(current, value) {
  if (typeof value !== "number") return current;
  return (current ?? 0) + value;
}

function formatMs(ms) {
  if (typeof ms !== "number") return "n/a";
  if (ms < 1000) return `${ms}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds - minutes * 60);
  return `${minutes}m ${rest}s`;
}

function formatUsd(value) {
  if (typeof value !== "number") return "n/a";
  return `$${value.toFixed(6)}`;
}

function summarize(events) {
  const hosts = [...new Set(events.map((event) => event.host).filter(Boolean))];
  const conversations = [...new Set(events.map((event) => event.conversation_id).filter(Boolean))];
  const models = new Map();
  const tokens = {
    uncached_input_tokens: null,
    cache_read_tokens: null,
    cache_write_tokens: null,
    output_tokens: null,
  };
  let turnCount = 0;
  let turnDuration = null;
  let subagentCount = 0;
  let subagentDuration = null;
  const subagentTypes = {};
  let subagentTokensOmitted = false;
  let subagentTokensIncluded = false;
  const unpriced = new Set();
  let estimated = null;
  let anyPartial = false;

  for (const event of events) {
    const isSubagent = event.event === "subagent_stop";
    if (isSubagent) {
      subagentCount += 1;
      const type = event.subagent_type || "unknown";
      subagentTypes[type] = (subagentTypes[type] || 0) + 1;
      if (typeof event.duration_ms === "number") {
        subagentDuration = (subagentDuration ?? 0) + event.duration_ms;
      }
      if (event.tokens_available === false) subagentTokensOmitted = true;
      else if (event.tokens_available === true) subagentTokensIncluded = true;
    } else {
      turnCount += 1;
      if (typeof event.duration_ms === "number") {
        turnDuration = (turnDuration ?? 0) + event.duration_ms;
      }
    }

    if (isSubagent && event.tokens_available === false) continue;

    for (const row of event.model_breakdown || []) {
      const key = row.model || "unknown";
      if (!models.has(key)) {
        models.set(key, {
          model: key,
          uncached_input_tokens: null,
          cache_read_tokens: null,
          cache_write_tokens: null,
          output_tokens: null,
          cost_usd: null,
          cost_status: "no_tokens",
        });
      }
      const bucket = models.get(key);
      for (const field of ["uncached_input_tokens", "cache_read_tokens", "cache_write_tokens", "output_tokens"]) {
        bucket[field] = addNum(bucket[field], row[field]);
        tokens[field] = addNum(tokens[field], row[field]);
      }
      if (typeof row.cost_usd === "number") {
        bucket.cost_usd = round8((bucket.cost_usd ?? 0) + row.cost_usd);
        estimated = round8((estimated ?? 0) + row.cost_usd);
        bucket.cost_status = bucket.cost_status === "unpriced" ? "partial" : "estimated";
      }
      if (row.cost_status === "unpriced") {
        unpriced.add(key);
        bucket.cost_status = typeof bucket.cost_usd === "number" ? "partial" : "unpriced";
        anyPartial = true;
      }
    }
    if (event.cost_status === "partial") anyPartial = true;
  }

  const denom =
    (tokens.uncached_input_tokens ?? 0) +
    (tokens.cache_read_tokens ?? 0) +
    (tokens.cache_write_tokens ?? 0);
  const cacheHitRatio = denom > 0 && tokens.cache_read_tokens != null
    ? round8(tokens.cache_read_tokens / denom)
    : null;

  return {
    host: hosts.length === 1 ? hosts[0] : hosts.length > 1 ? "mixed" : null,
    conversation_id: conversations.length === 1 ? conversations[0] : conversations,
    turns: turnCount,
    duration_ms: turnDuration,
    models: [...models.values()],
    tokens,
    cache_hit_ratio: cacheHitRatio,
    subagents: {
      count: subagentCount,
      types: subagentTypes,
      duration_ms: subagentDuration,
      tokens_included: subagentTokensIncluded,
      tokens_omitted_by_host: subagentTokensOmitted,
    },
    estimated_usd: estimated,
    unpriced_models: [...unpriced],
    cost_status: unpriced.size && estimated != null ? "partial" : unpriced.size ? "unpriced" : estimated != null ? "estimated" : "no_tokens",
    partial: anyPartial,
    events: events.length,
  };
}

function ratioPct(ratio) {
  if (typeof ratio !== "number") return "n/a";
  return `${(ratio * 100).toFixed(1)}%`;
}

function printText(summary, opts) {
  const lines = [];
  const scope = opts.mode === "today"
    ? "today"
    : opts.mode === "week"
      ? "last 7 days"
      : opts.mode === "conversation"
        ? `conversation ${opts.conversation}`
        : "latest conversation";
  lines.push(`Task cost (${summary.host || "none"}) [${scope}]`);
  if (summary.events === 0) {
    lines.push("No task-cost events recorded for this filter.");
    lines.push("Estimates use plugins/task-cost/pricing.json or ~/.open-harness/task-cost/pricing.json. They are list prices, not live billing.");
    return lines.join("\n");
  }
  const conv = Array.isArray(summary.conversation_id)
    ? summary.conversation_id.join(", ")
    : (summary.conversation_id || "unknown");
  lines.push(`Conversation: ${conv}`);
  lines.push(`Turns: ${summary.turns}`);
  lines.push(`Duration: ${formatMs(summary.duration_ms)}`);
  lines.push("Models:");
  if (summary.models.length === 0) lines.push("  (none with token rows)");
  for (const model of summary.models) {
    const price = model.cost_status === "unpriced"
      ? "unpriced"
      : model.cost_status === "partial"
        ? `${formatUsd(model.cost_usd)} plus unpriced usage`
        : formatUsd(model.cost_usd);
    lines.push(
      `  ${model.model}: uncached ${model.uncached_input_tokens ?? "null"}, cache read ${model.cache_read_tokens ?? "null"}, cache write ${model.cache_write_tokens ?? "null"}, output ${model.output_tokens ?? "null"}, ${price}`,
    );
  }
  const t = summary.tokens;
  lines.push(
    `Tokens: uncached ${t.uncached_input_tokens ?? "null"} | cache read ${t.cache_read_tokens ?? "null"} | cache write ${t.cache_write_tokens ?? "null"} | output ${t.output_tokens ?? "null"}`,
  );
  lines.push(`Cache hit ratio: ${ratioPct(summary.cache_hit_ratio)}`);
  const types = Object.entries(summary.subagents.types).map(([name, count]) => `${name} x${count}`).join(", ");
  lines.push(
    `Subagents: ${summary.subagents.count}${types ? ` (${types})` : ""}, duration ${formatMs(summary.subagents.duration_ms)}`,
  );
  if (summary.subagents.tokens_omitted_by_host) {
    lines.push("Subagent token counts: omitted by this host. Cursor local hooks do not expose subagent token usage.");
  } else if (summary.subagents.count === 0) {
    lines.push("Subagent token counts: no subagent runs in this filter.");
  } else {
    lines.push("Subagent token counts: included in the totals above when the transcript reported usage.");
  }
  if (summary.cost_status === "unpriced") {
    lines.push(`Estimated spend: unpriced (${summary.unpriced_models.join(", ")})`);
  } else if (summary.cost_status === "partial") {
    lines.push(`Estimated spend: ${formatUsd(summary.estimated_usd)} (excludes unpriced: ${summary.unpriced_models.join(", ")})`);
  } else if (summary.cost_status === "no_tokens") {
    lines.push("Estimated spend: n/a (no token counts)");
  } else {
    lines.push(`Estimated spend: ${formatUsd(summary.estimated_usd)}`);
  }
  lines.push("Prices are optional list prices from pricing.json, not live billing.");
  return lines.join("\n");
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
    return;
  }
  if (opts.help) {
    process.stdout.write("Usage: node report.mjs [--last|--today|--week|--conversation <id>] [--json]\n");
    return;
  }
  const events = selectEvents(readEvents(storageDir()), opts, Date.now());
  const summary = summarize(events);
  if (opts.json) process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  else process.stdout.write(`${printText(summary, opts)}\n`);
}

main();
