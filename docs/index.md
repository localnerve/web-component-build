# Documentation

Directory of all supporting documentation for `@localnerve/web-component-build`. The [root README](../README.md) is a summary; the detail lives here.

## Guides

| document | contents |
| -------- | -------- |
| [usage.md](./usage.md) | Getting started: why this library exists, install, a complete build, output-directory rules, common recipes, troubleshooting. |
| [api.md](./api.md) | Full API reference: `build(outputDir, options)`, every option (`jsPath`, `cssPath`, `cssLinkHref`, `templates`, `sharedMultiTemplate`, minifier options, `minifySkip`), the `Result` object, and error cases. |
| [templates.md](./templates.md) | Multi-template authoring: the `templates` array, `sharedMultiTemplate` (`"first"` vs `"every"`), per-template css/link overrides, token uniqueness rules, syntax-aware injection. |
| [processing-map.md](./processing-map.md) | Every input → processing → output case (12 shapes plus cross-cutting cases), each linked to a runnable example or test fixture. |
| [trusted-types.md](./trusted-types.md) | Browser runtime helpers (`escapeHtml`, `getTrustedPolicy`, `trustedHtml`) for components that work with and without CSP Trusted Types enforcement. |

## Examples

The [`examples/`](../examples/) directory holds seven self-contained examples (fixtures + `build.mjs` + README each). Start with the [examples index](../examples/README.md):

| example | shows |
| ------- | ----- |
| [js-css-html](../examples/js-css-html/) | the canonical js + css + html build |
| [pure-js](../examples/pure-js/) | javascript-only components |
| [pure-css](../examples/pure-css/) | minify a stylesheet for distribution / CSP hashes |
| [inline-style-no-html](../examples/inline-style-no-html/) | css injected as a bare `<style>` payload, no html file |
| [link-href](../examples/link-href/) | reference an external stylesheet with a `<link>` tag |
| [multi-template](../examples/multi-template/) | several authored states and `sharedMultiTemplate`, with a demo page |
| [trusted-types](../examples/trusted-types/) | components authored against the Trusted Types helpers |

## Releases

Release notes live in [`releases/`](./releases/), newest first — see the [releases index](./releases/README.md):

- [v5.0.0](./releases/5.0.0.md) — html-minifier-terser 8 upgrade, docs restructure
- [v4.0.0](./releases/4.0.0.md) — breaking API changes (`templates` is the API, named html map)
- [v3.5.0](./releases/3.5.0.md) — syntax-aware injection and multi-template support

## For coding agents

[`AGENTS.md`](../AGENTS.md) at the repo root orients AI coding agents: architecture, commands, conventions, and gotchas.