# Release Notes

Release notes for `@localnerve/web-component-build`, newest first.

- [v6.0.1](./6.0.1.md) — the v6 release, replaces 6.0.0: fixes its html regressions (dropped unclosed elements, comments, and content outside of body; failure on a literal `<`), a token with nothing to inject throws, shared css/link and css minification fixes
- [v6.0.0](./6.0.0.md) — **do not use, replaced by 6.0.1**; cheerio → node-html-parser swap; html serialization contract changes (self-closing custom elements, valueless attributes, entities, template preservation); no API changes
- [v5.0.0](./5.0.0.md) — html-minifier-terser 8 upgrade (Node >=22.12.0, attribute-value normalization), documentation restructure
- [v4.0.0](./4.0.0.md) — breaking API changes: `templates` is the API, named html map, `sharedMultiTemplate`, upfront `outputDir` validation
- [v3.5.0](./3.5.0.md) — syntax-aware (acorn) template injection, multi-template support

Full documentation directory: [`docs/index.md`](../index.md).
