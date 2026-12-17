# Simbio Open Harness

Open-source AI engineering harness skills and plugins by [Simbio Labs](https://simbiolabs.com.br). Companion site: [naturalintelligence.rocks](https://naturalintelligence.rocks).

`open-harness` is the public plugin repository for those skills. The first skill keeps delegated model calls on the cheapest tier that can finish the task, and it asks the agent to print every launch it made.

## Included skills

- `cheaper-subagents`: when spawning any subagent, worker, cloud agent, or delegated model call, pass the cheapest model tier that can do that task, then end the reply with every launch, its role, and the exact model and parameters.

## Plugins

### task-cost

`plugins/task-cost` records per-task token usage, cache hit ratio, subagent activity, and estimated USD spend with local hooks for Cursor and Claude Code. The `task-cost` skill runs `plugins/task-cost/scripts/report.mjs` (`--last`, `--today`, `--week`, or `--conversation <id>`). Prices come from `plugins/task-cost/pricing.json` and are list estimates, not live billing. Cursor local hooks do not include subagent token counts. See [plugins/task-cost/README.md](plugins/task-cost/README.md). Marketplace entries point at `plugins/task-cost` in `.cursor-plugin/marketplace.json` and `.claude-plugin/marketplace.json`.

## Install

### CLI

```bash
npx skills add simbiolabs/open-harness
```

That installs the skills in this repository, including `skills/cheaper-subagents`.

### Cursor, Grok Bot, and Muse

Submit or install from the [Cursor Marketplace](https://cursor.com/marketplace/publish). The marketplace manifest is `.cursor-plugin/plugin.json` (`name`: `open-harness`).

To test a local copy before publish:

```bash
mkdir -p ~/.cursor/plugins/local
ln -s "$(pwd)" ~/.cursor/plugins/local/open-harness
```

Restart the client so it loads `~/.cursor/plugins/local/open-harness`.

### Cursor Team Marketplace

Team and Enterprise admins can import this repository as a private marketplace:

1. Open the Cursor Dashboard, then **Plugins & MCPs**.
2. Choose **Add Marketplace**, then **Import from Repo**.
3. Paste `https://github.com/simbiolabs/open-harness`.
4. Enable **Auto Refresh** so pushes to the tracked branch re-index the manifest (`.cursor-plugin/marketplace.json`). The plugin entry name `open-harness` matches `.cursor-plugin/plugin.json`.

### Claude Code and Codex

- Claude Code: `.claude-plugin/plugin.json` loads `./skills`. `.claude-plugin/marketplace.json` registers this repo with source `.`.
- Codex: `.codex-plugin/plugin.json` loads `./skills`.

Add this repository as a local marketplace or plugin source in each host, using those manifests.

## License

Apache License 2.0. Copyright 2026 Simbio Labs. See [LICENSE](LICENSE).
