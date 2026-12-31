# Processing Map

Every meaningful combination of inputs, what the build does with it, and what comes out — each case linked to a runnable [example](../examples/README.md) or a test [fixture](../__tests__/fixtures/) where one exists. Option details: [api.md](./api.md).

## Summary table

| # | input | processing | output | example / fixture |
| - | ----- | ---------- | ------ | ----------------- |
| 1 | javascript | minify javascript | javascript | [pure-js](../examples/pure-js/) · `js-minify`, `js-passthru` |
| 2 | css | minify css | css | [pure-css](../examples/pure-css/) · `css` |
| 3 | html | minify html | html | `html` |
| 4 | css, html | minify css, prepend style tag to html, minify html | css, html | `css-html` |
| 5 | css, html, cssHref | minify css, prepend style tag to html, prepend link tag to html, minify html | css, html | `css-link-html` |
| 6 | cssHref, html | prepend link tag to html, minify html | html | `link-html` |
| 7 | javascript, css | minify css, merge style tag into javascript, minify javascript | css, javascript | [inline-style-no-html](../examples/inline-style-no-html/) · `js-css` |
| 8 | javascript, css, html | minify css, prepend style tag to html, minify html, merge into javascript, minify javascript | css, html, javascript | [js-css-html](../examples/js-css-html/) · `js-css-html` |
| 9 | javascript, css, html, cssHref | minify css, prepend style tag to html, prepend link tag to html, minify html, merge into javascript, minify javascript | css, html, javascript | [link-href](../examples/link-href/) · `js-css-html-link*` |
| 10 | javascript, html | minify html, merge into javascript, minify javascript | html, javascript | `js-html` |
| 11 | javascript, html, cssHref | prepend link tag to html, minify html, merge into javascript, minify javascript | html, javascript | `js-html-link` |
| 12 | javascript, cssHref | add link tag to javascript, minify javascript | javascript | `js-link` |
| 13 | javascript, css, cssHref | minify css, merge link tag and style tag into javascript, minify javascript | css, javascript | `integration.spec.js` |

> By default, html minification also minifies any css found therein.

Conventions used below:

- A **template** is one `templates` entry; its `token` is the placeholder in the javascript that receives the css/html/link payload.
- "merge into javascript" means the minified payload is spliced into the token's string/template literal by the syntax-aware injector ([templates.md](./templates.md#token-rules)).
- Fixtures named `*-norepl` / `*-passthru` exercise the no-replacement and `minifySkip: true` paths of the same shapes.

## Case details

### 1. Javascript only

- **Input:** `jsPath`
- **Processing:** terser minify (default `ecma: 2022`, override via `terserOptions`).
- **Output:** minified js at `result.jsPath` / `result.getJs()`. No css output; `result.html` is an empty map.
- **Use for:** components that build their DOM entirely in code.
- **Example:** [pure-js](../examples/pure-js/) — fixtures `js-minify` (minified) and `js-passthru` (`minifySkip: true`, formatting preserved).

### 2. Css only

- **Input:** `cssPath`
- **Processing:** clean-css minify (override via `cleancssOptions`).
- **Output:** minified css at `result.cssPath` / `result.getCss()`. No js output; empty `html` map.
- **Use for:** publishing a stylesheet for CSP hash computation (e.g. [`@localnerve/csp-hashes`](https://github.com/localnerve/csp-hashes#readme)) or bundler consumption.
- **Example:** [pure-css](../examples/pure-css/) — fixture `css`.

### 3. Html only

- **Input:** a template with `htmlPath` and **no** `token` and no `jsPath` (a template without a token is legal — there is simply nothing to inject).
- **Processing:** minify html with the default `htmlminOptions` (`minifyJS/minifyCSS/collapseWhitespace/removeAttributeQuotes/removeComments`).
- **Output:** minified html entry in `result.html`; no js, no css.
- **Fixture:** [`html`](../__tests__/fixtures/html/).
- **Note:** supplying a `token` without a `jsPath` throws — there would be nowhere to inject.

### 4. Css + html

- **Input:** `cssPath` + one template with `htmlPath` (no token, no js).
- **Processing:** minify css; prepend a `<style>` with the minified css to the html; minify the html (with `cleancssOptions`, when supplied, passed through to its `minifyCSS`).
- **Output:** css file + `result.html[name]`.
- **Fixture:** [`css-html`](../__tests__/fixtures/css-html/).

### 5. Css + html + cssHref

- **Input:** `cssPath` + `cssLinkHref` + template with `htmlPath` (no token, no js).
- **Processing:** minify css; prepend `<style>` **and** `<link rel="stylesheet" href="…">` to the html; minify html.
- **Output:** css file + `result.html[name]`. No css output for the href (it references an external resource).
- **Fixture:** [`css-link-html`](../__tests__/fixtures/css-link-html/).

### 6. CssHref + html

- **Input:** `cssLinkHref` + template with `htmlPath` (no token, no js).
- **Processing:** prepend the `<link>` tag to the html; minify html.
- **Output:** `result.html[name]` only.
- **Fixture:** [`link-html`](../__tests__/fixtures/link-html/).

### 7. Javascript + css (no html file)

- **Input:** `jsPath` + `cssPath` + a template **without** `htmlPath`.
- **Processing:** minify css; inject a bare `<style>…</style>` payload at the token inside the js; minify js.
- **Output:** minified js (css embedded) + canonical css file. No html output for that template.
- **Use for:** JS-templated components that still want build-time minified css.
- **Example:** [inline-style-no-html](../examples/inline-style-no-html/) — the token lives in a template literal, showing quote-context-aware escaping. Fixture `js-css`.

### 8. Javascript + css + html — the canonical build

- **Input:** `jsPath` + `cssPath` + template with `htmlPath`/`token`.
- **Processing:** minify css → prepend `<style>` to html → minify html → inject the html payload at the token in the js → minify js.
- **Output:** css file, html file, minified js with the markup embedded.
- **Example:** [js-css-html](../examples/js-css-html/) — start here. Fixtures: `js-css-html` (full), `js-css-html-norepl` (no replacement token in js).

### 9. Javascript + css + html + cssHref

- **Input:** `jsPath` + `cssPath` + `cssLinkHref` + template.
- **Processing:** minify css → prepend `<style>` and `<link>` to html → minify html → inject payload at token → minify js.
- **Output:** css file, html file, minified js (inline style + link tag embedded).
- **Example:** [link-href](../examples/link-href/) — CDN/external-stylesheet distribution pattern. Fixtures: `js-css-html-link`, `-norepl`, `-passthru`.

### 10. Javascript + html (no css)

- **Input:** `jsPath` + template with `htmlPath`/`token`, no `cssPath`.
- **Processing:** minify html → inject payload at token → minify js.
- **Output:** html file + minified js. No css output.
- **Fixture:** [`js-html`](../__tests__/fixtures/js-html/) (plus `-norepl` variant).

### 11. Javascript + html + cssHref

- **Input:** `jsPath` + `cssLinkHref` + template, no `cssPath`.
- **Processing:** prepend `<link>` to html → minify html → inject payload at token → minify js.
- **Output:** html file + minified js (link tag embedded).
- **Fixture:** [`js-html-link`](../__tests__/fixtures/js-html-link/) (plus `-norepl`).

### 12. Javascript + cssHref (no html, no css file)

- **Input:** `jsPath` + `cssLinkHref` + template without `htmlPath`.
- **Processing:** add the `<link>` tag payload at the token → minify js.
- **Output:** minified js only.
- **Fixture:** [`js-link`](../__tests__/fixtures/js-link/).

### 13. Javascript + css + cssHref (no html file)

- **Input:** `jsPath` + `cssPath` + `cssLinkHref` + template without `htmlPath`.
- **Processing:** minify css → inject `<link>` followed by `<style>` at the token → minify js.
- **Output:** minified js + canonical css file.
- **Test:** [`integration.spec.js`](../__tests__/integration.spec.js).

## Cross-cutting cases

### Multiple templates

Any of the above shapes with more than one template. Shared `cssPath`/`cssLinkHref` embedding follows `sharedMultiTemplate` (`"first"` default, `"every"` opt-in); per-template `cssPath`/`cssLinkHref` overrides are always embedded in their own template.

- **Example:** [multi-template](../examples/multi-template/) — default/empty/error states, both `sharedMultiTemplate` modes, renderable demo page.

### Trusted Types components

Any build shape combined with the browser helpers (`escapeHtml`, `getTrustedPolicy`, `trustedHtml`) for CSP-enforced environments — see [trusted-types.md](./trusted-types.md).

- **Example:** [trusted-types](../examples/trusted-types/) — uses `minifySkip: true` so the output keeps its relative helper import resolvable without a bundler.

### Error cases

The [`bad-input`](../__tests__/fixtures/bad-input/) fixture directory and [`integration.spec.js`](../__tests__/integration.spec.js) cover the validation errors: missing meaningful input, missing `outputDir`, flat v3 options (migration error), non-array `templates`, invalid `sharedMultiTemplate`, token-without-`jsPath`, token with nothing to inject, token not found / outside a literal / crossing `${}` boundaries, and duplicate html output names. See the [Errors section of api.md](./api.md#errors).