# Simbio Open Harness

Open-source plugin marketplace by [Simbio Labs](https://simbiolabs.com.br). Companion site: [naturalintelligence.rocks](https://naturalintelligence.rocks).

`simbiolabs/open-harness` is the marketplace catalog. It is not a plugin by itself. The two plugins live as siblings:

| Plugin | Path |
| --- | --- |
| `cheaper-subagents` | [`plugins/cheaper-subagents`](plugins/cheaper-subagents) |
| `task-cost` | [`plugins/task-cost`](plugins/task-cost) |

Marketplace catalogs:

- Cursor, Grok Bot, and Muse: [`.cursor-plugin/marketplace.json`](.cursor-plugin/marketplace.json)
- Claude Code: [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)

## Plugins

### cheaper-subagents

When spawning any subagent, worker, cloud agent, or delegated model call, pass the cheapest model tier that can do that task, then end the reply with every launch, its role, and the exact model and parameters. The skill and its host notes do not name a fixed model. See [plugins/cheaper-subagents/README.md](plugins/cheaper-subagents/README.md).

### task-cost

`plugins/task-cost` records per-task token usage, cache hit ratio, subagent activity, and estimated USD spend with local hooks for Cursor and Claude Code. The `task-cost` skill runs `plugins/task-cost/scripts/report.mjs` (`--last`, `--today`, `--week`, or `--conversation <id>`). Prices come from `plugins/task-cost/pricing.json` and are list estimates, not live billing. Cursor local hooks do not include subagent token counts. See [plugins/task-cost/README.md](plugins/task-cost/README.md).

## Install

### Cursor Public Marketplace

After this repository is published, install either plugin from the [Cursor Marketplace](https://cursor.com/marketplace). The catalog is `.cursor-plugin/marketplace.json`. Plugin ids are `cheaper-subagents` and `task-cost`.

Publish or update the listing from the [marketplace publish flow](https://cursor.com/marketplace/publish). Point it at this repository. The root is the marketplace. Each plugin manifest lives inside its own directory (`plugins/<name>/.cursor-plugin/plugin.json`).

### Cursor Team Marketplace

Team and Enterprise admins can import this repository as a private marketplace:

1. Open the Cursor Dashboard, then **Plugins & MCPs**.
2. Choose **Add Marketplace**, then **Import from Repo**.
3. Paste `https://github.com/simbiolabs/open-harness`.
4. Enable **Auto Refresh** so pushes to the tracked branch re-index `.cursor-plugin/marketplace.json`.
5. Enable `cheaper-subagents` and `task-cost`. Their sources are `./plugins/cheaper-subagents` and `./plugins/task-cost`.

### CLI

Install one plugin's skills from the path inside this repo:

```bash
npx skills add simbiolabs/open-harness/plugins/cheaper-subagents
npx skills add simbiolabs/open-harness/plugins/task-cost
```

### Local symlink

From a checkout of this repository:

```bash
mkdir -p ~/.cursor/plugins/local
ln -s "$(pwd)/plugins/cheaper-subagents" ~/.cursor/plugins/local/cheaper-subagents
ln -s "$(pwd)/plugins/task-cost" ~/.cursor/plugins/local/task-cost
```

Restart the client so it loads both directories under `~/.cursor/plugins/local`.

### Claude Code and Codex

Add this repository as a marketplace. Claude Code reads `.claude-plugin/marketplace.json`, which lists both plugins. Each plugin also has its own manifest:

- `plugins/cheaper-subagents/.claude-plugin/plugin.json` and `plugins/cheaper-subagents/.codex-plugin/plugin.json` load `./skills`.
- `plugins/task-cost/.claude-plugin/plugin.json` loads `./skills` and `./hooks/claude-hooks.json`.

## License

Apache License 2.0. Copyright 2026 Simbio Labs. See [LICENSE](LICENSE).
