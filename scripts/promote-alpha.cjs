'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT_DIR = path.join(__dirname, '..');
const ALPHA_PATH = path.join(ROOT_DIR, 'alpha', 'Restriction_Manager_Guided_Alpha.user.js');
const STABLE_PATH = path.join(ROOT_DIR, 'dist', 'Restriction_Manager.user.js');

const DEFAULT_STABLE_DESCRIPTION =
  'Guided segment and lane restrictions for Waze Map Editor: presets, step-by-step advanced calendars with holidays & monthly recurrences, before/after preview, Dark Mode, expiration tracker, optional Google Sheet backup of presets & calendars and native WME notifications';

const RELEASE_URL = 'https://github.com/1cman/wme-restriction-manager/releases/latest/download/Restriction_Manager.user.js';
const SUPPORT_URL = 'https://github.com/1cman/wme-restriction-manager/issues';
const HOMEPAGE_URL = 'https://github.com/1cman/wme-restriction-manager';

const PARITY_DIRECTIVES = ['icon', 'match', 'exclude', 'require', 'grant', 'connect', 'run-at'];

function extractMetadataBlock(source, label = 'userscript') {
  const m = source.match(/^\/\/ ==UserScript==\n([\s\S]*?)\n\/\/ ==\/UserScript==/);
  assert.ok(m, `${label}: UserScript metadata block not found.`);
  return m[0];
}

function parseHeaderDirectives(metaBlock) {
  const map = new Map();
  for (const line of metaBlock.split('\n')) {
    const m = /^\/\/ @([A-Za-z-]+)\s+(.+)$/.exec(line);
    if (!m) continue;
    const key = m[1];
    const val = m[2].trim();
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(val);
  }
  return map;
}

function replaceExactlyOnce(source, pattern, replacement, label) {
  if (typeof pattern === 'string') {
    const count = source.split(pattern).length - 1;
    assert.equal(count, 1, `Expected exactly 1 match for ${label}, found ${count}.`);
    return source.replace(pattern, () => replacement);
  }
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g';
  const re = new RegExp(pattern.source, flags);
  const matches = source.match(re) || [];
  assert.equal(matches.length, 1, `Expected exactly 1 match for ${label}, found ${matches.length}.`);
  return source.replace(pattern, () => replacement);
}

function checkAlphaStableParity(alphaSrc, stableSrc) {
  const alphaDirectives = parseHeaderDirectives(extractMetadataBlock(alphaSrc, 'alpha'));
  const stableDirectives = parseHeaderDirectives(extractMetadataBlock(stableSrc, 'stable'));
  for (const key of PARITY_DIRECTIVES) {
    assert.deepEqual(
      alphaDirectives.get(key) || [],
      stableDirectives.get(key) || [],
      `Header @${key} differs between alpha and stable.`
    );
  }
  return true;
}

function validateHighlights(highlights, expectedCount = 7) {
  assert.ok(Array.isArray(highlights) && highlights.length === expectedCount, `update_highlights must have ${expectedCount} translations.`);
  for (let i = 0; i < expectedCount; i++) {
    assert.equal(typeof highlights[i], 'string', `update_highlights[${i}] must be a string.`);
    assert.ok(highlights[i].trim().length > 0, `update_highlights[${i}] must be non-empty.`);
    assert.ok(highlights[i].length <= 260, `update_highlights[${i}] exceeds 260 characters (${highlights[i].length}).`);
  }
}

function promoteAlphaSource(alphaSrc, options = {}) {
  const version = String(options.version || '').trim();
  assert.match(version, /^\d+\.\d+\.\d+$/, 'Stable target version must be strict SemVer (X.Y.Z).');

  const description = String(options.description || DEFAULT_STABLE_DESCRIPTION).trim();
  assert.ok(description.length > 0 && !/[\r\n]/.test(description), 'Stable @description must be a single non-empty line.');

  const alphaMeta = extractMetadataBlock(alphaSrc, 'alpha');
  const lines = alphaMeta.split('\n');
  const keptLines = lines.filter((line) =>
    !/^\/\/ @(name|namespace|version|updateURL|downloadURL|supportURL|homepageURL|description|author|license)\s+/.test(line)
  );
  // Build clean stable metadata lines right after "// ==UserScript==".
  const startIdx = keptLines.indexOf('// ==UserScript==');
  assert.equal(startIdx, 0, 'Unexpected metadata block start.');
  const stableHeaderLines = [
    '// @name         Restriction Manager (SDK)',
    '// @namespace    https://github.com/community-userscripts',
    `// @version      ${version}`,
    `// @updateURL    ${RELEASE_URL}`,
    `// @downloadURL  ${RELEASE_URL}`,
    `// @supportURL   ${SUPPORT_URL}`,
    `// @homepageURL  ${HOMEPAGE_URL}`,
    `// @description  ${description}`,
    '// @author       kjg53 / SDK rewrite / community adaptation',
    '// @license      GPL-3.0-or-later'
  ];
  keptLines.splice(1, 0, ...stableHeaderLines);
  const stableMeta = keptLines.join('\n');

  let out = replaceExactlyOnce(alphaSrc, alphaMeta, stableMeta, 'UserScript metadata block');
  out = replaceExactlyOnce(out, /const VERSION = "[^"]+";/, `const VERSION = "${version}";`, 'VERSION constant');
  out = replaceExactlyOnce(out, /const ID = "rm-guided-alpha";/, 'const ID = "restriction-manager-sdk";', 'ID constant');
  out = replaceExactlyOnce(
    out,
    /const UPDATE_HIGHLIGHTS_VERSION = "[^"]+";/,
    `const UPDATE_HIGHLIGHTS_VERSION = "${version}";`,
    'UPDATE_HIGHLIGHTS_VERSION constant'
  );

  const langsMatch = /const LANGS = \[([^\]]+)\];/.exec(alphaSrc);
  const expectedLangCount = options.expectedLangCount || (langsMatch ? langsMatch[1].split(',').length : 7);
  if (options.highlights !== undefined) {
    validateHighlights(options.highlights, expectedLangCount);
    const formatted = [
      '        update_highlights:[',
      ...options.highlights.map((txt, idx) => `            ${JSON.stringify(txt)}${idx < options.highlights.length - 1 ? ',' : ''}`),
      '        ],'
    ].join('\n');
    out = replaceExactlyOnce(out, / {8}update_highlights:\[\n[\s\S]*?\n {8}\],/, formatted, 'update_highlights block');
  }

  out = replaceExactlyOnce(
    out,
    'tabLabelNode.textContent = total > 0 ? ("RM 4.0 RC (" + total + ")") : "RM 4.0 RC";',
    'tabLabelNode.textContent = total > 0 ? ("Restriction Manager (" + total + ")") : "Restriction Manager";',
    'updateTabBadge tabLabelNode'
  );
  out = replaceExactlyOnce(
    out,
    'sdk=page.getWmeSdk({scriptId:ID,scriptName:"Restriction Manager 4.0 RC",mode:"async"});',
    'sdk=page.getWmeSdk({scriptId:ID,scriptName:"Restriction Manager",mode:"async"});',
    'getWmeSdk scriptName'
  );
  out = replaceExactlyOnce(
    out,
    'tabLabelNode.textContent="RM 4.0 RC";',
    'tabLabelNode.textContent="Restriction Manager";',
    'initial tabLabelNode.textContent'
  );

  // Post-promotion invariants (matching tests/validate.cjs).
  assert.ok(
    !out.includes('RM 4.0 RC') && !out.includes('RM 4.0 Beta') && !out.includes('rm-guided-alpha'),
    'Promoted stable build must not contain pre-release identifiers.'
  );
  new vm.Script(out, { filename: 'Restriction_Manager.user.js' });
  const updateCalls = out.match(/\.Segments\.updateSegment\s*\(/g) || [];
  assert.equal(updateCalls.length, 1, 'Segments.updateSegment must have exactly one controlled call site.');
  assert.ok(!/\.Editing\.save\s*\(/.test(out), 'Editing.save must never be called.');

  // Evaluate exported highlights inside a fresh module sandbox to ensure valid <=260 strings for all LANGS.
  const fn = new Function('module', 'exports', out + '\nreturn module.exports;');
  const modObj = { exports: {} };
  const exported = fn(modObj, modObj.exports);
  validateHighlights(exported.labels.update_highlights, exported.LANGS.length);
  assert.equal(exported.VERSION, version);
  assert.equal(exported.UPDATE_HIGHLIGHTS_VERSION, version);

  return out;
}

function parseCliArgs(argv) {
  const args = { check: false, write: false, version: null, highlightsFile: null, description: null };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok === '--check') args.check = true;
    else if (tok === '--write') args.write = true;
    else if (tok === '--highlights-file') {
      args.highlightsFile = argv[++i];
      if (!args.highlightsFile) throw new Error('--highlights-file requires a file path.');
    } else if (tok === '--description') {
      args.description = argv[++i];
      if (!args.description) throw new Error('--description requires a string.');
    } else if (!tok.startsWith('-') && !args.version) {
      args.version = tok;
    } else {
      throw new Error(`Unknown or duplicate argument: ${tok}`);
    }
  }
  return args;
}

if (require.main === module) {
  const args = parseCliArgs(process.argv.slice(2));
  const alphaSrc = fs.readFileSync(ALPHA_PATH, 'utf8');
  const stableSrc = fs.readFileSync(STABLE_PATH, 'utf8');

  if (args.check) {
    checkAlphaStableParity(alphaSrc, stableSrc);
    const alphaVersionMatch = /const VERSION = "(\d+\.\d+\.\d+)/.exec(alphaSrc);
    const dryVersion = args.version || (alphaVersionMatch ? alphaVersionMatch[1] : '4.0.0');
    promoteAlphaSource(alphaSrc, { version: dryVersion });
    console.log(`PASS: alpha/stable header parity OK; dry-run promotion to v${dryVersion} valid (no files written).`);
    process.exit(0);
  }

  if (!args.version) {
    console.error('Usage: node scripts/promote-alpha.cjs --check | <X.Y.Z> [--highlights-file path.json] [--description "..."] [--write]');
    process.exit(1);
  }

  let highlights;
  if (args.highlightsFile) {
    highlights = JSON.parse(fs.readFileSync(args.highlightsFile, 'utf8'));
  }
  const promoted = promoteAlphaSource(alphaSrc, {
    version: args.version,
    description: args.description || undefined,
    highlights
  });
  checkAlphaStableParity(alphaSrc, promoted);

  if (!args.write) {
    console.log(`DRY-RUN OK: promotion from alpha to stable v${args.version} verified (${promoted.length} chars, no files written). Pass --write to update dist/Restriction_Manager.user.js.`);
    process.exit(0);
  }

  fs.writeFileSync(STABLE_PATH, promoted, 'utf8');
  console.log(`WROTE ${path.relative(ROOT_DIR, STABLE_PATH)} for v${args.version}. Next: run "node tests/validate.cjs" and "node scripts/check-release.cjs ${args.version}".`);
}

module.exports = { promoteAlphaSource, checkAlphaStableParity, validateHighlights };
