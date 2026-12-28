# Usage

Getting started with `@localnerve/web-component-build`. Full option and result reference: [api.md](./api.md). Every input → output case with a runnable example: [processing-map.md](./processing-map.md).

## Why This Exists

1. Author web components in separate JS, CSS, and HTML files
2. Expose CSS for the web component to builds for computing [CSP hashes](https://github.com/localnerve/csp-hashes#readme)
3. Expose HTML for the web component to builds for companion templates and/or DSD for SSR builds
4. Enable/ease paying these conveniences forward in web component distribution packages

## Install

```bash
npm install @localnerve/web-component-build
```

Requires Node.js **>=22.12.0** (enforced by the `html-minifier-terser@8` dependency).

## A complete build

```javascript
import { build } from '@localnerve/web-component-build';

const outputDir = 'some/path/output'; // must already exist

const result = await build(outputDir, {
  cssPath: '/some/path/file.css',
  cssLinkHref: '//some/path/file.css',
  jsPath: '/some/path/file.js',
  templates: [
    { name: 'index', htmlPath: '/some/path/file.html', token: '__REPLACEMENT_IN_JS__' }
  ],
  terserOptions: { /* terser options */ },
  htmlminOptions: { /* html-minifier options */ },
  cleancssOptions: { /* clean-css options */ },
  minifySkip: false
});
// html, js, and css written to `outputDir`

// Retrieve processed content
const [js, css, html] = await Promise.all([
  result.getJs(), result.getCss(), result.html.index.getHtml()
]);

// Retrieve output paths
const [jsPath, cssPath, htmlPath] =
  [result.jsPath, result.cssPath, result.html.index.path];
```

## Output directory

`build()` **never creates or cleans directories**. `outputDir` must already exist; the call throws upfront otherwise. Typical pipeline:

```javascript
import fs from 'node:fs/promises';

await fs.mkdir(outputDir, { recursive: true });
const result = await build(outputDir, options);
```

## Common recipes

| Goal | Options | Example |
| ---- | ------- | ------- |
| Minify component js only | `jsPath` | [pure-js](../examples/pure-js/) |
| Minify a stylesheet (e.g. for CSP hashes) | `cssPath` | [pure-css](../examples/pure-css/) |
| Canonical js + css + html build | `jsPath`, `cssPath`, `templates` | [js-css-html](../examples/js-css-html/) |
| JS-built DOM + build-time css, no html file | `jsPath`, `cssPath`, template without `htmlPath` | [inline-style-no-html](../examples/inline-style-no-html/) |
| Reference an external stylesheet via `<link>` | `cssLinkHref` (+ `templates`) | [link-href](../examples/link-href/) |
| Several authored states, one shared css | `templates` + `sharedMultiTemplate` | [multi-template](../examples/multi-template/) |
| Components safe under CSP Trusted Types | build helpers + [`trustedHtml` etc.](./trusted-types.md) | [trusted-types](../examples/trusted-types/) |

## Running the examples

The repo's [`examples/`](../examples/) directory has seven self-contained examples — each with fixtures, a `build.mjs` script, and its own README. From a fresh clone, at the repo root:

```bash
node examples/js-css-html/build.mjs   # the canonical js + css + html build
```

No install step is needed; the build scripts import the library from the repo root. Outputs land in each example's gitignored `output/` directory.

## Troubleshooting

- **`outputDir does not exist`** — create the directory before calling `build()`; the library will not.
- **`Replacement token … not found`** — the token string doesn't occur in the javascript source, or occurs outside a string/template literal.
- **Injection lands in the wrong place** — tokens must be unique in the source file; the *first* occurrence wins. Keep tokens out of comments and log messages. See [templates.md](./templates.md).
- **`v4 removed the flat "htmlPath"/"jsReplacement" options`** — migrate to the `templates` array; see [releases/4.0.0.md](./releases/4.0.0.md).