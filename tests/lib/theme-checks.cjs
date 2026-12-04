'use strict';
// Shared Light / Dark / Full Black + WME Studio checks (4.0.1), used by tests/validate.cjs (stable)
// and tests/guided-alpha.cjs (alpha). Pure Node: no browser, no WME.
const assert = require('node:assert/strict');

// Fake document whose <html>/<body> expose attributes and classes.
function docOf(htmlAttrs = {}, htmlClass = '', bodyAttrs = {}, bodyClass = '', withSidebar = false) {
  const sidebar = { id: 'sidebar', getAttribute: () => null, className: '' };
  return {
    documentElement: { getAttribute: (k) => (k in htmlAttrs ? htmlAttrs[k] : null), className: htmlClass },
    body: { getAttribute: (k) => (k in bodyAttrs ? bodyAttrs[k] : null), className: bodyClass },
    querySelector: (sel) => (withSidebar && /#sidebar/.test(sel) ? sidebar : null),
    _sidebar: sidebar
  };
}
// Fake window: OS dark mode always ON, configurable computed backgrounds.
function winOf(bgFor = () => 'rgba(0, 0, 0, 0)') {
  return {
    matchMedia: () => ({ matches: true }),
    getComputedStyle: (el) => ({ backgroundColor: bgFor(el) })
  };
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}
function relLum(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [relLum(a), relLum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
// Extract a `--rmg-*:#hex` token map from the CSS block that starts with `selector{`.
function tokenBlock(source, selector) {
  const start = source.indexOf('`' + selector + '{`');
  assert.ok(start >= 0, `Theme block ${selector} must exist.`);
  const end = source.indexOf('}`', start + selector.length + 3);
  const block = source.slice(start, end);
  const map = {};
  for (const m of block.matchAll(/--(rmg-[a-z0-9-]+):(#[0-9a-fA-F]{3,8})/g)) map[m[1]] = m[2];
  return map;
}

function runThemeChecks(mod, source, label) {
  // 1. Source invariants: no blind OS fallback, Studio vars always with fallback, live observer.
  const resolverSrc = source.slice(source.indexOf('function resolveWmeThemeMode'), source.indexOf('function detectWmeDarkMode'));
  assert.ok(resolverSrc.length > 100, `${label}: resolveWmeThemeMode must exist.`);
  assert.ok(!/matchMedia\([^)]*prefers-color-scheme/.test(source), `${label}: no prefers-color-scheme fallback may remain (vanilla WME is always light).`);
  assert.ok(!/matchMedia/.test(resolverSrc), `${label}: theme resolver must not consult matchMedia.`);
  const noFallback = [...source.matchAll(/var\((--wme-studio-[a-z-]+|--ws-font)\)/g)].map((m) => m[1]);
  assert.deepEqual(noFallback, [], `${label}: every WME Studio variable needs a fallback.`);
  for (const k of ['data-wme-studio', 'data-wme-studio-theme', 'data-wme-studio-compact', 'data-wme-studio-motion', 'wz-theme', 'data-theme']) {
    assert.ok(source.includes(`"${k}"`), `${label}: MutationObserver attributeFilter must include ${k}.`);
  }
  assert.ok(/tabLabelNode\.dataset\.scriptName\s*=/.test(source) && /tabLabelNode\.dataset\.iconUrl\s*=/.test(source),
    `${label}: WME Studio script bar metadata (data-script-name / data-icon-url) must be set on the tab label.`);
  assert.match(source, /^\/\/ @icon\s+data:image\/svg\+xml,/m, `${label}: @icon must be declared.`);
  assert.match(mod.STUDIO_ICON_URL, /^data:image\/svg\+xml,/);

  // 2. OS dark mode but vanilla WME light => light (the reported bug).
  const os = winOf();
  assert.equal(mod.resolveWmeThemeMode(docOf(), os), 'light', `${label}: OS dark + vanilla WME must stay light.`);
  assert.equal(mod.detectWmeDarkMode(docOf(), os), false);
  assert.equal(mod.resolveWmeThemeMode(docOf({ style: 'color-scheme: light dark' }), os), 'light');
  assert.equal(mod.resolveWmeThemeMode(docOf({}, 'map-dark-overlay is-darkish'), os), 'light', 'Partial class names must not match.');
  const whiteBody = winOf((el) => (el && el.className === '' && el.id !== 'sidebar' ? 'rgb(255, 255, 255)' : 'rgba(0, 0, 0, 0)'));
  assert.equal(mod.resolveWmeThemeMode(docOf(), whiteBody), 'light', `${label}: white rendered page + OS dark => light.`);

  // 3. Explicit DOM signals (WME Dark Mode / theme scripts / future native themes).
  assert.equal(mod.resolveWmeThemeMode(docOf({ 'wz-theme': 'dark' }), os), 'dark');
  assert.equal(mod.resolveWmeThemeMode(docOf({ 'wz-theme': 'light' }), os), 'light');
  assert.equal(mod.resolveWmeThemeMode(docOf({ 'data-theme': 'dark' }), os), 'dark');
  assert.equal(mod.resolveWmeThemeMode(docOf({}, '', {}, 'dark-mode'), os), 'dark', 'body.dark-mode => dark');
  assert.equal(mod.resolveWmeThemeMode(docOf({}, 'theme-black'), os), 'black');

  // 4. Official WME Studio attributes (win over everything; absent/paused => ignored).
  for (const t of ['light', 'dark', 'black']) {
    assert.equal(mod.resolveWmeThemeMode(docOf({ 'data-wme-studio': 'on', 'data-wme-studio-theme': t, 'wz-theme': t === 'light' ? 'dark' : 'light' }), os), t,
      `${label}: Studio theme ${t} must win.`);
  }
  assert.equal(mod.resolveWmeThemeMode(docOf({ 'data-wme-studio-theme': 'black' }), os), 'light', 'Paused Studio (no data-wme-studio) must be ignored.');
  const st = mod.detectWmeStudioState(docOf({ 'data-wme-studio': 'on', 'data-wme-studio-theme': 'dark', 'data-wme-studio-compact': 'on', 'data-wme-studio-corners': 'flat', 'data-wme-studio-motion': 'reduced', 'data-wme-studio-addons': 'on' }));
  assert.deepEqual(st, { on: true, theme: 'dark', floating: true, corners: 'flat', motion: 'reduced', addons: true });
  assert.equal(mod.detectWmeStudioState(docOf()).on, false);

  // 5. Rendered background luminance fallback (any theme script, even unknown ones).
  const sb = (bg) => winOf((el) => (el && el.id === 'sidebar' ? bg : 'rgb(255, 255, 255)'));
  assert.equal(mod.resolveWmeThemeMode(docOf({}, '', {}, '', true), sb('rgb(32, 33, 36)')), 'dark');
  assert.equal(mod.resolveWmeThemeMode(docOf({}, '', {}, '', true), sb('rgb(0, 0, 0)')), 'black');
  assert.equal(mod.resolveWmeThemeMode(docOf({}, '', {}, '', true), sb('rgb(250, 250, 250)')), 'light');
  assert.equal(mod.resolveWmeThemeMode(docOf({}, '', {}, '', true), sb('rgba(0, 0, 0, 0)')), 'light', 'Transparent sidebar => white body => light');
  assert.equal(mod.parseCssRgbLuminance('rgba(10, 10, 10, 0.2)'), null, 'Translucent colours are ignored.');
  assert.equal(mod.parseCssRgbLuminance('transparent'), null);

  // 6. Dialog / card readability: WCAG contrast of the theme tokens in Light, Dark and Full Black.
  const light = tokenBlock(source, ':root,[data-rmg-theme="light"]');
  const dark = tokenBlock(source, '[data-rmg-theme="dark"]');
  const black = Object.assign({}, dark, tokenBlock(source, '[data-rmg-mode="black"]'));
  const pairs = [
    ['rmg-text', 'rmg-bg'], ['rmg-text', 'rmg-surface'], ['rmg-text', 'rmg-surface-alt'], ['rmg-text', 'rmg-btn-bg'],
    ['rmg-muted', 'rmg-bg'], ['rmg-muted', 'rmg-surface'], ['rmg-input-text', 'rmg-input-bg'], ['rmg-on-accent', 'rmg-accent'],
    ['rmg-info-text', 'rmg-info-bg'], ['rmg-link', 'rmg-bg'], ['rmg-ok-text', 'rmg-ok-bg'], ['rmg-warn-text', 'rmg-warn-bg'],
    ['rmg-err-text', 'rmg-err-bg'], ['rmg-purple-text', 'rmg-purple-bg'], ['rmg-teal-text', 'rmg-teal-bg'],
    // Red / Green / Azure restriction-type cards, idle and selected.
    ['rmg-kind-red-text', 'rmg-kind-red-bg'], ['rmg-kind-red-text', 'rmg-kind-red-active'],
    ['rmg-kind-green-text', 'rmg-kind-green-bg'], ['rmg-kind-green-text', 'rmg-kind-green-active'],
    ['rmg-kind-blue-text', 'rmg-kind-blue-bg'], ['rmg-kind-blue-text', 'rmg-kind-blue-active']
  ];
  for (const [name, tokens] of [['light', light], ['dark', dark], ['black', black]]) {
    for (const [fg, bg] of pairs) {
      assert.ok(tokens[fg] && tokens[bg], `${label}: ${name} theme must define --${fg} and --${bg}.`);
      const ratio = contrast(tokens[fg], tokens[bg]);
      assert.ok(ratio >= 4.5, `${label}: ${name} contrast --${fg} on --${bg} is ${ratio.toFixed(2)} (< 4.5 WCAG AA).`);
    }
  }
  // Every --rmg-* colour token used anywhere must be defined in the Light and Dark blocks.
  const used = new Set([...source.matchAll(/var\(--(rmg-[a-z0-9-]+)/g)].map((m) => m[1]));
  const nonColour = new Set(['rmg-panel-radius', 'rmg-btn-radius', 'rmg-sm-radius', 'rmg-font', 'rmg-arrow-x']);
  for (const tok of used) {
    if (nonColour.has(tok) || tok.endsWith('-')) continue; // dynamic names like --rmg-kind-${kind}-bg are covered by the pairs above
    assert.ok(light[tok], `${label}: --${tok} must be defined in the Light theme.`);
    assert.ok(dark[tok], `${label}: --${tok} must be defined in the Dark theme.`);
  }
}

module.exports = { runThemeChecks, contrast, tokenBlock, docOf, winOf };
