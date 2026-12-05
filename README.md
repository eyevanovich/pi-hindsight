<p align="center">
  <img
    src="docs/assets/logos/pi-hindsight-logo-dark.webp"
    srcset="docs/assets/logos/pi-hindsight-logo-dark.webp 1x, docs/assets/logos/pi-hindsight-logo-dark@2x.webp 2x"
    width="320"
    alt="Pi Hindsight"
  />
</p>

# Pi Hindsight Extension

Persistent memory for [Pi](https://github.com/earendil-works/pi) backed by [Hindsight](https://hindsight.vectorize.io/).

This repository continues [luxus's original Pi Hindsight project](https://github.com/luxus/pi-hindsight), which is now archived. Report bugs and request features in the [fork's issue tracker](https://github.com/eyevanovich/pi-hindsight/issues).

Pi Hindsight recalls relevant project memory before model calls, retains structured session deltas after completed agent runs, and exposes explicit memory tools for direct retain/recall/reflect operations.

## Install

If you're switching to npm, remove your previous install first so Pi doesn't load both copies:

- Original npm package: `pi remove npm:@luxusai/pi-hindsight`
- GitHub install of this fork: `pi remove https://github.com/eyevanovich/pi-hindsight`

Install the maintained fork from npm:

```bash
pi install npm:@eyevanovich/pi-hindsight
```

To install from GitHub instead, run `pi install https://github.com/eyevanovich/pi-hindsight`.

For local checkout installs, see [Development](#development).

## Quick start

1. Start or choose a Hindsight server:
   - [Hindsight Cloud signup](https://ui.hindsight.vectorize.io/signup)
   - [Self-hosted Hindsight installation](https://hindsight.vectorize.io/developer/installation); use Hindsight's built-in llama.cpp/local-LLM option when you want a no-LLM-API-key private setup
   - **Embedded (no Docker):** Install [`@vectorize-io/hindsight-all`](https://github.com/vectorize-io/hindsight/tree/main/hindsight-all-npm) and use `HindsightServer` to start a local daemon programmatically. Requires `uv`/`uvx` and Python on the host.
2. Open Pi in your repo and run `/hindsight`.
3. Configure the Hindsight API URL. The default self-hosted URL is `http://localhost:8888`.
4. Choose the narrowest memory profile that fits the repo: **Project + User**, **Project Only**, **User Only**, or **Recall Only**.
5. Start coding. Recall happens before provider calls; retain happens after completed agent runs when the selected profile allows automatic retain.

See the [getting started guide](https://eyevanovich.github.io/pi-hindsight/start/getting-started/) for setup details. Upgrading from older path-bank installs: [Upgrading to domain banks](https://eyevanovich.github.io/pi-hindsight/guides/upgrading-to-domain-banks/).

## Safety defaults

- Project memory stays in a project bank by default.
- User memory is opt-in and explicitly configured.
- Recall injection is ephemeral; recalled memory is not written back into transcripts.
- Automatic retain redacts common secrets before writing memory.
- Exact document deletion requires exact bank ID, exact document ID, and `confirm: true`.

See [memory behavior](https://eyevanovich.github.io/pi-hindsight/concepts/memory-behavior/) and [session memory modes](https://eyevanovich.github.io/pi-hindsight/concepts/session-memory-modes/) for details.

## Documentation

The fork's [docs site](https://eyevanovich.github.io/pi-hindsight/) will be available after the first GitHub Pages deployment. Until then, browse the [docs source](https://github.com/eyevanovich/pi-hindsight/tree/main/docs-site/src/content/docs).

- [Start](https://eyevanovich.github.io/pi-hindsight/start/) — install and first setup
- [Concepts](https://eyevanovich.github.io/pi-hindsight/concepts/) — memory model, banks, queue, imports, safety
- [Guides](https://eyevanovich.github.io/pi-hindsight/guides/) — task workflows for setup, diagnostics, imports, recovery, and [domain-bank upgrades](https://eyevanovich.github.io/pi-hindsight/guides/upgrading-to-domain-banks/)
- [Reference](https://eyevanovich.github.io/pi-hindsight/reference/) — tools, commands, config, hooks, generated surface
- [Development](https://eyevanovich.github.io/pi-hindsight/development/) — contributor setup, checks, release, docs workflow

## Development

```bash
npm install
npm run check
```

`npm run check` includes `npm run docs:check`, which verifies generated surface-reference freshness, generated code-map freshness, internal docs links/sidebar routes, packaged Markdown links, GitHub Pages base-prefixed docs links, and docs-site build.

Run Pi with the local extension:

```bash
pi -e ./extensions/index.ts
```

Install a local checkout into Pi when you need to test package loading from your working tree:

```bash
pi install /path/to/pi-hindsight
```

For this fork's contribution workflow, see [Contributing](https://github.com/eyevanovich/pi-hindsight/blob/main/CONTRIBUTING.md).

## Prior art

Pi Hindsight is inspired by [`noctuid/pi-hindsight`](https://github.com/noctuid/pi-hindsight). This package keeps the same useful idea, then tightens project isolation, queue durability, diagnostics, and release hardening.
