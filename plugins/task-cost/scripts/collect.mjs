#!/usr/bin/env node
// Records one task-cost event from a Cursor or Claude Code hook payload.
// Never throws into the host: malformed input exits 0 and prints {}.

import fs from "node:fs";
import path from "node:path";
import {
  appendEvent,
  cursorUncached,
  nowMs,
  numOrNull,
  priceRow,
  readJsonFile,
  rollupCost,
  sleep,
  storageDir,
  withLock,
  writeJsonFile,
} from "./cost-lib.mjs";

function emitOk() {
  process.stdout.write("{}\n");
}

function readStdin() {
  return new Promise((resolve) => {
    const chunks = [];
    if (process.stdin.isTTY) {
      resolve("");
      return;
    }
    process.stdin.on("data", (chunk) => chunks.push(chunk));
    process.stdin.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    process.stdin.on("error", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function parsePayload(text) {
  if (text == null || String(text).trim() === "") return {};
  const value = JSON.parse(String(text));
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("payload must be an object");
  }
  return value;
}

function markersPath(dir) {
  return path.join(dir, "turns.json");
}

function rememberStart(dir, generationId) {
  if (!generationId) return;
  withLock(dir, () => {
    const file = markersPath(dir);
    const store = readJsonFile(file, { markers: {} });
    if (!store.markers || typeof store.markers !== "object") store.markers = {};
    store.markers[generationId] = nowMs();
    writeJsonFile(file, store);
  });
}

function takeDuration(dir, generationId) {
  if (!generationId) return null;
  return withLock(dir, () => {
    const file = markersPath(dir);
    const store = readJsonFile(file, { markers: {} });
    const started = store.markers?.[generationId];
    if (typeof started !== "number") return null;
    delete store.markers[generationId];
    writeJsonFile(file, store);
    return Math.max(0, nowMs() - started);
  });
}

function cursorStopEvent(payload, dir) {
  const generationId = payload.generation_id ?? null;
  const inputTokens = numOrNull(payload.input_tokens);
  const cacheRead = numOrNull(payload.cache_read_tokens);
  const cacheWrite = numOrNull(payload.cache_write_tokens);
  const outputTokens = numOrNull(payload.output_tokens);
  const model = payload.model_id || payload.model || null;
  const row = priceRow(model, {
    model_id: payload.model_id ?? null,
    model_params: payload.model_params ?? null,
    input_tokens: inputTokens,
    uncached_input_tokens: cursorUncached(inputTokens, cacheRead, cacheWrite),
    cache_read_tokens: cacheRead,
    cache_write_tokens: cacheWrite,
    output_tokens: outputTokens,
  });
  const totals = rollupCost([row]);
  return {
    ts: new Date(nowMs()).toISOString(),
    host: "cursor",
    event: "stop",
    conversation_id: payload.conversation_id ?? null,
    generation_id: generationId,
    status: payload.status ?? null,
    loop_count: numOrNull(payload.loop_count),
    duration_ms: takeDuration(dir, generationId),
    tokens_available: true,
    model_breakdown: [row],
    ...totals,
  };
}

function cursorSubagentEvent(payload) {
  return {
    ts: new Date(nowMs()).toISOString(),
    host: "cursor",
    event: "subagent_stop",
    conversation_id: payload.conversation_id || payload.parent_conversation_id || null,
    generation_id: payload.generation_id ?? null,
    subagent_id: payload.subagent_id ?? payload.agent_id ?? null,
    subagent_type: payload.subagent_type ?? payload.agent_type ?? null,
    model: payload.model || payload.subagent_model || null,
    status: payload.status ?? null,
    duration_ms: numOrNull(payload.duration_ms),
    message_count: numOrNull(payload.message_count),
    tool_call_count: numOrNull(payload.tool_call_count),
    modified_files: Array.isArray(payload.modified_files) ? payload.modified_files : [],
    tokens_available: false,
    model_breakdown: [],
    cost_usd: null,
    cost_status: "no_tokens",
  };
}

function messageKey(entry) {
  const message = entry.message && typeof entry.message === "object" ? entry.message : {};
  const id = message.id || entry.requestId || entry.request_id || entry.uuid || message.request_id;
  if (id != null && id !== "") return String(id);
  return `hash:${JSON.stringify(message.usage || entry.usage || null)}:${JSON.stringify(message.model || entry.model || null)}`;
}

function usageFromEntry(entry) {
  if (!entry || entry.type !== "assistant") return null;
  const usage = entry.message?.usage || entry.usage;
  if (!usage || typeof usage !== "object") return null;
  return usage;
}

function readTranscript(file) {
  const retries = Number(process.env.TASK_COST_RETRIES ?? 2);
  const waitMs = Number(process.env.TASK_COST_RETRY_MS ?? 150);
  let attempt = 0;
  for (;;) {
    try {
      if (fs.existsSync(file)) {
        const text = fs.readFileSync(file, "utf8");
        if (text.trim() !== "" || attempt >= retries) return text;
      }
    } catch {
      // flush lag or a torn read; retry below
    }
    if (attempt >= retries) return null;
    attempt += 1;
    sleep(waitMs);
  }
}

function watermarkPath(dir) {
  return path.join(dir, "watermarks.json");
}

function claudeRowsFromTranscript(dir, transcriptPath) {
  const text = readTranscript(transcriptPath);
  if (text == null) return { missing: true, rows: [] };
  return withLock(dir, () => {
    const file = watermarkPath(dir);
    const store = readJsonFile(file, { files: {} });
    if (!store.files || typeof store.files !== "object") store.files = {};
    const seen = new Set(store.files[transcriptPath]?.ids || []);
    const rows = [];
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      const usage = usageFromEntry(entry);
      if (!usage) continue;
      const key = messageKey(entry);
      if (seen.has(key)) continue;
      seen.add(key);
      const model = entry.message?.model || entry.model || null;
      rows.push(priceRow(model, {
        model_id: model,
        model_params: null,
        input_tokens: numOrNull(usage.input_tokens),
        uncached_input_tokens: numOrNull(usage.input_tokens),
        cache_read_tokens: numOrNull(usage.cache_read_input_tokens ?? usage.cache_read_tokens),
        cache_write_tokens: numOrNull(usage.cache_creation_input_tokens ?? usage.cache_write_tokens),
        output_tokens: numOrNull(usage.output_tokens),
      }));
    }
    store.files[transcriptPath] = { ids: [...seen] };
    writeJsonFile(file, store);
    return { missing: false, rows };
  });
}

function claudeEvent(payload, dir, kind) {
  const transcriptPath = kind === "subagent_stop"
    ? payload.agent_transcript_path
    : payload.transcript_path;
  const conversationId = payload.session_id || payload.conversation_id || null;
  if (!transcriptPath) {
    return {
      ts: new Date(nowMs()).toISOString(),
      host: "claude",
      event: kind,
      conversation_id: conversationId,
      generation_id: payload.generation_id ?? null,
      subagent_id: payload.agent_id ?? null,
      subagent_type: payload.agent_type ?? null,
      status: payload.status ?? null,
      duration_ms: numOrNull(payload.duration_ms),
      tokens_available: false,
      model_breakdown: [],
      cost_usd: null,
      cost_status: "no_tokens",
      transcript_status: "missing_path",
    };
  }
  const parsed = claudeRowsFromTranscript(dir, transcriptPath);
  if (parsed.missing) {
    return {
      ts: new Date(nowMs()).toISOString(),
      host: "claude",
      event: kind,
      conversation_id: conversationId,
      subagent_id: payload.agent_id ?? null,
      subagent_type: payload.agent_type ?? null,
      status: payload.status ?? null,
      duration_ms: numOrNull(payload.duration_ms),
      tokens_available: false,
      model_breakdown: [],
      cost_usd: null,
      cost_status: "no_tokens",
      transcript_path: transcriptPath,
      transcript_status: "unavailable",
    };
  }
  if (parsed.rows.length === 0) return null;
  const totals = rollupCost(parsed.rows);
  return {
    ts: new Date(nowMs()).toISOString(),
    host: "claude",
    event: kind,
    conversation_id: conversationId,
    subagent_id: kind === "subagent_stop" ? (payload.agent_id ?? null) : null,
    subagent_type: kind === "subagent_stop" ? (payload.agent_type ?? null) : null,
    status: payload.status ?? null,
    duration_ms: numOrNull(payload.duration_ms),
    message_count: parsed.rows.length,
    tokens_available: true,
    model_breakdown: parsed.rows,
    transcript_path: transcriptPath,
    transcript_status: "ok",
    ...totals,
  };
}

async function main() {
  const hostArg = process.argv[2] || "";
  const eventArg = process.argv[3] || "";
  const raw = await readStdin();
  if (!String(raw).trim()) {
    emitOk();
    return;
  }
  let payload;
  try {
    payload = parsePayload(raw);
  } catch {
    emitOk();
    return;
  }

  const host = (hostArg || payload.host || "").toLowerCase();
  const event = eventArg || payload.hook_event_name || "";
  const dir = storageDir();

  try {
    if (host === "cursor" && event === "beforeSubmitPrompt") {
      rememberStart(dir, payload.generation_id);
    } else if (host === "cursor" && event === "stop") {
      appendEvent(dir, cursorStopEvent(payload, dir));
    } else if (host === "cursor" && event === "subagentStop") {
      appendEvent(dir, cursorSubagentEvent(payload));
    } else if (host === "claude" && event === "Stop") {
      const record = claudeEvent(payload, dir, "stop");
      if (record) appendEvent(dir, record);
    } else if (host === "claude" && event === "SubagentStop") {
      const record = claudeEvent(payload, dir, "subagent_stop");
      if (record) appendEvent(dir, record);
    }
  } catch {
    // storage failures must not fail the host hook
  }
  emitOk();
}

main().catch(() => {
  emitOk();
});
