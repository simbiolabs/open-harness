import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function storageDir() {
  return process.env.OPEN_HARNESS_COST_DIR || path.join(os.homedir(), ".open-harness", "task-cost");
}

export function nowMs() {
  const raw = process.env.OPEN_HARNESS_COST_NOW_MS;
  if (raw != null && raw !== "") {
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  return Date.now();
}

export function numOrNull(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function round8(n) {
  return Math.round(n * 1e8) / 1e8;
}

function isRate(value) {
  return value && typeof value === "object" && !Array.isArray(value) && (
    "input_per_1m" in value ||
    "output_per_1m" in value ||
    "cache_read_per_1m" in value ||
    "cache_write_per_1m" in value
  );
}

function ratesFromDocument(doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return {};
  const source = doc.models && typeof doc.models === "object" ? doc.models : doc;
  const out = {};
  for (const [key, value] of Object.entries(source)) {
    if (key.startsWith("_") || key === "docs" || key === "models") continue;
    if (isRate(value)) out[key] = value;
  }
  return out;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

export function loadPricing() {
  const bundled = ratesFromDocument(readJson(path.join(PLUGIN_ROOT, "pricing.json")));
  const override = ratesFromDocument(readJson(path.join(storageDir(), "pricing.json")));
  return { ...bundled, ...override };
}

export function matchRate(model, table) {
  if (model == null || model === "") return null;
  const id = String(model).toLowerCase();
  const keys = Object.keys(table).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const k = key.toLowerCase();
    if (id === k) return table[key];
    if (id.startsWith(k)) {
      const next = id[k.length];
      if (next === "-" || next === "." || next === "/") return table[key];
    }
  }
  return null;
}

export function estimateCost(tokens, rate) {
  if (!rate) return { cost_usd: null, cost_status: "unpriced" };
  const parts = [
    [tokens.uncached_input_tokens, rate.input_per_1m],
    [tokens.output_tokens, rate.output_per_1m],
    [tokens.cache_read_tokens, rate.cache_read_per_1m],
    [tokens.cache_write_tokens, rate.cache_write_per_1m],
  ];
  let cost = 0;
  let any = false;
  for (const [count, price] of parts) {
    if (typeof count === "number" && typeof price === "number") {
      cost += (count / 1_000_000) * price;
      any = true;
    }
  }
  if (!any) return { cost_usd: null, cost_status: "no_tokens" };
  return { cost_usd: round8(cost), cost_status: "estimated" };
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function withLock(dir, fn) {
  ensureDir(dir);
  const lock = path.join(dir, ".lock");
  const start = Date.now();
  for (;;) {
    let fd;
    try {
      fd = fs.openSync(lock, "wx");
    } catch (error) {
      if (error && error.code !== "EEXIST") throw error;
      if (Date.now() - start > 2000) {
        try {
          fs.unlinkSync(lock);
        } catch {
          // another writer removed it
        }
      } else {
        const buf = new Int32Array(new SharedArrayBuffer(4));
        Atomics.wait(buf, 0, 0, 20);
      }
      continue;
    }
    try {
      return fn();
    } finally {
      fs.closeSync(fd);
      try {
        fs.unlinkSync(lock);
      } catch {
        // ignore
      }
    }
  }
}

export function readJsonFile(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

export function writeJsonFile(file, value) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value));
  fs.renameSync(tmp, file);
}

export function appendEvent(dir, event) {
  withLock(dir, () => {
    fs.appendFileSync(path.join(dir, "events.jsonl"), `${JSON.stringify(event)}\n`);
  });
}

export function readEvents(dir) {
  const file = path.join(dir, "events.jsonl");
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, "utf8");
  const events = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      events.push(JSON.parse(line));
    } catch {
      // skip a torn line
    }
  }
  return events;
}

export function cursorUncached(inputTokens, cacheRead, cacheWrite) {
  if (inputTokens == null) return null;
  return Math.max(0, inputTokens - (cacheRead ?? 0) - (cacheWrite ?? 0));
}

export function priceRow(model, tokens) {
  const rate = matchRate(model, loadPricing());
  const priced = estimateCost(tokens, rate);
  return {
    model: model ?? null,
    ...tokens,
    cost_usd: priced.cost_usd,
    cost_status: priced.cost_status,
  };
}

export function rollupCost(rows) {
  const statuses = rows.map((row) => row.cost_status);
  const numbers = rows.map((row) => row.cost_usd).filter((n) => typeof n === "number");
  let cost_status = "no_tokens";
  if (statuses.every((status) => status === "unpriced")) cost_status = "unpriced";
  else if (statuses.some((status) => status === "unpriced") && numbers.length) cost_status = "partial";
  else if (statuses.some((status) => status === "estimated")) cost_status = "estimated";
  else if (statuses.some((status) => status === "unpriced")) cost_status = "unpriced";
  const cost_usd = numbers.length ? round8(numbers.reduce((sum, n) => sum + n, 0)) : null;
  return { cost_usd, cost_status };
}

export function sleep(ms) {
  if (ms <= 0) return;
  const buf = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(buf, 0, 0, ms);
}
