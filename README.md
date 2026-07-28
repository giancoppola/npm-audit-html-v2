<h1 align="center">npm-audit-html-v2</h1>

<p align="center">
<a href="https://github.com/giancoppola/npm-audit-html-v2/blob/master/LICENSE"><img src="https://img.shields.io/github/license/giancoppola/npm-audit-html-v2.svg" alt="License"></a>
<a href="https://www.npmjs.com/package/npm-audit-html-v2"><img src="https://img.shields.io/npm/v/npm-audit-html-v2.svg" alt="npm"></a>
<a href="https://github.com/giancoppola/npm-audit-html-v2/actions/workflows/ci.yml"><img src="https://github.com/giancoppola/npm-audit-html-v2/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="https://github.com/semantic-release/semantic-release"><img src="https://img.shields.io/badge/%20%20%F0%9F%93%A6%F0%9F%9A%80-semantic--release-e10079.svg" alt="semantic-release"></a>
</p>

<p align="center"><b>Turn <code>npm audit --json</code> into a readable, self-contained HTML report.</b></p>

## Contents

- [Install](#install)
- [Usage](#usage)
- [Options](#options)
- [Custom templates](#custom-templates)
- [Differences from npm-audit-html](#differences-from-npm-audit-html)
- [Contributing](CONTRIBUTING.md)
- [License](#license)

## Install

```bash
npm install -g npm-audit-html-v2
```

Requires **Node.js 20.19 or later**. The package is ESM-only.

## Usage

```bash
npm audit --json | npm-audit-html-v2
```

The report is written to `npm-audit.html`. Missing directories in the output
path are created for you.

```bash
npm audit --json | npm-audit-html-v2 --output reports/audit.html
```

You can read from a file instead of stdin, which is often easier in CI:

```bash
npm audit --json > audit.json
npm-audit-html-v2 --input audit.json --output report.html
```

### A note on exit codes in pipelines

`npm audit` exits non-zero when it finds vulnerabilities. Under `set -o pipefail`
that will fail the step before the report is written:

```bash
# Correct — the braces keep the pipeline intact:
{ npm audit --json || true; } | npm-audit-html-v2

# Wrong — `|` binds tighter than `||`, so this parses as
# `npm audit --json || (true | npm-audit-html-v2)` and pipes nothing at all:
npm audit --json || true | npm-audit-html-v2
```

If you want the _report generator_ to fail the build instead, use
`--fatal-exit-code`, which exits 1 only when the report contains at least one
vulnerability:

```bash
{ npm audit --json || true; } | npm-audit-html-v2 --fatal-exit-code
```

## Options

| Option                  | Default          | Description                                                |
| ----------------------- | ---------------- | ---------------------------------------------------------- |
| `-o, --output <file>`   | `npm-audit.html` | Where to write the report. Parent directories are created. |
| `-i, --input <file>`    | stdin            | Read the audit report from a file.                         |
| `-c, --theme <theme>`   | `light`          | `light`, `dark`, or `auto` to follow the viewer's OS.      |
| `-t, --template <file>` | built-in         | Render with your own Handlebars template.                  |
| `--open`                | off              | Open the finished report in your default browser.          |
| `-f, --fatal-exit-code` | off              | Exit 1 if any vulnerabilities were found.                  |
| `-V, --version`         |                  | Print the version.                                         |
| `-h, --help`            |                  | Print usage.                                               |

The generated report is completely self-contained: no CDN scripts, no
stylesheets, no fonts, no analytics. It renders offline, years from now, from a
single file you can archive or email.

## Custom templates

`--template` renders with your own [Handlebars](https://handlebarsjs.com)
template. Templates receive the view model below — not the raw npm audit report.
Everything is pre-formatted, so templates never need to do arithmetic, date
formatting or severity sorting.

```jsonc
{
  "generatedAt": "January 15, 2026 at 9:30 AM", // pinned to en-US/UTC
  "generatedAtISO": "2026-01-15T09:30:00.000Z",
  "theme": "light", // light | dark | auto
  "hasVulnerabilities": true,
  "totals": {
    "vulnerabilities": 7,
    "dependencies": 255,
    "bySeverity": [
      // always all five, most severe first
      { "severity": "critical", "label": "Critical", "count": 1 }
    ]
  },
  "packages": [
    {
      "name": "lodash",
      "severity": "critical",
      "severityClass": "sev-critical", // for styling
      "severityRank": 1, // 1 = critical … 5 = info
      "isDirect": true,
      "range": "<4.17.12", // vulnerable versions
      "advisories": [
        // advisories against this package
        {
          "source": 1096305,
          "title": "Prototype Pollution in lodash",
          "url": "https://github.com/advisories/GHSA-jf85-cpcp-j695",
          "severity": "critical",
          "severityClass": "sev-critical",
          "cwe": ["CWE-1321"],
          "cvssScore": 9.1, // null when npm reports no score
          "cvssVector": "CVSS:3.0/AV:N/…", // null when absent
          "range": "<4.17.12"
        }
      ],
      "viaPackages": [], // other vulnerable packages pulling this in
      "effects": [], // packages this one makes vulnerable
      "nodes": ["node_modules/lodash"], // where it was found
      "fix": {
        "kind": "patch", // none | patch | major
        "available": true,
        "isSemVerMajor": false,
        "name": "lodash", // only when npm names a package to move
        "version": "4.17.21"
      }
    }
  ]
}
```

`packages` is sorted by severity, then by name. A minimal template:

<!-- prettier-ignore -->
```handlebars
{{totals.vulnerabilities}} vulnerabilities in {{totals.dependencies}} dependencies
{{#each packages}}{{name}} {{severity}} {{fix.kind}}
{{/each}}
```

Values are HTML-escaped by Handlebars. If you use `{{{triple-stash}}}` in your
own template you are opting out of that, and package names and advisory titles
come from the registry.

## Differences from npm-audit-html

This is a fork of [eventOneHQ/npm-audit-html](https://github.com/eventOneHQ/npm-audit-html),
which was last released in 2020 and no longer works with current npm.

- **Reads npm audit v2.** npm 7 (2020) changed the report format. The original
  reads the npm 6 schema, so piping modern `npm audit --json` into it produces a
  report with an empty table. v1 input is now detected and rejected with an
  explanation rather than silently rendering nothing.
- **No external assets.** The old report pulled jQuery, Bootstrap, DataTables
  and a highlight.js stylesheet from five CDNs at view time.
- **3 runtime dependencies** instead of 11.
- **Correct totals.** The original summed every key of
  `metadata.vulnerabilities`, which in v2 includes `total` itself, and so
  reported double the real count.
- **ESM and TypeScript**, Node 20.19+.
- **`-O` removed.** It was a short alias for `--open` that differed from
  `-o, --output` only by case. `--open` is unchanged.

If you are on npm 6, keep using the original package.

## License

[MIT](LICENSE). Originally by [eventOne, Inc.](https://github.com/eventOneHQ)
and [@nprail](https://github.com/nprail); this fork is maintained by
[@giancoppola](https://github.com/giancoppola).
