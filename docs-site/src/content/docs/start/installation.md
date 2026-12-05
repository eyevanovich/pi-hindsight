---
title: "Installation"
---

## Install from npm

If you're switching to npm, remove your previous install first so Pi doesn't load both copies:

- Original npm package: `pi remove npm:@luxusai/pi-hindsight`
- GitHub install of this fork: `pi remove https://github.com/eyevanovich/pi-hindsight`

```bash
pi install npm:@eyevanovich/pi-hindsight
```

To install from GitHub instead, run `pi install https://github.com/eyevanovich/pi-hindsight`.

Local checkout installs are for contributors and test builds. See [Development](/pi-hindsight/development/development/).

## Choose a Hindsight server

Use Hindsight Cloud, a self-hosted Hindsight API server, or an embedded local daemon:

- [Hindsight Cloud signup](https://ui.hindsight.vectorize.io/signup)
- [Self-hosted Hindsight installation](https://hindsight.vectorize.io/developer/installation)
- **Embedded (no Docker):** Install [`@vectorize-io/hindsight-all`](https://github.com/vectorize-io/hindsight/tree/main/hindsight-all-npm) and use `HindsightServer` to start a local daemon programmatically. Requires `uv`/`uvx` and Python on the host. Pairs with the existing `@vectorize-io/hindsight-client` used by this extension.

The conventional local URL is:

```text
http://localhost:8888
```

Pi Hindsight treats official Hindsight API behavior as the source of truth. Local Pi config selects banks and behavior; Hindsight owns Memory Bank storage, Retain, Recall, Reflect, bank config, mental models, and directives.

## Next step

Open Pi in a repository and run:

```text
/hindsight
```

If the repository has no project config yet, guided setup starts first.
