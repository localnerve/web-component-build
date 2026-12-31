/**
 * Web Component Build
 * Reduce template html source to its body-level content.
 *
 * Copyright (c) 2023 - 2026 Alex Grant (@localnerve), LocalNerve LLC
 * Copyrights licensed under the BSD License. See the accompanying LICENSE file for terms.
 */
import { NodeType, parse } from 'node-html-parser';

// Elements whose content is text, not markup. Overrides the node-html-parser
// default, which also treats <pre> as raw text and hides the markup inside it.
const rawTextElements = {
  script: true,
  style: true,
  textarea: true,
  title: true,
  iframe: true,
  xmp: true,
  noscript: true,
  noembed: true,
  noframes: true
};

// By default node-html-parser drops comments and elements left open at the end
// of the source, and ignores end tags that don't match the innermost element.
const parseOptions = {
  comment: true,
  parseNoneClosedTags: true,
  closeAllByClosing: true,
  blockTextElements: rawTextElements
};

const metadataRe = /^(?:base|link|meta|noscript|script|style|template|title)$/;
const documentRe = /^(?:html|head|body)$/;
const cdataRe = /^<!\[CDATA\[([\s\S]*?)(?:\]\]>)?$/;

const isElement = node => node.nodeType === NodeType.ELEMENT_NODE;
const isText = node => node.nodeType === NodeType.TEXT_NODE;

/**
 * Escape literal "<" characters in text. A browser shows "1 < 2" as written, but
 * html-minifier-terser rejects it.
 *
 * @param {HTMLElement} parent - The element to process, including descendants.
 * @param {Boolean} [foreign] - True when inside svg or math.
 */
function escapeText (parent, foreign = false) {
  for (const node of parent.childNodes) {
    if (isElement(node)) {
      escapeText(node, foreign || /^(?:svg|math)$/.test(node.localName));
    } else if (isText(node)) {
      const parentName = parent.rawTagName ? parent.localName : '';
      const cdata = foreign && node.rawText.match(cdataRe);
      if (parentName === 'textarea') {
        node.rawText = node.rawText.replace(/</g, '&lt;');
      } else if (parentName === 'title' || !(parentName in rawTextElements)) {
        // Leaves doctypes and template delimiters such as "<%" and "<?" alone.
        node.rawText = cdata
          ? cdata[1].replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          : node.rawText.replace(/<(?![a-z/!?%])/gi, '&lt;');
      }
    }
  }
}

/**
 * Collect the nodes a browser would place in the body of a full document. Content
 * outside of <body> is kept; doctype, head metadata, and comments around it are not.
 *
 * @param {HTMLElement} root - The parsed document root.
 * @returns {Array} The body-level nodes, in source order.
 */
function documentNodes (root) {
  const nodes = [];
  const find = (parent, name) => parent.childNodes.find(
    node => isElement(node) && node.localName === name
  );
  const html = find(root, 'html') || root;
  const head = find(html, 'head');
  const hasBody = !!(find(html, 'body') || (head && find(head, 'body')));

  (function collect (parent, inHead) {
    for (const node of parent.childNodes) {
      if (isElement(node)) {
        const name = node.localName;
        if (name === 'body') {
          nodes.push(...node.childNodes);
        } else if (documentRe.test(name)) {
          // The head can hold body-level content when its end tag is omitted.
          collect(node, name === 'head');
        } else if (nodes.length > 0 || !metadataRe.test(name) ||
            !(inHead || hasBody || /^(?:base|meta|title)$/.test(name))) {
          nodes.push(node);
        }
      } else if (isText(node)) {
        node.rawText = node.rawText.replace(/^\s*<!doctype[^>]*>/i, '');
        if (node.rawText.trim() || (nodes.length > 0 && !hasBody)) {
          nodes.push(node);
        }
      } else if (nodes.length > 0 && !hasBody) {
        nodes.push(node);
      }
    }
  })(root, false);

  return nodes;
}

/**
 * Get the body-level content of html source.
 * - a document (has a top-level <html>, <head>, or <body>) is reduced to the
 *   content a browser would place in its body;
 * - a fragment is used as-is.
 *
 * @param {String} source - html source text.
 * @returns {String} The body-level html.
 */
export function bodyHtml (source) {
  const root = parse(source, parseOptions);
  escapeText(root);

  const isDocument = root.childNodes.some(
    node => isElement(node) && documentRe.test(node.localName)
  );
  return (isDocument ? documentNodes(root) : root.childNodes).join('');
}
