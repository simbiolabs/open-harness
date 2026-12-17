import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scripts = path.dirname(fileURLToPath(import.meta.url));
const collect = path.join(scripts, "collect.mjs");
const report = path.join(scripts, "report.mjs");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "task-cost-"));
}

function run(script, args, { dir, input = "", now, extraEnv } = {}) {
  const env = { ...process.env, OPEN_HARNESS_COST_DIR: dir };
  delete env.TASK_COST_RETRY_MS;
  if (now != null) env.OPEN_HARNESS_COST_NOW_MS = String(now);
  else delete env.OPEN_HARNESS_COST_NOW_MS;
  if (extraEnv) Object.assign(env, extraEnv);
  const res = spawnSync(process.execPath, [script, ...args], {
    input,
    encoding: "utf8",
    env,
  });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  return res;
}

function readEvents(dir) {
  const file = path.join(dir, "events.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

test("empty and malformed hook input exits 0 without records", () => {
  const dir = tempDir();
  const empty = run(collect, ["cursor", "stop"], { dir, input: "   " });
  assert.equal(empty.stdout.trim(), "{}");
  assert.equal(fs.existsSync(path.join(dir, "events.jsonl")), false);

  const bad = run(collect, ["cursor", "stop"], { dir, input: "{" });
  assert.equal(bad.stdout.trim(), "{}");
  assert.equal(fs.existsSync(path.join(dir, "events.jsonl")), false);
});

test("cursor beforeSubmitPrompt and stop subtract cache tokens and compute duration", () => {
  const dir = tempDir();
  const start = Date.now() - 1500;
  const stopAt = start + 1500;
  run(collect, ["cursor", "beforeSubmitPrompt"], {
    dir,
    now: start,
    input: JSON.stringify({ conversation_id: "conv-priced", generation_id: "gen-1", prompt: "hi" }),
  });
  assert.equal(fs.existsSync(path.join(dir, "events.jsonl")), false);
  const marker = JSON.parse(fs.readFileSync(path.join(dir, "turns.json"), "utf8"));
  assert.equal(marker.markers["gen-1"], start);

  run(collect, ["cursor", "stop"], {
    dir,
    now: stopAt,
    input: JSON.stringify({
      conversation_id: "conv-priced",
      generation_id: "gen-1",
      model: "Claude Haiku",
      model_id: "claude-haiku-4-5",
      model_params: { reasoning_effort: "low" },
      status: "completed",
      loop_count: 1,
      input_tokens: 1000,
      output_tokens: 200,
      cache_read_tokens: 400,
      cache_write_tokens: 100,
    }),
  });

  const [event] = readEvents(dir);
  assert.equal(event.host, "cursor");
  assert.equal(event.event, "stop");
  assert.equal(event.conversation_id, "conv-priced");
  assert.equal(event.generation_id, "gen-1");
  assert.equal(event.status, "completed");
  assert.equal(event.loop_count, 1);
  assert.equal(event.duration_ms, 1500);
  const row = event.model_breakdown[0];
  assert.equal(row.model, "claude-haiku-4-5");
  assert.equal(row.input_tokens, 1000);
  assert.equal(row.cache_read_tokens, 400);
  assert.equal(row.cache_write_tokens, 100);
  assert.equal(row.output_tokens, 200);
  assert.equal(row.uncached_input_tokens, 500);
  assert.equal(row.model_params.reasoning_effort, "low");
  assert.equal(row.cost_status, "estimated");
  assert.equal(row.cost_usd, 0.001665);
  assert.equal(event.cost_usd, 0.001665);

  run(collect, ["cursor", "stop"], {
    dir,
    now: stopAt + 10,
    input: JSON.stringify({
      conversation_id: "conv-priced",
      generation_id: "gen-2",
      model_id: "claude-haiku-4-5",
      status: "completed",
      input_tokens: 10,
    }),
  });
  const second = readEvents(dir)[1];
  assert.equal(second.model_breakdown[0].uncached_input_tokens, 10);
  assert.equal(second.model_breakdown[0].output_tokens, null);
  assert.equal(second.model_breakdown[0].cache_read_tokens, null);
  assert.equal(second.model_breakdown[0].cache_write_tokens, null);
  assert.equal(second.duration_ms, null);
});

test("cursor subagentStop records activity without token counts", () => {
  const dir = tempDir();
  run(collect, ["cursor", "subagentStop"], {
    dir,
    input: JSON.stringify({
      conversation_id: "conv-sub",
      subagent_id: "sub-9",
      subagent_type: "explore",
      model: "composer-2.5",
      status: "completed",
      duration_ms: 45000,
      message_count: 12,
      tool_call_count: 8,
      modified_files: ["src/auth.ts"],
    }),
  });
  const [event] = readEvents(dir);
  assert.equal(event.event, "subagent_stop");
  assert.equal(event.conversation_id, "conv-sub");
  assert.equal(event.subagent_id, "sub-9");
  assert.equal(event.subagent_type, "explore");
  assert.equal(event.model, "composer-2.5");
  assert.equal(event.status, "completed");
  assert.equal(event.duration_ms, 45000);
  assert.equal(event.message_count, 12);
  assert.equal(event.tool_call_count, 8);
  assert.deepEqual(event.modified_files, ["src/auth.ts"]);
  assert.equal(event.tokens_available, false);
  assert.deepEqual(event.model_breakdown, []);
  assert.equal(event.cost_usd, null);
});

test("claude Stop and SubagentStop dedupe messages and watermark deltas", () => {
  const dir = tempDir();
  const transcript = path.join(dir, "session.jsonl");
  const subTranscript = path.join(dir, "agent.jsonl");
  const line = (id, input, output) => JSON.stringify({
    type: "assistant",
    message: {
      id,
      model: "claude-haiku-4-5",
      usage: {
        input_tokens: input,
        output_tokens: output,
        cache_read_input_tokens: id === "m1" ? 20 : 0,
        cache_creation_input_tokens: id === "m1" ? 10 : 0,
      },
    },
  });
  fs.writeFileSync(transcript, [
    line("m1", 100, 50),
    line("m1", 100, 50),
    JSON.stringify({ type: "user", message: { content: "hi" } }),
    JSON.stringify({ type: "assistant", message: { content: "no usage" } }),
    "",
  ].join("\n"));

  const payload = { session_id: "sess-1", transcript_path: transcript };
  run(collect, ["claude", "Stop"], { dir, input: JSON.stringify(payload), extraEnv: { TASK_COST_RETRY_MS: "0" } });
  let events = readEvents(dir);
  assert.equal(events.length, 1);
  assert.equal(events[0].event, "stop");
  assert.equal(events[0].conversation_id, "sess-1");
  assert.equal(events[0].message_count, 1);
  assert.equal(events[0].model_breakdown[0].uncached_input_tokens, 100);
  assert.equal(events[0].model_breakdown[0].cache_read_tokens, 20);
  assert.equal(events[0].model_breakdown[0].cache_write_tokens, 10);
  assert.equal(events[0].model_breakdown[0].output_tokens, 50);
  assert.equal(events[0].cost_usd, 0.0003645);
  assert.equal(events[0].tokens_available, true);

  run(collect, ["claude", "Stop"], { dir, input: JSON.stringify(payload), extraEnv: { TASK_COST_RETRY_MS: "0" } });
  assert.equal(readEvents(dir).length, 1);

  fs.appendFileSync(transcript, `${line("m2", 10, 5)}\n`);
  run(collect, ["claude", "Stop"], { dir, input: JSON.stringify(payload), extraEnv: { TASK_COST_RETRY_MS: "0" } });
  events = readEvents(dir);
  assert.equal(events.length, 2);
  assert.equal(events[1].message_count, 1);
  assert.equal(events[1].model_breakdown[0].uncached_input_tokens, 10);
  assert.equal(events[1].model_breakdown[0].output_tokens, 5);
  assert.equal(events[1].cost_usd, 0.000035);

  fs.writeFileSync(subTranscript, `${line("m1", 7, 3)}\n`);
  run(collect, ["claude", "SubagentStop"], {
    dir,
    extraEnv: { TASK_COST_RETRY_MS: "0" },
    input: JSON.stringify({
      session_id: "sess-1",
      agent_id: "agent-a",
      agent_type: "Explore",
      agent_transcript_path: subTranscript,
    }),
  });
  events = readEvents(dir);
  assert.equal(events.length, 3);
  assert.equal(events[2].event, "subagent_stop");
  assert.equal(events[2].subagent_id, "agent-a");
  assert.equal(events[2].subagent_type, "Explore");
  assert.equal(events[2].tokens_available, true);
  assert.equal(events[2].model_breakdown[0].uncached_input_tokens, 7);
  assert.equal(events[0].model_breakdown[0].uncached_input_tokens, 100);
});

test("report --last, --today, --json, and unpriced models", () => {
  const dir = tempDir();
  const earlier = Date.now() - 5000;
  const later = Date.now() - 1000;
  run(collect, ["cursor", "beforeSubmitPrompt"], {
    dir,
    now: earlier - 800,
    input: JSON.stringify({ conversation_id: "conv-old", generation_id: "old" }),
  });
  run(collect, ["cursor", "stop"], {
    dir,
    now: earlier,
    input: JSON.stringify({
      conversation_id: "conv-old",
      generation_id: "old",
      model_id: "claude-haiku-4-5",
      status: "completed",
      input_tokens: 1000,
      output_tokens: 200,
      cache_read_tokens: 400,
      cache_write_tokens: 100,
    }),
  });
  run(collect, ["cursor", "stop"], {
    dir,
    now: later,
    input: JSON.stringify({
      conversation_id: "conv-new",
      generation_id: "new",
      model_id: "mystery-model",
      status: "completed",
      input_tokens: 50,
      output_tokens: 10,
      cache_read_tokens: 0,
      cache_write_tokens: 0,
    }),
  });
  run(collect, ["cursor", "subagentStop"], {
    dir,
    now: later + 10,
    input: JSON.stringify({
      conversation_id: "conv-new",
      subagent_id: "s",
      subagent_type: "shell",
      status: "completed",
      duration_ms: 1200,
      message_count: 2,
      tool_call_count: 1,
      modified_files: [],
    }),
  });

  const last = run(report, ["--last", "--json"], { dir });
  const lastJson = JSON.parse(last.stdout);
  assert.equal(lastJson.conversation_id, "conv-new");
  assert.equal(lastJson.turns, 1);
  assert.equal(lastJson.subagents.count, 1);
  assert.equal(lastJson.subagents.tokens_omitted_by_host, true);
  assert.equal(lastJson.cost_status, "unpriced");
  assert.deepEqual(lastJson.unpriced_models, ["mystery-model"]);
  assert.equal(lastJson.estimated_usd, null);
  assert.equal(lastJson.tokens.uncached_input_tokens, 50);
  assert.match(last.stdout, /"host": "cursor"/);

  const text = run(report, ["--last"], { dir });
  assert.match(text.stdout, /unpriced/);
  assert.match(text.stdout, /Cursor local hooks do not expose subagent token usage/);
  assert.match(text.stdout, /conv-new/);

  const today = JSON.parse(run(report, ["--today", "--json"], { dir }).stdout);
  assert.equal(today.turns, 2);
  assert.equal(today.subagents.count, 1);
  assert.equal(today.tokens.uncached_input_tokens, 550);
  assert.equal(today.tokens.cache_read_tokens, 400);
  assert.equal(today.estimated_usd, 0.001665);
  assert.deepEqual(today.unpriced_models, ["mystery-model"]);
  assert.equal(today.cost_status, "partial");
  assert.equal(today.cache_hit_ratio, 0.38095238);
});
