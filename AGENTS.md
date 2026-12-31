# AGENTS.md

Guidance for AI coding agents (and humans) working in this repository.

## What this package is

`@localnerve/web-component-build` assembles a web component from separately authored
css, html, and javascript parts:

1. minifies each part (terser / clean-css / html-minifier-terser),
2. injects the css/html/link payloads into the component's javascript at declared
   placeholder **tokens** (syntax-aware, acorn-based splice into string/template literals),
3. writes all outputs into a caller-provided `outputDir` (which must already exist),
4. returns a `Result` (`jsPath`/`getJs()`, `cssPath`/`getCss()`, `html[name]` named map
   of `{ name, path, getHtml }`) for the calling build process.

It is a **library**, not a CLI: consumers call `build(outputDir, options)` from their own
build scripts. It also ships tiny browser runtime helpers (`escapeHtml`,
`getTrustedPolicy`, `trustedHtml`) for CSP Trusted Types–safe components.

**Use cases:** authoring web components from separate files; minified css output for CSP
hash computation; companion html outputs for SSR/DSD builds; multi-state components
(default/error/empty) sharing one stylesheet; components that work with and without
Trusted Types enforcement.

## Repository layout

```
index.js                  # package entry: re-exports build + browser helpers
lib/
  index.js                # build() — option resolution, templates handling, validation
  html.js                 # bodyHtml — reduce template html source to its body-level content
  build.js                # WebComponentBuild class — minify/write pipeline, Result getter
  replace.js              # injectTokens/escapeForContext — acorn-based token injection
  log.js                  # colorized logger + deprecationsEnabled (UNUSED since v4 — dead code)
  browser/
    index.js              # browser helper entry
    trusted-types.js      # escapeHtml, getTrustedPolicy, trustedHtml
__tests__/
  *.spec.js               # node:test suites (test, integration, replace, escape)
  fixtures/               # one dir per input-shape; loader in test.spec.js derives specs
examples/                 # 7 self-contained examples (fixtures + build.mjs + README each)
docs/
  index.md                # directory of all supporting docs
  api.md usage.md templates.md processing-map.md trusted-types.md
  releases/               # release notes, newest first
```

## Commands

```bash
npm test        # node --test with coverage (95% line threshold enforced) + lcov
npm run lint    # eslint
node examples/js-css-html/build.mjs   # run any example from the repo root
```

Requires Node >=22.12.0 (html-minifier-terser 8 constraint; `engines` reflects this).

## Key behaviors & gotchas

- **`outputDir` must exist.** `build()` throws upfront if it is missing or not a
  directory; the library never creates or cleans directories.
- **Tokens must be unique in the js source.** The injector replaces the *first*
  occurrence; a token appearing in a comment redirects injection there (and throws if
  that occurrence isn't inside a string/template literal).
- **Injection throws on:** unparseable source, token not found, token outside a
  string/template literal, token crossing a `${}` boundary, overlapping spans.
- **`templates` is the only html API** since v4: flat `htmlPath`/`jsReplacement` throw a
  migration error. Result html is the named map `result.html[name]` (no `htmls[]`, no
  `getHtml()`/`htmlPath` shorthands).
- **`sharedMultiTemplate`**: `"first"` (default) embeds shared css/link only in the first
  template using them; `"every"` embeds in each. Per-template `cssPath`/`cssLinkHref`
  overrides are always embedded in their own template.
- **html minify defaults** (`lib/build.js`): `minifyJS`, `minifyCSS`,
  `collapseWhitespace`, `removeAttributeQuotes`, `removeComments`. When a template has
  css, `cleancssOptions` (if supplied) is passed through as the html minifier's `minifyCSS`.
- **html-minifier-terser 8** normalizes attribute values by default
  (`normalizeAttributeValues: true`) — output bytes can differ from v7 builds; opt out
  via `htmlminOptions.normalizeAttributeValues: false`.
- **`minifySkip: true`** skips all three minifiers (used by the trusted-types example so
  relative imports stay resolvable).
- The `deprecationWarnings` option is undocumented and inert since v4; `lib/log.js` is
  dead code kept for reference — don't wire it back up without a design decision.

## Test conventions

- Specs live in `__tests__/*.spec.js`, run by `node --test`.
- `test.spec.js` auto-discovers every directory in `__tests__/fixtures/` and derives a
  build spec from the file extensions present (`js`/`css`/`html`/`link`); dirs whose name
  contains `passthru` get `minifySkip: true`; `bad-input` specs are allowed to throw.
  Single-template fixtures get names `index` (html present) or `template-0`.
- **Do not add multi-template fixtures** — multi-template scenarios belong in
  `integration.spec.js` with temp files.
- `test.spec.js` derives expected html with the same parser as the library, so it cannot
  catch parser mistakes. Cover html edge cases in `integration.spec.js` with literal
  expected output.
- Coverage threshold is 95% lines; keep new code paths covered.

## Lint conventions

- ESLint flat config (`eslint.config.js`): single quotes, 2-space indent, `no-unused-vars`.
- Custom rule enforced in review: rethrow/attach caught errors with `{ cause }`
  (`preserve-caught-error`).

## Examples

Seven self-contained examples under `examples/` (each: `build.mjs`, `src/`, gitignored
`output/`, `README.md`): `js-css-html` (canonical), `pure-js`, `pure-css`,
`inline-style-no-html`, `link-href`, `multi-template` (both `sharedMultiTemplate` modes +
demo page), `trusted-types` (demo page + XSS probe). See `examples/README.md` and
`docs/processing-map.md` (maps every input shape to an example or fixture).

## Documentation map

Start at `docs/index.md`. Key docs: `docs/api.md` (full reference),
`docs/processing-map.md` (input→output cases), `docs/templates.md`,
`docs/trusted-types.md`, `docs/releases/` (history). The root `README.md` is a summary —
keep detail in `docs/`, not the README.

## Release conventions

- Work on `rc-X.Y.Z` branches; commit messages like `@5.0.0 - description`; merge via
  "Merge pull request #NN from localnerve/rc-X.Y.Z".
- Each release adds `docs/releases/X.Y.Z.md` and a bullet in `docs/releases/README.md`.
- Do not commit `tmp/` (untracked session artifacts) or example `output/` dirs.