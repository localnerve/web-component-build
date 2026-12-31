/**
 * Web Component Build - v4.0.0 integration tests (forward-looking)
 *
 * These tests exercise the syntax-aware injection end-to-end through build().
 * They are behavior-based: the emitted javascript is parsed with acorn and the
 * value of each injected literal is compared to the exact html that was written
 * to disk.
 *
 * Copyright (c) 2023 - 2026 Alex Grant (@localnerve), LocalNerve LLC
 * Copyrights licensed under the BSD License. See the accompanying LICENSE file for terms.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import * as acorn from 'acorn';
import { build } from '../index.js';

const TOKEN = '__JS_REPLACEMENT__';

async function tempDir () {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wcb-400-'));
  return dir;
}

/** Write a file under dir, returning its full path. */
async function writeFile (dir, name, content) {
  const p = path.join(dir, name);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, content, 'utf8');
  return p;
}

/** Return the values of all string/template literals in code containing `needle`. */
function literalValues (code, needle) {
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  const out = [];
  (function walk (node) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'Literal' && typeof node.value === 'string' && node.value.includes(needle)) {
      out.push(node.value);
    } else if (node.type === 'TemplateLiteral') {
      const quasi = node.quasis.find(q => q.value.cooked && q.value.cooked.includes(needle));
      if (quasi) out.push(quasi.value.cooked);
    }
    for (const key in node) {
      const value = node[key];
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value.type === 'string') walk(value);
    }
  })(ast);
  return out;
}

describe('v4.0.0 quote-robust injection', () => {
  test('single-quoted token: html/css with quotes, backticks, apostrophes round-trip', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      `class C extends HTMLElement {\n  connectedCallback () {\n    this.shadowRoot.innerHTML = '${TOKEN}';\n  }\n}\ncustomElements.define('c', C);\n`);
    const htmlPath = await writeFile(dir, 'index.html',
      '<div class="box">\n  <li>It\'s a "quoted" `tick` &amp; more</li>\n</div>');
    const cssPath = await writeFile(dir, 'index.css',
      '.box::before { content: "hello"; font-family: \'Fira Code\'; }\n.box{color:red}');

    const result = await build(dir, {
      jsPath, cssPath,
      templates: [{ name: 'index', htmlPath, token: TOKEN }]
    });

    const [js, html] = await Promise.all([result.getJs(), result.html.index.getHtml()]);
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' }); // must parse
    assert.strictEqual(html.length > 0, true);
    // the injected literal value is EXACTLY the html written to disk
    const values = literalValues(js, '<div');
    assert.strictEqual(values.length, 1);
    assert.strictEqual(values[0], html);

    await fs.rm(dir, { recursive: true, force: true });
  });

  test('double-quoted token round-trips', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      `class C extends HTMLElement {\n  connectedCallback () { this.shadowRoot.innerHTML = "${TOKEN}"; }\n}`);
    const htmlPath = await writeFile(dir, 'index.html', '<p>It\'s "here" `ok`</p>');

    const result = await build(dir, {
      jsPath,
      templates: [{ name: 'index', htmlPath, token: TOKEN }]
    });
    const [js, html] = await Promise.all([result.getJs(), result.html.index.getHtml()]);
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });
    assert.strictEqual(literalValues(js, '<p>')[0], html);

    await fs.rm(dir, { recursive: true, force: true });
  });

  test('template-literal token round-trips', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      'class C extends HTMLElement {\n  connectedCallback () { this.shadowRoot.innerHTML = `' + TOKEN + '`; }\n}');
    const htmlPath = await writeFile(dir, 'index.html', '<p>It\'s "here" `ok`</p>');

    const result = await build(dir, {
      jsPath,
      templates: [{ name: 'index', htmlPath, token: TOKEN }]
    });
    const [js, html] = await Promise.all([result.getJs(), result.html.index.getHtml()]);
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });
    assert.strictEqual(literalValues(js, '<p>')[0], html);

    await fs.rm(dir, { recursive: true, force: true });
  });

  test('css-only (no html) with quoted css content round-trips', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      `class C extends HTMLElement {\n  connectedCallback () { this.shadowRoot.innerHTML = '${TOKEN}'; }\n}`);
    const cssPath = await writeFile(dir, 'index.css', '.a::before{content:"x"}');

    const result = await build(dir, {
      jsPath, cssPath,
      templates: [{ name: 'inline', token: TOKEN }]
    });
    const [js, css] = await Promise.all([result.getJs(), result.getCss()]);
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });
    assert.strictEqual(literalValues(js, '<style>')[0], `<style>${css}</style>`);

    await fs.rm(dir, { recursive: true, force: true });
  });
});

describe('v4.0.0 multi-template (templates option)', () => {
  test('three templates share one css (default sharedMultiTemplate "first"); each round-trips into its token', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      'class C extends HTMLElement {\n' +
      '  connectedCallback () {\n' +
      '    this.default = \'__TPL_DEFAULT__\';\n' +
      '    this.error = \'__TPL_ERROR__\';\n' +
      '    this.empty = \'__TPL_EMPTY__\';\n' +
      '  }\n}\ncustomElements.define(\'c\', C);\n');
    const cssPath = await writeFile(dir, 'index.css', '.base{color:blue} .err{content:\'!\'}');
    const defaultHtml = await writeFile(dir, 'default.html', '<div class="base">It\'s the "default" `state`</div>');
    const errorHtml = await writeFile(dir, 'error.html', '<p class="err">Something went wrong</p>');
    const emptyHtml = await writeFile(dir, 'empty.html', '<p>Nothing here</p>');

    const result = await build(dir, {
      jsPath, cssPath,
      templates: [
        { name: 'default', htmlPath: defaultHtml, token: '__TPL_DEFAULT__' },
        { name: 'error', htmlPath: errorHtml, token: '__TPL_ERROR__' },
        { name: 'empty', htmlPath: emptyHtml, token: '__TPL_EMPTY__' }
      ]
    });

    const js = await result.getJs();
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });

    assert.deepStrictEqual(Object.keys(result.html), ['default', 'error', 'empty']);

    for (const name of ['default', 'error', 'empty']) {
      const entry = result.html[name];
      assert.strictEqual(entry.name, name);
      const onDisk = await fs.readFile(entry.path, 'utf8');
      assert.strictEqual(await entry.getHtml(), onDisk);
      // the exact html written to disk is what lives in the component's JS
      const needle = name === 'default' ? '<div' : (name === 'error' ? 'went wrong' : 'Nothing here');
      assert.strictEqual(literalValues(js, needle)[0], onDisk);
    }

    // default sharedMultiTemplate is "first": the shared css is embedded only in the
    // first template that uses it, so later templates stay style-free.
    const [diskDefault, diskError, diskEmpty] = await Promise.all([
      fs.readFile(result.html.default.path, 'utf8'),
      fs.readFile(result.html.error.path, 'utf8'),
      fs.readFile(result.html.empty.path, 'utf8')
    ]);
    assert.ok(diskDefault.includes('<style>'), 'first template embeds shared css');
    assert.ok(!diskError.includes('<style>'), 'second template does not re-embed shared css');
    assert.ok(!diskEmpty.includes('<style>'), 'third template does not re-embed shared css');

    await fs.rm(dir, { recursive: true, force: true });
  });

  test('sharedMultiTemplate "every" embeds the shared css in each template', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      'class C extends HTMLElement {\n' +
      '  connectedCallback () {\n' +
      '    this.default = \'__TPL_DEFAULT__\';\n' +
      '    this.error = \'__TPL_ERROR__\';\n' +
      '  }\n}\ncustomElements.define(\'c\', C);\n');
    const cssPath = await writeFile(dir, 'index.css', '.base{color:blue}');
    const defaultHtml = await writeFile(dir, 'default.html', '<div class="base">default</div>');
    const errorHtml = await writeFile(dir, 'error.html', '<p>Something went wrong</p>');

    const result = await build(dir, {
      jsPath, cssPath,
      sharedMultiTemplate: 'every',
      templates: [
        { name: 'default', htmlPath: defaultHtml, token: '__TPL_DEFAULT__' },
        { name: 'error', htmlPath: errorHtml, token: '__TPL_ERROR__' }
      ]
    });

    const js = await result.getJs();
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });

    const [onDiskDefault, onDiskError] = await Promise.all([
      fs.readFile(result.html.default.path, 'utf8'),
      fs.readFile(result.html.error.path, 'utf8')
    ]);
    const EVERY = 'every';
    assert.ok(onDiskDefault.includes('<style>'), `${EVERY}: first template embeds shared css`);
    assert.ok(onDiskError.includes('<style>'), `${EVERY}: second template re-embeds shared css`);
    assert.strictEqual(literalValues(js, '<div')[0], onDiskDefault);
    assert.strictEqual(literalValues(js, 'went wrong')[0], onDiskError);

    await fs.rm(dir, { recursive: true, force: true });
  });

  test('per-template cssLinkHref override while others use shared', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      'class C extends HTMLElement {\n' +
      '  connectedCallback () {\n' +
      '    this.a = \'__A__\';\n' +
      '    this.b = \'__B__\';\n' +
      '  }\n}');
    const aHtml = await writeFile(dir, 'a.html', '<p>a</p>');
    const bHtml = await writeFile(dir, 'b.html', '<p>b</p>');

    const result = await build(dir, {
      jsPath,
      cssLinkHref: '//shared.css',
      templates: [
        { name: 'a', htmlPath: aHtml, token: '__A__' },
        { name: 'b', htmlPath: bHtml, token: '__B__', cssLinkHref: '//other.css' }
      ]
    });

    const a = await fs.readFile(result.html.a.path, 'utf8');
    const b = await fs.readFile(result.html.b.path, 'utf8');
    assert.ok(a.includes('//shared.css'), 'template a uses shared href');
    assert.ok(!a.includes('//other.css'));
    assert.ok(b.includes('//other.css'), 'template b uses its own href');
    assert.ok(!b.includes('//shared.css'));

    const js = await result.getJs();
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });

    await fs.rm(dir, { recursive: true, force: true });
  });

  test('per-template cssPath override while others use shared css', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js',
      'class C extends HTMLElement {\n' +
      '  connectedCallback () {\n' +
      '    this.a = \'__A__\';\n' +
      '    this.b = \'__B__\';\n' +
      '  }\n}');
    const sharedCss = await writeFile(dir, 'shared.css', '.s{color:blue}');
    const ownCss = await writeFile(dir, 'own.css', '.o{color:red}');
    const aHtml = await writeFile(dir, 'a.html', '<p>a</p>');
    const bHtml = await writeFile(dir, 'b.html', '<p>b</p>');

    const result = await build(dir, {
      jsPath,
      cssPath: sharedCss,
      templates: [
        { name: 'a', htmlPath: aHtml, token: '__A__' },
        { name: 'b', htmlPath: bHtml, token: '__B__', cssPath: ownCss }
      ]
    });

    const a = await fs.readFile(result.html.a.path, 'utf8');
    const b = await fs.readFile(result.html.b.path, 'utf8');
    // clean-css rewrites color names (blue -> #00f), so assert on the selectors
    assert.ok(a.includes('.s{'), 'template a embeds shared css selector');
    assert.ok(!a.includes('.o{'));
    assert.ok(b.includes('.o{'), 'template b embeds its own css selector');
    assert.ok(!b.includes('.s{'));

    const js = await result.getJs();
    acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });

    await fs.rm(dir, { recursive: true, force: true });
  });

  test('throws on duplicate html output names', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js', 'class C{}\n');
    const aHtml = await writeFile(dir, 'a/index.html', '<p>a</p>');
    const bHtml = await writeFile(dir, 'b/index.html', '<p>b</p>');

    await assert.rejects(
      build(dir, {
        jsPath,
        templates: [
          { htmlPath: aHtml, token: '__A__' },
          { htmlPath: bHtml, token: '__B__' }
        ]
      }),
      /Duplicate html output name/
    );

    await fs.rm(dir, { recursive: true, force: true });
  });
});

describe('v4.0.0 validation and error paths', () => {
  test('throws when nothing meaningful is supplied', async () => {
    await assert.rejects(build('/nonexistent/out', {}), /Did you forget something/);
  });

  test('throws upfront when outputDir does not exist', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js', 'class C extends HTMLElement {}');
    const missing = path.join(dir, 'no-such-output-dir');
    await assert.rejects(
      build(missing, { jsPath }),
      /outputDir does not exist/
    );
    // the error is thrown before anything is written or read beyond validation
    const files = (await fs.readdir(dir)).filter(f => f !== 'component.js');
    assert.deepStrictEqual(files, []);
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('throws when outputDir is not a directory', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js', 'class C extends HTMLElement {}');
    await assert.rejects(
      build(jsPath, { jsPath }),
      /outputDir is not a directory/
    );
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('throws when templates is not an array', async () => {
    await assert.rejects(
      build('/nonexistent/out', { jsPath: 'x.js', templates: 'nope' }),
      /must be an array/
    );
  });

  test('throws on an invalid sharedMultiTemplate value', async () => {
    await assert.rejects(
      build('/nonexistent/out', { jsPath: 'x.js', templates: [], sharedMultiTemplate: 'all' }),
      /"sharedMultiTemplate" must be "first" or "every"/
    );
  });

  test('throws on removed flat options with a migration message', async () => {
    await assert.rejects(
      build('/nonexistent/out', { htmlPath: 'index.html' }),
      /removed the flat/
    );
  });

  test('throws when a token is supplied without jsPath', async () => {
    const dir = await tempDir();
    const htmlPath = await writeFile(dir, 'index.html', '<p>x</p>');
    await assert.rejects(
      build(dir, { templates: [{ name: 'index', htmlPath, token: TOKEN }] }),
      /Did you forget 'jsPath'/
    );
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('throws when a token is not present in the javascript', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'component.js', 'class C extends HTMLElement {}');
    const htmlPath = await writeFile(dir, 'index.html', '<p>x</p>');
    await assert.rejects(
      build(dir, { jsPath, templates: [{ name: 'index', htmlPath, token: TOKEN }] }),
      /not found in javascript source/
    );
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('html-only component (no js/css) writes html and returns no js', async () => {
    const dir = await tempDir();
    const htmlPath = await writeFile(dir, 'index.html', '<p>just html</p>');
    const result = await build(dir, { templates: [{ name: 'index', htmlPath }] });
    assert.strictEqual(await result.getJs(), undefined);
    assert.ok((await result.html.index.getHtml()).includes('just html'));
    assert.deepStrictEqual(Object.keys(result.html), ['index']);
    await fs.rm(dir, { recursive: true, force: true });
  });
});

describe('v6.0.0 node-html-parser html contract', () => {
  // The html pipeline serializes through node-html-parser instead of cheerio.
  // These cases pin the observable contract; minifySkip keeps output byte-exact.

  test('self-closing custom element stays empty and does not nest following siblings', async () => {
    const dir = await tempDir();
    const htmlPath = await writeFile(dir, 'index.html', '<body><my-el/><p>after</p></body>');
    const result = await build(dir, {
      templates: [{ name: 'index', htmlPath }],
      minifySkip: true
    });
    const html = await result.html.index.getHtml();
    assert.strictEqual(html, '<my-el></my-el><p>after</p>');
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('fragment input (no html/body) round-trips with shared css prepended', async () => {
    const dir = await tempDir();
    const cssPath = await writeFile(dir, 'style.css', 'p { color: red; }');
    const htmlPath = await writeFile(dir, 'index.html', '<p>hi</p>');
    const result = await build(dir, {
      cssPath,
      templates: [{ name: 'index', htmlPath }]
    });
    const html = await result.html.index.getHtml();
    assert.strictEqual(html, '<style>p{color:red}</style><p>hi</p>');
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('html without body keeps body-level content and drops head', async () => {
    const dir = await tempDir();
    const htmlPath = await writeFile(
      dir, 'index.html', '<html><head><title>t</title></head><p>x</p></html>'
    );
    const result = await build(dir, {
      templates: [{ name: 'index', htmlPath }],
      minifySkip: true
    });
    const html = await result.html.index.getHtml();
    assert.strictEqual(html, '<p>x</p>');
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('valueless attributes and named entities are preserved as written', async () => {
    const dir = await tempDir();
    const htmlPath = await writeFile(
      dir, 'index.html', '<body><input data-label><p>a &mdash; b</p></body>'
    );
    const result = await build(dir, {
      templates: [{ name: 'index', htmlPath }],
      minifySkip: true
    });
    const html = await result.html.index.getHtml();
    assert.strictEqual(html, '<input data-label><p>a &mdash; b</p>');
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('template element contents are preserved', async () => {
    const dir = await tempDir();
    const htmlPath = await writeFile(
      dir, 'index.html', '<body><template><p id="t">x</p></template></body>'
    );
    const result = await build(dir, {
      templates: [{ name: 'index', htmlPath }],
      minifySkip: true
    });
    const html = await result.html.index.getHtml();
    assert.strictEqual(html, '<template><p id="t">x</p></template>');
    await fs.rm(dir, { recursive: true, force: true });
  });
});

describe('v6.0.1 html pipeline regressions', () => {
  // Expected values are literals on purpose: deriving them with the same parser
  // the library uses would hide parser mistakes.

  async function buildHtml (source, options = {}) {
    const dir = await tempDir();
    try {
      const htmlPath = await writeFile(dir, 'src/index.html', source);
      const result = await build(dir, {
        templates: [{ name: 'index', htmlPath }], ...options
      });
      return await result.html.index.getHtml();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }

  function cases (list, options) {
    for (const [name, source, expected] of list) {
      test(name, async () => {
        assert.strictEqual(await buildHtml(source, options), expected);
      });
    }
  }

  describe('elements with missing end tags are kept', () => {
    cases([
      ['open at end of source', '<html><body><p class="q">x', '<p class=q>x</p>'],
      ['last list item', '<ul><li class="z">a', '<ul><li class=z>a</li></ul>'],
      ['closed by parent end tag', '<body><div><span class="s">x</div><p>y</p></body>',
        '<div><span class=s>x</span></div><p>y</p>'],
      ['nested same-name elements', '<body><div class="a"><div class="b">x</div></body>',
        '<div class=a><div class=b>x</div></div>'],
      ['inside pre', '<div><pre><b class="x">b</div>', '<div><pre><b class=x>b</b></pre></div>']
    ]);
  });

  describe('comments follow the minifier options', () => {
    cases([
      ['plain comments are removed by default', '<body><!-- c --><p>x</p></body>', '<p>x</p>'],
      ['license comments are kept', '<body><!--! c --><p>x</p></body>', '<!--! c --><p>x</p>'],
      ['conditional comments are kept', '<body><!--[if IE]><p>i</p><![endif]--><p>x</p></body>',
        '<!--[if IE]><p>i</p><![endif]--><p>x</p>'],
      ['htmlmin:ignore protects its content',
        '<body><!-- htmlmin:ignore --><p class="a">  x   y </p><!-- htmlmin:ignore --></body>',
        '<p class="a">  x   y </p>']
    ]);
    cases([
      ['comments are kept without removeComments', '<body><p>a<!-- c --></p></body>', '<p>a<!-- c --></p>']
    ], { htmlminOptions: { collapseWhitespace: true } });
    cases([
      ['comments are kept with minifySkip', '<body><!-- c --><p>x</p></body>', '<!-- c --><p>x</p>']
    ], { minifySkip: true });
  });

  describe('literal "<" in text is escaped', () => {
    cases([
      ['paragraph', '<p>1 < 2</p>', '<p>1 &lt; 2</p>'],
      ['pre', '<pre>1 < 2 <b>b</b></pre>', '<pre>1 &lt; 2 <b>b</b></pre>'],
      ['textarea', '<div><textarea>a <b> c</textarea></div>', '<div><textarea>a &lt;b> c</textarea></div>'],
      ['svg title', '<svg><title>1 < 2</title></svg>', '<svg><title>1 &lt; 2</title></svg>'],
      ['svg cdata', '<svg><text><![CDATA[a<b & c]]></text></svg>', '<svg><text>a&lt;b &amp; c</text></svg>']
    ], { minifySkip: true });
    cases([
      ['does not throw when minified', '<p>1 < 2</p>', '<p>1 &lt; 2</p>'],
      ['script content is untouched', '<body><script>a<2&&b()</script></body>', '<script>a<2&&b()</script>'],
      ['template delimiters are untouched', '<p><%= a %></p>', '<p><%= a %></p>']
    ]);
  });

  describe('documents are reduced to their body-level content', () => {
    cases([
      ['content after body', '<html><body><p>x</p></body><script>s()</script></html>',
        '<p>x</p><script>s()</script>'],
      ['content after html', '<html><body><p>x</p></body></html><div>y</div>', '<p>x</p><div>y</div>'],
      ['text after body', '<body>x</body>tail', 'xtail'],
      ['content before body', '<html><div>z</div><body><p>x</p></body></html>', '<div>z</div><p>x</p>'],
      ['metadata before body is dropped', '<html><style>p{}</style><body><p>x</p></body></html>', '<p>x</p>'],
      ['body in a head with no end tag', '<html><head><title>t</title><body><p>x</p></body></html>', '<p>x</p>'],
      ['no body, head has no end tag', '<!doctype html><html><head><title>t</title><p>x</p></html>', '<p>x</p>'],
      ['no body or head', '<html><title>t</title><style>p{color:red}</style><p>x</p></html>',
        '<style>p{color:red}</style><p>x</p>'],
      ['comments around the body are dropped', '<!--! a --><html><body>x</body><!--! b --></html>', 'x'],
      ['comments with no body are kept', '<html><p>a</p><!--! c --><p>b</p></html>', '<p>a</p><!--! c --><p>b</p>'],
      ['body nested in a template is not the document body',
        '<div><template><body><p>x</p></body></template></div>',
        '<div><template><body><p>x</p></body></template></div>']
    ]);
  });
});

describe('v6.0.1 templates without html', () => {
  const js = 'const a = \'__A__\'; const b = \'__B__\'; console.log(a, b);';

  async function buildJs (options, css = 'a { color: red; }') {
    const dir = await tempDir();
    try {
      const jsPath = await writeFile(dir, 'src/component.js', js);
      const cssPath = await writeFile(dir, 'src/style.css', css);
      const result = await build(dir, {
        jsPath,
        minifySkip: true,
        templates: [{ token: '__A__' }, { token: '__B__' }],
        ...options(cssPath)
      });
      return await result.getJs();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }

  const expected = (a, b) => js.replace('__A__', a).replace('__B__', b);

  test('shared css already embedded: later tokens are replaced with nothing', async () => {
    assert.strictEqual(
      await buildJs(cssPath => ({ cssPath })),
      expected('<style>a { color: red; }</style>', '')
    );
  });

  test('shared link already embedded: later tokens are replaced with nothing', async () => {
    assert.strictEqual(
      await buildJs(() => ({ cssLinkHref: 'a.css' })),
      expected('<link href="a.css" rel="stylesheet" />', '')
    );
  });

  test('css and link are both embedded, link first', async () => {
    assert.strictEqual(
      await buildJs(cssPath => ({ cssPath, cssLinkHref: 'a.css' })),
      expected('<link href="a.css" rel="stylesheet" /><style>a { color: red; }</style>', '')
    );
  });

  test('sharedMultiTemplate "every" fills every token', async () => {
    const style = '<style>a { color: red; }</style>';
    assert.strictEqual(
      await buildJs(cssPath => ({ cssPath, sharedMultiTemplate: 'every' })),
      expected(style, style)
    );
  });

  test('throws when a token has nothing to inject, before writing anything', async () => {
    const dir = await tempDir();
    const jsPath = await writeFile(dir, 'src/component.js', js);
    const cssPath = await writeFile(dir, 'src/style.css', 'a { color: red; }');
    const nothing = /Template "(?:template-1|b)" has a token but nothing to inject/;
    await assert.rejects(build(dir, {
      jsPath, templates: [{ token: '__A__', cssPath }, { token: '__B__' }]
    }), nothing);
    // an override can also turn the shared css off
    await assert.rejects(build(dir, {
      jsPath, cssPath, templates: [{ token: '__A__' }, { name: 'b', token: '__B__', cssPath: '' }]
    }), nothing);
    assert.deepStrictEqual(await fs.readdir(dir), ['src']);
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('empty css replaces the token with nothing', async () => {
    assert.strictEqual(await buildJs(cssPath => ({ cssPath }), ''), expected('', ''));
  });
});

describe('v6.0.1 css found in template html', () => {
  const html = '<style>p {  color : red; }</style><p style="color : red ;">x</p>';

  async function buildHtml (options) {
    const dir = await tempDir();
    try {
      const cssPath = await writeFile(dir, 'src/style.css', 'a { color: red; }');
      const htmlPath = await writeFile(dir, 'src/index.html', html);
      const result = await build(dir, {
        cssPath, templates: [{ name: 'index', htmlPath }], ...options
      });
      return await result.html.index.getHtml();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }

  const minified = '<style>a{color:red}</style><style>p{color:red}</style><p style=color:red>x</p>';

  test('is minified without cleancssOptions', async () => {
    assert.strictEqual(await buildHtml(), minified);
  });

  test('is minified with cleancssOptions', async () => {
    assert.strictEqual(await buildHtml({ cleancssOptions: { level: 1 } }), minified);
  });

  test('is left alone when htmlminOptions does not enable minifyCSS', async () => {
    assert.strictEqual(
      await buildHtml({ htmlminOptions: { collapseWhitespace: true } }),
      '<style>a{color:red}</style><style>p {  color : red; }</style><p style="color : red;">x</p>'
    );
  });
});
