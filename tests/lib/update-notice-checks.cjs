'use strict';
// Shared checks for the one-time "Restriction Manager updated" notice (4.0.1),
// used by tests/validate.cjs (stable) and tests/guided-alpha.cjs (alpha).
const assert = require('node:assert/strict');

function runUpdateNoticeChecks(mod, source, label) {
  const core = mod.VERSION.split('-')[0];
  assert.equal(mod.UPDATE_HIGHLIGHTS_VERSION, core,
    `${label}: update_highlights describes ${mod.UPDATE_HIGHLIGHTS_VERSION}; update the text and UPDATE_HIGHLIGHTS_VERSION for ${core}.`);

  // SemVer precedence, including pre-releases.
  const c = mod.compareVersions;
  assert.equal(c('4.0.1', '4.0.0'), 1);
  assert.equal(c('4.0.0', '4.0.1'), -1);
  assert.equal(c('4.0.1', '4.0.1'), 0);
  assert.equal(c('4.0.1', '4.0.1-alpha.2'), 1, 'Release > pre-release');
  assert.equal(c('4.0.1-alpha.2', '4.0.1-alpha.10'), -1, 'Numeric pre-release identifiers compare numerically');
  assert.equal(c('4.0.1-alpha.2', '4.0.1-beta.1'), -1);
  assert.equal(c('4.0.0', '4.0.0-rc.1'), 1);
  assert.equal(c('4.10.0', '4.9.9'), 1);
  assert.equal(c('garbage', '4.0.0'), null);

  // Decision table.
  const e = mod.evaluateUpdateNotice;
  assert.deepEqual(e('', '4.0.1', false), { show: false, previous: null, store: true }, 'Fresh install: silent');
  assert.deepEqual(e('', '4.0.1', true), { show: true, previous: null, store: true }, 'Update from 4.0.0 (no memory, data present)');
  assert.deepEqual(e('4.0.0', '4.0.1', false), { show: true, previous: '4.0.0', store: true });
  assert.deepEqual(e('4.0.1', '4.0.1', true), { show: false, previous: '4.0.1', store: false }, 'Same version: nothing');
  assert.deepEqual(e('4.0.2', '4.0.1', true), { show: false, previous: '4.0.2', store: true }, 'Downgrade: silent');
  assert.deepEqual(e('4.0.1-alpha.2', '4.0.1', true), { show: true, previous: '4.0.1-alpha.2', store: true });
  assert.deepEqual(e('nonsense', '4.0.1', true), { show: true, previous: null, store: true });
  assert.equal(e('', 'not-a-version', true).show, false);

  // Existing data detection (only Restriction Manager prefixes).
  const st = (keys) => ({ length: keys.length, key: (i) => keys[i] ?? null });
  assert.equal(mod.hasExistingRmData(st([])), false);
  assert.equal(mod.hasExistingRmData(st(['other:key', 'wme-foo'])), false);
  assert.equal(mod.hasExistingRmData(st(['rtmgr:Scuola'])), true);
  assert.equal(mod.hasExistingRmData(st(['rmcal:cal-1'])), true);
  assert.equal(mod.hasExistingRmData(st(['rmexp:entries'])), true);
  assert.equal(mod.hasExistingRmData(null), false);

  // Release notes link and bell payload.
  assert.equal(mod.releaseNotesUrl('4.0.1'), 'https://github.com/1cman/wme-restriction-manager/releases/tag/v4.0.1');
  assert.match(mod.releaseNotesUrl('4.0.1-alpha.2'), /^https:\/\/github\.com\/1cman\/wme-restriction-manager\/blob\/.+\/CHANGELOG\.md$/);
  const trIt = (k) => (mod.labels[k] && mod.labels[k][0]) || k;
  const p = mod.buildUpdateNoticePayload('4.0.1', '4.0.0', { tr: trIt });
  assert.equal(p.id, mod.RELEASE_NOTICE_ID_PREFIX + '4.0.1');
  assert.equal(p.title, 'Restriction Manager aggiornato alla versione 4.0.1 (da 4.0.0)');
  assert.equal(p.buttonText, 'Novità');
  assert.equal(p.action, mod.WAS_RELEASE_ACTION);
  assert.equal(p.data.url, mod.releaseNotesUrl('4.0.1'));
  assert.ok(p.title.length <= 140 && p.message.length <= 260, 'Bell payload within WME Alert System limits');
  assert.equal(mod.buildUpdateNoticePayload('4.0.1', null, { tr: trIt }).title, 'Restriction Manager aggiornato alla versione 4.0.1');
  assert.equal(mod.labels.update_highlights.length, mod.LANGS.length, `${label}: update_highlights must match LANGS length.`);
  for (let i = 0; i < mod.LANGS.length; i++) {
    assert.ok(mod.labels.update_highlights[i].length <= 260, `${label}: update_highlights[${i}] must fit the bell message (260).`);
  }

  // Expiry reconciliation must never remove the release notice.
  const store = new Map([[p.id, p], ['res:orphan', { id: 'res:orphan' }]]);
  const client = { notification: {
    add: (x) => store.set(x.id, x), remove: (id) => store.delete(id), list: () => [...store.values()]
  } };
  mod.syncBellNotifications(client, [], { tr: trIt });
  assert.ok(store.has(p.id), `${label}: release notice must survive expiry bell reconciliation.`);
  assert.ok(!store.has('res:orphan'), 'Orphan expiry notifications are still removed.');

  // Safety: no network for the notice; a user-visible way to dismiss it.
  assert.ok(!/\bwindow\.fetch\s*\(/.test(source) && !/^\/\/ @connect\s+(github\.com|raw\.githubusercontent\.com|api\.github\.com)$/m.test(source),
    `${label}: the update notice must not add network calls.`);
}

module.exports = { runUpdateNoticeChecks };
