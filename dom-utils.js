/**
 * dom-utils.js
 * Minimal, dependency-free helpers for building DOM nodes safely. All
 * dynamic/user- or API-sourced text goes through textContent (never
 * innerHTML), which prevents that text from ever being parsed as markup —
 * the standard defense against DOM-based XSS.
 */

window.DV = window.DV || {};

(function (ns) {
  "use strict";

  /**
   * @param {string} tag
   * @param {object} [options]
   * @param {string|string[]} [options.className]
   * @param {string} [options.text] - set via textContent, never parsed as HTML
   * @param {object} [options.attrs]
   * @returns {HTMLElement}
   */
  function createEl(tag, options) {
    const opts = options || {};
    const el = document.createElement(tag);
    if (opts.className) {
      const classes = Array.isArray(opts.className)
        ? opts.className
        : opts.className.split(/\s+/).filter(Boolean);
      el.classList.add.apply(el.classList, classes);
    }
    if (opts.text !== undefined) {
      el.textContent = opts.text;
    }
    if (opts.attrs) {
      Object.keys(opts.attrs).forEach(function (key) {
        el.setAttribute(key, opts.attrs[key]);
      });
    }
    return el;
  }

  function clearChildren(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function appendChildren(parent, children) {
    children.forEach(function (child) {
      parent.appendChild(child);
    });
  }

  ns.dom = { createEl: createEl, clearChildren: clearChildren, appendChildren: appendChildren };
})(window.DV);
