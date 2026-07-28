# Contributing

Thanks for taking a look. Issues and pull requests are welcome.

## Getting set up

Node **20.19 or later** is required; `.nvmrc` pins the version used for
development and CI.

```bash
nvm use          # or fnm use
npm ci
npm run build
```

## The loop

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # eslint
npm run format        # prettier --write
npm test              # compiles to dist-test/ then runs node --test
```

All four run in CI, on Node 20, 22 and 24, and on Linux, macOS and Windows.

To try a change end to end:

```bash
npm run build
{ npm audit --json || true; } | node dist/cli.js -o /tmp/report.html --theme auto
open /tmp/report.html
```

## Commit messages

This project releases with
[semantic-release](https://github.com/semantic-release/semantic-release), which
derives every version number from commit messages. They must follow
[Conventional Commits](https://www.conventionalcommits.org) — a `commit-msg`
hook enforces it.

```
feat: add --foo option           → minor release
fix: handle empty audit reports  → patch release
docs: correct the readme         → no release
```

A breaking change needs a `BREAKING CHANGE:` footer, which triggers a major
release:

```
feat: drop support for audit v1

BREAKING CHANGE: only auditReportVersion 2 reports are accepted.
```

Do not edit `CHANGELOG.md` or the version in `package.json` by hand;
semantic-release owns both.

## Tests

Tests are `node:test`, written in TypeScript under `test/`, and compiled to
`dist-test/` before running. There is no test framework to learn.

Fixtures in `test/fixtures/` are **frozen artifacts** — hand-built to cover
cases live audit output does not reliably contain (all five severities, both
`via` shapes, all three `fixAvailable` shapes). Please don't regenerate them
from a live `npm audit`; that would make the suite fail whenever a new advisory
is published.

`test/fixtures/expected-report.html` is a golden file compared byte for byte.
If you change the template on purpose, regenerate it and commit the result:

```bash
npm run test:golden
```

Rendered output is deterministic because the timestamp is injected rather than
read from the clock, and the `Intl` formatters are pinned to `en-US`/`UTC`. If
you add formatting, keep it that way, or the golden comparison will be flaky
across the CI matrix.

`test/fixtures/vulnerable-project/` is a package manifest with deliberately
outdated dependencies. Nothing in the suite uses it — it is there as a stable
source of real advisories when you want to check a change against live npm
output rather than a fixture:

```bash
cd test/fixtures/vulnerable-project
{ npm audit --json || true; } | node ../../../dist/cli.js -o /tmp/report.html
```

Expect Dependabot to flag it. That is the point of it.

## Code of conduct

Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).
