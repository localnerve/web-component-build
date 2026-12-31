/**
 * Web Component Build
 * 
 * Copyright (c) 2023 - 2025 Alex Grant (@localnerve), LocalNerve LLC
 * Copyrights licensed under the BSD License. See the accompanying LICENSE file for terms.
 */
import { before, after, describe, test } from 'node:test';
import assert from 'node:assert';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import CleanCss from 'clean-css';
import { minify as minifyHtml } from 'html-minifier-terser';
import { minify as minifyJs } from 'terser';
import { parse } from 'node-html-parser';
import { temporaryDirectory } from 'tempy';
import { start as jsdomStart, stop as jsdomStop } from './jsdom.js';
import { build, escapeHtml, trustedHtml, getTrustedPolicy } from '../index.js';
import { injectTokens } from '../lib/replace.js';

const jsReplacementToken = '__JS_REPLACEMENT__';
const thisDir = import.meta.dirname;

/**
 * The container node whose innerHTML becomes the expected html output: the real
 * <body>, an <html> without a <body> (head removed), or the fragment root.
 * Only valid for the well-formed html in fixtures/. It shares a parser with the
 * library, so edge cases belong in integration.spec.js with literal expectations.
 *
 * @param {String} html - html source text.
 * @returns {HTMLElement} the container node.
 */
function bodyContainer (html) {
  const root = parse(html);
  const body = root.querySelector('body');
  if (body) {
    return body;
  }
  const htmlEl = root.querySelector('html');
  if (htmlEl) {
    htmlEl.querySelector('head')?.remove();
    return htmlEl;
  }
  return root;
}

/**
 * Load the fixtures into structures:
 * {
 *   dir-name: {
 *     jsReplacement {Boolean}
 *     types {Array} of file-types (extensions)
 *     minifiers: {
 *       css: {asyncFunction}
 *       js: {asyncFunction}
 *       html: {asyncFunction}
 *     }
 *     file-type: { // [1..n]
 *       filePath {String}
 *       fileContent {String}
 *     }
 *   }
 * }
 * @returns {Object} of dirs and file objects described above
 */
async function loadFixtures () {
  const minifiers = {
    css: async content => new CleanCss().minify(content).styles,
    js: async (content, opts = {
      ecma: 2022
    }) => (await minifyJs(content, opts)).code,
    html: async content => minifyHtml(content, {
      minifyJS: true,
      minifyCSS: true,
      collapseWhitespace: true,
      removeAttributeQuotes: true,
      removeComments: true
    })
  };
  const passThru = {
    css: async css => css,
    js: async js => js,
    html: async html => html
  }
  const fixtures = {};
  const files = await fs.readdir(path.join(thisDir, 'fixtures'), {
    recursive: true
  });

  for (const file in files) {
    const name = files[file];
    const filePath = path.join(thisDir, 'fixtures', name);
    const stats = await fs.stat(filePath);

    if (stats.isDirectory()) {
      fixtures[name] = {
        jsReplacement: false,
        types: [],
        minifiers: name.includes('passthru') ? passThru : minifiers
      };
    } else {
      const key = path.dirname(name);
      const type = path.extname(name).slice(1);
      const fileContent = await fs.readFile(filePath, { encoding: 'utf8' });
      if (!fixtures[key].jsReplacement && type === 'js') {
        fixtures[key].jsReplacement = fileContent.includes(jsReplacementToken);
      }
      fixtures[key].types.push(type);
      fixtures[key][type] = {
        filePath,
        fileContent
      };
    }
  }

  return fixtures;
}

/**
 * Create the array of test spec objects. spec objects:
 * {
 *   name {String} The name of the fixture
 *   outputDir {String} The outputDir for the test results
 *   options: {
 *     jsPath {String} The full path to the js fixture file
 *     cssPath {String} The full path to the css fixture file
 *     htmlPath {String} The full path to the html fixture file
 *     cssLinkHref {String} The href to a css resource
 *     jsReplacement {String}
 *   }
 *   output: {
 *     css {String}
 *     js {String}
 *     html {String}
 *     cssPath {String}
 *     jsPath {String}
 *     htmlPath {String}
 *   }
 * }
 * @param {Object} fixtures - The object of fixtures.
 * @param {String} outputDirBase - The base output directory.
 * @returns {Array} of spec objects described above.
 */
async function makeSpecs (fixtures, outputDirBase) {
  const specs = [];
  
  for (const fixtureName in fixtures) {
    const fixture = fixtures[fixtureName];
    const outputDir = path.join(outputDirBase, fixtureName);
    const spec = {
      name: fixtureName,
      outputDir,
      options: {},
      output: {}
    };
    let link, jsStage;

    fs.mkdir(outputDir, { recursive: true });

    if(fixtureName.includes('passthru')) {
      spec.options.minifySkip = true;
    }

    if (fixture.types.includes('js')) {
      spec.options.jsPath = fixture.js.filePath;
      spec.output.jsPath =
        path.join(outputDir, path.basename(fixture.js.filePath));
    }
  
    if (fixture.types.includes('css')) {
      spec.options.cssPath = fixture.css.filePath;
      spec.output.css = await fixture.minifiers.css(fixture.css.fileContent);
      spec.output.cssPath =
        path.join(outputDir, path.basename(fixture.css.filePath));
    }
  
    if (fixture.types.includes('link')) {
      link = fixture.link.fileContent;
    }

    // v4: express html + token as a single-element templates entry (or an
    // html-only entry when there is no token). Pure js/css fixtures get none.
    const hasHtmlFixture = fixture.types.includes('html');
    if (hasHtmlFixture || fixture.jsReplacement) {
      const htmlName = hasHtmlFixture ? 'index' : 'template-0';
      const linkHref = link
        ? (link.match(/href="(?<href>[^"]+)"/) || {}).groups?.href
        : undefined;
      spec.options.templates = [{
        name: htmlName,
        htmlPath: hasHtmlFixture ? fixture.html.filePath : undefined,
        token: fixture.jsReplacement ? jsReplacementToken : undefined,
        cssLinkHref: linkHref
      }];
      spec.output.htmlName = htmlName;

      if (hasHtmlFixture) {
        const body = bodyContainer(fixture.html.fileContent);
        if (spec.output.css) {
          body.prepend(`<style>${spec.output.css}</style>`);
        }
        if (linkHref) {
          body.prepend(`<link href="${linkHref}" rel="stylesheet">`);
        }
        spec.output.html = await fixture.minifiers.html(body.innerHTML);
        spec.output.htmlPath = path.join(outputDir, `${htmlName}.html`);
      }

      if (fixture.jsReplacement) {
        let payload;
        if (spec.output.html) {
          payload = spec.output.html;
        } else if (spec.output.css) {
          payload = `<style>${spec.output.css}</style>`;
        } else if (link) {
          payload = link;
        }
        if (payload !== undefined) {
          jsStage = injectTokens(
            fixture.js.fileContent, [{ pattern: jsReplacementToken, payload }]
          );
        }
      }
    }

    if (fixture.types.includes('js')) {
      spec.output.js = await fixture.minifiers.js(
        jsStage || fixture.js.fileContent
      );
    }

    specs.push(spec);
  }

  return specs;
}

async function verify (name, outputDir, options, output) {
  let result;
  try {
    result = await build(outputDir, options);
  } catch (e) {
    if (name.includes('bad-input')) {
      return;
    }
    throw e;
  }

  const [css, js] = await Promise.all([result.getCss(), result.getJs()]);
  const htmlEntry = output.htmlName ? result.html[output.htmlName] : undefined;
  const html = htmlEntry ? await htmlEntry.getHtml() : undefined;

  // compare html embedded css with css fragment
  if (html) {
    const m = /<style>(?<htmlcss>[^<]+)/mg.exec(html);
    const htmlcss = m?.groups?.htmlcss;
    assert.strictEqual(htmlcss, css);
  }

  assert.strictEqual(css, output.css);
  assert.strictEqual(html, output.html);
  assert.strictEqual(js, output.js);

  assert.ok(name.includes('js') ? js !== undefined : js === undefined);
  assert.ok(name.includes('css') ? css !== undefined : css === undefined);
  assert.ok(name.includes('html') ? html !== undefined : html === undefined);

  assert.strictEqual(result.cssPath, output.cssPath);
  if (output.htmlPath) {
    assert.strictEqual(htmlEntry.path, output.htmlPath);
  }
  assert.strictEqual(result.jsPath, output.jsPath);
}

const outputDir = temporaryDirectory();
const specs = await makeSpecs(await loadFixtures(), outputDir);

describe('web-component-build', async () => {
  after(async () => {
    await fs.rm(outputDir, { recursive: true, force: true });
  });

  test('no args throws', async () => {
    await assert.rejects(build(), /Did you forget something/);
  });

  test('non-array templates throws', async () => {
    await assert.rejects(
      build('some/path', { jsPath: 'x.js', templates: 'nope' }),
      /must be an array/
    );
  });

  test('flat htmlPath/jsReplacement options are removed in v4', async () => {
    await assert.rejects(async () => {
      await build('some/path', {
        cssPath: 'some/path/to/file.css',
        jsReplacement: 'somereplacement'
      });
    }, /removed the flat/);
  });

  test('token without jsPath throws', async () => {
    await assert.rejects(async () => {
      await build('some/path', { templates: [{ token: '__X__' }] });
    }, /Did you forget 'jsPath'/);
  });

  for (const { name, outputDir: outDir, options, output } of specs) {
    test(`${name}`, async () => {
      await verify(name, outDir, options, output);
    });
  }
});

describe('browser-helpers', () => {

  describe('trusted types', () => {
    test('trusted type exports exist', () => {
      assert.ok(typeof escapeHtml === 'function');
      assert.ok(typeof getTrustedPolicy === 'function');
      assert.ok(typeof trustedHtml === 'function');
    });

    test('escapeHtml html', () => {
      assert.match(escapeHtml('<html>'), /&lt;html&gt;/);
    });

    test('escapeHtml html null', () => {
      assert.ok(escapeHtml(null) === '');
    });

    test('escapeHtml html undefined', () => {
      assert.ok(escapeHtml() === '');
    });

    test('escapeHtml html passthru', () => {
      const input = 'slug';
      assert.ok(escapeHtml(input) === input);
    });

    test('getTrustedPolicy non browser', () => {
      assert.ok(getTrustedPolicy('name') === null);
    });

    test('trustedHtml passThru', () => {
      const input = 'slug';
      assert.ok(trustedHtml('name', input) === input);
    });

    describe('window', () => {
      const html = '<html>';
      const policy = {
        createHTML: () => html
      };
      let jsdomResult;
    
      before(() => {
        jsdomResult = jsdomStart(false, false, {
          trustedTypes: {
            createPolicy: () => policy
          }
        });
      });

      after(() => {
        jsdomStop(jsdomResult);
      });

      test('getTrustedPolicy, trustedHtml browser', () => {
        const policyName = 'policyName';
        assert.ok(getTrustedPolicy(policyName) === policy);
        assert.ok(trustedHtml(policyName) === html)
      });
    });
  });
});
