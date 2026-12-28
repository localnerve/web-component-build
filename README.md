# Web Component Build

> Assembles a web component from css, html, and js parts, assists user build flexibility

<img src="https://github.com/localnerve/web-component-build/blob/main/docs/images/web-component-build.webp?raw=true" alt="@localnerve/web-component-build">

[![npm version](https://badge.fury.io/js/@localnerve%2Fweb-component-build.svg)](https://badge.fury.io/js/@localnerve%2Fweb-component-build)
![Verify](https://github.com/localnerve/web-component-build/workflows/Verify/badge.svg)
[![Coverage Status](https://coveralls.io/repos/github/localnerve/web-component-build/badge.svg?branch=main)](https://coveralls.io/github/localnerve/web-component-build?branch=main)

Assembles a web component from its parts, allowing developers to author the component's
css, html, and javascript in separate files. The parts are minified and processed, then
written to an output directory and exposed to a calling build process. This is a
**library**, not a CLI: consumers call `build(outputDir, options)` from their own build
scripts.

**Requires Node >=22.12.0.**

## Why This Exists
1. Author web components in separate JS, CSS, and HTML files
2. Expose CSS for the web component to builds for computing [CSP hashes](https://github.com/localnerve/csp-hashes#readme)
3. Expose HTML for the web component to builds for companion templates and/or DSD for SSR builds
4. Enable/ease paying these conveniences forward in web component distribution packages

## Quick Start

```js
import { build } from '@localnerve/web-component-build';

const result = await build('./output', {
  jsPath: './src/index.js',
  cssPath: './src/styles.css',
  templates: [{
    name: 'index',
    htmlPath: './src/index.html',
    token: '__JS_REPLACEMENT__'
  }]
});

console.log(result.jsPath, result.cssPath, result.html['index'].path);
```

## Documentation

Full documentation lives in [`docs/`](./docs/index.md).

| Document | Purpose |
| -------- | ------- |
| [docs/index.md](./docs/index.md) | Directory of all supporting documents |
| [docs/usage.md](./docs/usage.md) | Install, build examples, recipes, troubleshooting |
| [docs/api.md](./docs/api.md) | Full API reference: exports, options, Result, errors |
| [docs/processing-map.md](./docs/processing-map.md) | Every input → processing → output case, linked to examples |
| [docs/templates.md](./docs/templates.md) | Multi-template builds and `sharedMultiTemplate` |
| [docs/trusted-types.md](./docs/trusted-types.md) | `escapeHtml`, `getTrustedPolicy`, `trustedHtml` |

## Examples

The [`examples/`](./examples/) directory has seven self-contained examples — each with
its own fixtures, build script, and README. Run any one from the repo root:

```bash
node examples/js-css-html/build.mjs   # the canonical js + css + html build
```

See [`examples/README.md`](./examples/README.md) for the full list and
[docs/processing-map.md](./docs/processing-map.md) for the input/output matrix.

## Release Notes

Release history is in [`docs/releases/`](./docs/releases/README.md), newest first.

## For AI Coding Agents

See [AGENTS.md](./AGENTS.md) for repository layout, commands, test/lint conventions, and
key gotchas.

## License

BSD-3-Clause. See [LICENSE.md](./LICENSE.md).