# API Reference

Full reference for `@localnerve/web-component-build`. For a guided tour see [usage.md](./usage.md); for the input → output matrix see [processing-map.md](./processing-map.md).

## Exports

```js
import { build } from '@localnerve/web-component-build';           // node/build entry
import { escapeHtml, getTrustedPolicy, trustedHtml } from '@localnerve/web-component-build'; // browser helpers (also under '@localnerve/web-component-build/browser')
```

The package entry (`index.js`) exports `build` plus the [Trusted Types helpers](./trusted-types.md). The `browser` export condition (and the `./browser` subpath) exposes only the runtime helpers — see [trusted-types.md](./trusted-types.md).

## `build(outputDir, options)`

```
build (outputDir, options): Promise<Result>
```

Assembles a web component from its css, html, and javascript parts: minifies each part, injects the css/html/link payloads into the javascript at the declared token(s), writes every output into `outputDir`, and returns a [Result](#result-object) for the calling build process.

### `outputDir` {String}, required

Full path to the output directory where css, html, and javascript output are written. The directory **must already exist** — `build()` throws upfront if it doesn't (or is not a directory), and never creates or cleans it itself. Creating it is the caller's job (`fs.mkdir(outputDir, { recursive: true })`); cleaning stale outputs between builds is up to your build pipeline too.

### `options` {Object}, optional\*

\* Not really. At least one of `jsPath`, `cssPath`, or a `templates` entry with `htmlPath`/`cssPath`/`cssLinkHref` **must** be supplied. They have no default, so if no meaningful input is supplied, this library throws.

#### `jsPath` {String}

Full path to the input javascript file. Minified with `terserOptions` and written to `outputDir` under its original basename. When templates are present, their css/html/link payloads are injected into this file at each template's `token`.

#### `cssPath` {String}

Full path to the input css file. Minified with `cleancssOptions` and written to `outputDir` as the canonical output css (exposed via `result.cssPath` / `result.getCss()`). When templates are present, the minified css is also embedded:

- wrapped in a `<style>` tag and prepended to each template's html (embedding across templates follows [`sharedMultiTemplate`](#sharedmultitemplate-string))
- or, for a template without `htmlPath`, injected into the javascript token as a bare `<style>…</style>` payload
- a template may override this with its own per-template `cssPath` (minified on demand, not written as a separate output file)

#### `cssLinkHref` {String}

Href of a stylesheet resource to reference from the component instead of (or in addition to) inlining css. Wrapped in a `<link rel="stylesheet" href="…">` tag and prepended to each template's html (same `sharedMultiTemplate` rules), or injected into a token when no template html exists (ahead of the `<style>`, when there is also css). The href is interpolated verbatim — keep it author-controlled.

#### `templates` {Array}

Zero or more templates, each an object with:

- **`name`** {String} — output filename without extension (written as `${name}.html`). Defaults to the input basename.
- **`htmlPath`** {String} — full path to the input html for this template. Optional: a template may be css/link-only.
- **`token`** {String|RegExp} — the placeholder in the javascript to replace. See [pattern](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#pattern). **Must be unique in the source file** — the first occurrence is the one replaced, so a token string mentioned in a comment or other literal redirects injection there (and injection throws when that occurrence isn't inside a string/template literal).
- **`cssPath`** {String} — optional per-template css override (falls back to the shared `cssPath`).
- **`cssLinkHref`** {String} — optional per-template link href override (falls back to the shared `cssLinkHref`).

A token with no `jsPath` throws, as do duplicate resolved output names and invalid `sharedMultiTemplate` values. The flat `htmlPath`/`jsReplacement` options were removed in v4 and now throw a migration error.

Injection is **syntax-aware** (acorn-based): markup is spliced into the token's string/template literal with escaping for that quote context, so it may safely contain quotes, backticks, `${`, or backslashes. See [templates.md](./templates.md) for the multi-template guide.

#### `sharedMultiTemplate` {String}

How **shared** `cssPath`/`cssLinkHref` are embedded across templates.

- `"first"` (default) — shared styles are embedded only in the **first** template that uses them, so several templates of one component placed into a single shadow root do not duplicate the css (later templates carry markup only). A later template with no `htmlPath` has nothing left to embed, so its token is replaced with an empty string.
- `"every"` — shared styles are embedded in **each** template's output, keeping every html self-contained (needed when a template may ship alone, e.g. per-state SSR or standalone fragments).

Per-template `cssPath`/`cssLinkHref` overrides are always embedded in their own template, in either mode. Any other value throws.

#### `terserOptions` {Object}

The [terser minify options](https://github.com/terser/terser/blob/master/README.md#minify-options) object.

Defaults:

```js
{ ecma: 2022 }
```

#### `htmlminOptions` {Object}

The [html-minifier-terser options](https://github.com/terser/html-minifier-terser?tab=readme-ov-file#options-quick-reference) object.

Defaults:

```js
{
  minifyJS: true,
  minifyCSS: true,
  collapseWhitespace: true,
  removeAttributeQuotes: true,
  removeComments: true
}
```

> By default, html minification also minifies any css found therein. When a template has css to embed and `cleancssOptions` is supplied, this build passes it through to the html minifier's `minifyCSS` so the inlined `<style>` is minified consistently.

#### `cleancssOptions` {Object}

The [clean-css options](https://github.com/clean-css/clean-css/blob/master/README.md#constructor-options) object. Defaults to clean-css defaults.

#### `minifySkip` {Boolean}

`true` to skip **all** minification (terser, clean-css, html-minifier); defaults to `false`. Useful for debugging generated output.

> The `deprecationWarnings` option documented through v4 has been a no-op since v4.0.0 (the flat options it gated now throw migration errors instead of warnings) and is no longer documented.

## `Result` {Object}

The output of the build process. Allows access to the output paths and full output content.

- **`cssPath`** {String} — full path to the output css (only when a canonical css input existed).
- **`jsPath`** {String} — full path to the output javascript (only when `jsPath` was supplied).
- **`getCss()`** {async function} — resolves to the output css content.
- **`getJs()`** {async function} — resolves to the output javascript content.
- **`html`** {Object} — a map keyed by template name. Each entry: `{ name, path, getHtml }` where `path` is the full path to that template's output html and `getHtml` (async) resolves to its content. Empty map when no template produced html.

```js
const result = await build(outputDir, { /* … */ });

// Retrieve processed content
const [js, css, html] = await Promise.all([
  result.getJs(), result.getCss(), result.html.index.getHtml()
]);

// Retrieve output paths
const [jsPath, cssPath, htmlPath] =
  [result.jsPath, result.cssPath, result.html.index.path];
```

## Errors

`build()` throws (rejects) on, among others:

- no meaningful input (none of `jsPath`, `cssPath`, templates with html/css/link)
- `outputDir` missing or not a directory
- the removed flat `htmlPath` / `jsReplacement` options (v4 migration error)
- `templates` not an array; invalid `sharedMultiTemplate` value; duplicate resolved html output names
- a template `token` without a `jsPath`
- a template `token` with nothing to inject (no `htmlPath`, `cssPath`, or `cssLinkHref`, including shared values)
- token not found in the javascript source, token outside any string/template literal, token crossing a template `${…}` boundary, overlapping token spans, unparseable javascript source

## See also

- [usage.md](./usage.md) — getting started and common recipes
- [templates.md](./templates.md) — multi-template authoring guide
- [processing-map.md](./processing-map.md) — every input → processing → output case
- [trusted-types.md](./trusted-types.md) — browser runtime helpers