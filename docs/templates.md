# Templates

The `templates` array is how html (and css/link) are described to the build. This guide covers multi-template components, `sharedMultiTemplate`, and token rules. Option reference: [api.md](./api.md#templates-array).

## Single template

```javascript
const result = await build(outputDir, {
  jsPath: '/some/path/file.js',
  cssPath: '/some/path/file.css',
  templates: [
    { name: 'index', htmlPath: '/some/path/file.html', token: '__REPLACEMENT_IN_JS__' }
  ]
});
// result.html -> { index: { name, path, getHtml } }
```

## Multiple templates

A component can carry several HTML templates (e.g. default / error / empty states), each referenced by its own distinct token in the javascript:

```javascript
const result = await build(outputDir, {
  jsPath: '/some/path/file.js',
  cssPath: '/some/path/file.css',          // shared; embedding follows `sharedMultiTemplate` (default "first")
  templates: [
    { name: 'default', htmlPath: '/some/path/default.html', token: '__TPL_DEFAULT__' },
    { name: 'error',   htmlPath: '/some/path/error.html',   token: '__TPL_ERROR__' }
  ]
});
// result.html -> { default: {name, path, getHtml}, error: {...} } keyed by template name
```

Each entry takes:

- `name` — output filename without extension (defaults to the input basename)
- `htmlPath` — the template's html input (optional; a template may be css/link-only)
- `token` — String or RegExp placeholder in the javascript (see rules below)
- `cssPath` / `cssLinkHref` — optional per-template overrides that fall back to the shared values

Pure javascript or css builds pass no templates.

## `sharedMultiTemplate`: `"first"` vs `"every"`

By default (`sharedMultiTemplate: "first"`) the shared `cssPath`/`cssLinkHref` are embedded only in the **first** template that uses them, so several templates of one component placed into a single shadow root do not duplicate the css — later templates carry markup only.

Set `sharedMultiTemplate: "every"` to embed the shared styles in each template's output instead, keeping every html self-contained (needed when a template may ship alone, e.g. per-state SSR or standalone fragments).

Per-template `cssPath`/`cssLinkHref` overrides are **always** embedded in their own template, in either mode.

See the [multi-template example](../examples/multi-template/) — it runs both modes into separate output dirs and ships a renderable demo page.

## Token rules

> **Tokens MUST be unique in the javascript source.** The injector locates each token by its first occurrence in the file — if a token string also appears in a comment, a log message, or any other place, injection targets that occurrence instead (and throws when it isn't inside a string/template literal). Pick tokens that can only ever appear as the replacement placeholder (e.g. `__MY_COMPONENT_TPL__`), and don't write them anywhere else in the file.

## Syntax-aware injection

Injection is **syntax-aware**: the javascript is parsed with acorn, each token is located inside its containing string/template literal, and the markup payload is spliced in with escaping adapted to that literal's quote context (`'`/`"` literals get backslash-escaped delimiters; template literals get `` ` ``, `${`, and `\` escaped). Payloads may safely contain quotes, backticks, `${`, or backslashes — markup like `please try again &mdash; don't` will not corrupt the surrounding javascript.

The injector throws when:

- the token is not found in the source
- the token occurrence is outside any string/template literal
- the token crosses a template `${…}` expression boundary
- token spans overlap
- the source cannot be parsed

## Errors and validation

- A `token` with no `jsPath` throws — there is nowhere to inject.
- A `token` on a template with no html, css, or link (its own or shared) throws — there is nothing to inject.
- Duplicate resolved html output names throw (previously they silently overwrote each other).
- `templates` must be an array; `sharedMultiTemplate` must be `"first"` or `"every"`.
- The flat `htmlPath` / `jsReplacement` options were removed in v4.0.0 and throw a migration error.