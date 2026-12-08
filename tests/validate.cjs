'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');

const rootDir = path.join(__dirname, '..');
const file = path.join(rootDir, 'dist', 'Restriction_Manager.user.js');
const source = fs.readFileSync(file, 'utf8');

// 1. Stable Tampermonkey metadata & release invariants.
const version = /^\/\/ @version\s+(\S+)/m.exec(source)?.[1];
assert.match(version || '', /^\d+\.\d+\.\d+$/, 'Stable @version must be strict SemVer (X.Y.Z).');
assert.ok(source.includes(`const VERSION = "${version}";`), 'Header @version and runtime VERSION must match.');
assert.match(source, /^\/\/ @name\s+Restriction Manager \(SDK\)$/m, 'Stable @name must match 3.2.0 for seamless Tampermonkey updates.');
assert.match(source, /^\/\/ @namespace\s+https:\/\/github\.com\/community-userscripts$/m, 'Stable @namespace must match 3.2.0 for seamless Tampermonkey updates.');
const updateUrl = /^\/\/ @updateURL\s+(\S+)/m.exec(source)?.[1];
const downloadUrl = /^\/\/ @downloadURL\s+(\S+)/m.exec(source)?.[1];
assert.ok(updateUrl && downloadUrl && updateUrl === downloadUrl, '@updateURL and @downloadURL must match.');
assert.match(downloadUrl, /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/releases\/latest\/download\/Restriction_Manager\.user\.js$/);
assert.match(source, /^\/\/ @license\s+GPL-3\.0-or-later$/m, 'Stable userscript must declare GPL-3.0-or-later.');
assert.match(source, /^\/\/ @require\s+https:\/\/update\.greasyfork\.org\/scripts\/602363\//m, 'WME Alert System @require must be present.');
for (const grant of ['GM_xmlhttpRequest', 'GM_getValue', 'GM_setValue', 'GM_addValueChangeListener', 'unsafeWindow']) {
  assert.match(source, new RegExp(`^// @grant\\s+${grant}$`, 'm'), `Missing @grant ${grant}.`);
}
for (const host of ['nagerholidays.com', 'script.google.com', 'script.googleusercontent.com']) {
  assert.match(source, new RegExp(`^// @connect\\s+${host.replace(/\./g, '\\.')}$`, 'm'), `Missing @connect ${host}.`);
}
assert.ok(source.includes('const ID = "restriction-manager-sdk";'), 'Stable runtime scriptId must match 3.2.0.');
assert.ok(source.includes('tabLabelNode.textContent="Restriction Manager";'), 'Sidebar tab label must be "Restriction Manager".');
assert.ok(!source.includes('RM 4.0 RC') && !source.includes('RM 4.0 Beta') && !source.includes('rm-guided-alpha'),
  'Stable build must not contain pre-release identifiers.');

// 2. Repository LICENSE alignment with GPL-3.0-or-later.
const licenseText = fs.readFileSync(path.join(rootDir, 'LICENSE'), 'utf8');
assert.ok(licenseText.includes('GNU GENERAL PUBLIC LICENSE') && licenseText.includes('Version 3, 29 June 2007'),
  'Repository LICENSE file must contain GNU General Public License v3.');

// 3. Syntax & hard safety invariants.
new vm.Script(source, { filename: 'Restriction_Manager.user.js' });
const updateCalls = source.match(/\.Segments\.updateSegment\s*\(/g) || [];
assert.equal(updateCalls.length, 1, 'Segments.updateSegment must have exactly one controlled call site.');
assert.ok(!/\.Editing\.save\s*\(/.test(source), 'Manual WME Save invariant: Editing.save must never be called.');
assert.ok(!/\bwindow\.fetch\s*\(/.test(source), 'Network calls must go exclusively through GM_xmlhttpRequest.');

// 4. Load exported pure helpers and verify core 4.0 behavior & 3.2.0 backwards compatibility.
const mod = require(file);
assert.equal(mod.VERSION, version);
assert.deepEqual(mod.LANGS, ['it', 'en', 'fr', 'es', 'de', 'pt', 'pt-BR']);
assert.equal(mod.resolveSupportedLang('pt-BR'), 'pt-BR');
assert.equal(mod.resolveSupportedLang('pt-PT'), 'pt');
assert.equal(mod.PRESET_STORAGE_PREFIX, 'rtmgr:');
assert.equal(mod.PRESET_FORMAT_VERSION, 5);
assert.equal(mod.CAL_STORAGE_PREFIX, 'rmcal:');
assert.equal(mod.BACKUP_VERSION, 1);
assert.equal(mod.EXPIRY_STORAGE_KEY, 'rmexp:entries');
assert.equal(mod.EXPIRY_CONFIG_KEY, 'rmexp:config');
assert.equal(mod.MAX_DRAFT_TIME_FRAMES, 20);

// All 7 languages complete on every label and vehicle label.
const langCount = mod.LANGS.length;
for (const [key, row] of Object.entries(mod.labels)) {
  assert.ok(Array.isArray(row) && row.length === langCount, `labels.${key} must have ${langCount} translations.`);
  for (let i = 0; i < langCount; i++) {
    assert.ok(typeof row[i] === 'string' && row[i].trim().length > 0, `labels.${key}[${i}] must be non-empty.`);
  }
}
for (const [key, row] of Object.entries(mod.vehicleLabels)) {
  assert.ok(Array.isArray(row) && row.length === langCount, `vehicleLabels.${key} must have ${langCount} translations.`);
  for (let i = 0; i < langCount; i++) {
    assert.ok(typeof row[i] === 'string' && row[i].trim().length > 0, `vehicleLabels.${key}[${i}] must be non-empty.`);
  }
}

// Human-readable Step 6 summary formatters (4.0.0-rc.1+).
const trIt = (k) => (mod.labels[k] && mod.labels[k][0]) || k;
assert.equal(mod.formatReadableDateSpan('', '', trIt), 'Sempre attiva (senza scadenza)');
assert.equal(mod.formatReadableDateSpan('2026-06-01', '2026-06-01', trIt), 'Solo il 2026-06-01');
assert.equal(mod.formatReadableDateSpan('2026-06-01', '2026-08-31', trIt), 'Dal 2026-06-01 al 2026-08-31');
assert.equal(mod.formatReadableWeekdays(mod.WEEKDAYS, trIt), 'Tutti i giorni');
assert.equal(mod.formatWhereLine('FWD', 'segment', 'lane_none', trIt), 'Da A verso B · Intero Segmento');
assert.ok(!mod.formatWhereLine('FWD', 'segment', 'lane_none', trIt).includes('Nessuno'));

// SDK pure serializer + SAFE20 + monthly recurrence checks.
const serialized = mod.serializeDraftForSdk(
  { direction: 'FWD', scope: 'segment', lane: 'hov', restrictionType: 'BLOCKED', vehicleTypes: [] },
  { isTwoWay: true, isAtoB: true, isBtoA: true },
  { allDay: true, weekdays: mod.WEEKDAYS, startDate: '', endDate: '', slots: [] }
);
assert.equal(serialized.status, 'CANDIDATE_READY');
assert.equal(serialized.candidateRestrictions.length, 1);
assert.equal(serialized.candidateRestrictions[0].defaultType, 'BLOCKED');
assert.equal(serialized.candidateRestrictions[0].laneType, 'HOV');

const monthlyCal = mod.normalizeStoredCalendar({
  id: 'cal-monthly-test',
  name: 'Mercato mensile',
  timeZone: 'Europe/Rome',
  slots: [],
  monthlyWindowStart: '2026-01',
  monthlyWindowMonths: 12,
  specialRules: [{ kind: 'monthly_nth_weekday', ordinal: 2, weekday: 'MONDAY', allDay: false, fromTime: '07:00', toTime: '14:00' }]
});
const expanded = mod.expandCalendarFrames(monthlyCal);
assert.equal(expanded.length, 12);

// Backup JSON round-trip compatibility with v3.2.0 structure.
const fakeStore = new Map();
const storage = {
  get length() { return fakeStore.size; },
  key(i) { return Array.from(fakeStore.keys())[i] ?? null; },
  getItem(k) { return fakeStore.has(k) ? fakeStore.get(k) : null; },
  setItem(k, v) { fakeStore.set(k, String(v)); },
  removeItem(k) { fakeStore.delete(k); }
};
const parsedV32 = mod.parseBackupPayload(JSON.stringify({
  rmBackupVersion: 1,
  presets: {
    'Test 3.2': {
      formatVersion: 5,
      sourceDirection: 'TWO_WAY',
      restrictions: [{
        direction: 'FWD', defaultType: 'BLOCKED', laneScope: 'WHOLE_SEGMENT',
        timeFrames: [{ weekdays: ['MONDAY'], fromTime: '08:00', toTime: '10:00' }], vehicleRules: {}
      }]
    }
  },
  calendars: []
}));
assert.equal(parsedV32.presets.length, 1);
const applied = mod.applyParsedBackup(storage, parsedV32);
assert.equal(applied.presets, 1);
assert.equal(mod.listLocalPresets(storage).length, 1);

// Conflict gate fails closed on overlap/unknown.
const gateBlocked = mod.evaluateConflictGate({ status: 'POTENTIAL_CONFLICT', reasons: ['overlap'] });
assert.equal(gateBlocked.blocked, true);

console.log(`PASS: stable 4.0 metadata, GPL-3.0-or-later, 7 languages, SAFE20, SDK serializer & 3.2.0 backup compatibility — v${version}`);

// 4.0.1: Theme detection (OS dark + vanilla WME => light), WME Studio integration & dark dialog readability.
require('./lib/theme-checks.cjs').runThemeChecks(mod, source, 'stable');
require('./lib/update-notice-checks.cjs').runUpdateNoticeChecks(mod, source, 'stable');
require('./lib/holiday-mode-checks.cjs').runHolidayModeChecks(mod, 'stable');
console.log('PASS: stable theme detection (no OS dark fallback), WME Studio integration, Light/Dark/Black contrast, one-time update notice & holidays-only calendars');
