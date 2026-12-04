'use strict';
// Shared checks for the 4.0.1 "holidays only" calendar mode, used by tests/validate.cjs (stable)
// and tests/guided-alpha.cjs (alpha). Italian 2027 public holidays (Nager.Holidays style snapshot).
const assert = require('node:assert/strict');

const IT_2027 = ['2027-01-01', '2027-01-06', '2027-03-28', '2027-03-29', '2027-04-25', '2027-05-01',
  '2027-06-02', '2027-08-15', '2027-11-01', '2027-12-08', '2027-12-25', '2027-12-26'];
const ALL_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const WORK_DAYS = ALL_DAYS.slice(0, 5);

function cal2027(extra = {}) {
  return Object.assign({
    id: 'cal-holiday-only-2027', name: 'Festivi 2027', timeZone: 'Europe/Rome',
    startDate: '2027-01-01', endDate: '2027-12-31', repeatYearly: false,
    slots: [{ weekdays: ALL_DAYS, allDay: true }],
    holidaySelectionEnabled: true, holidayCountry: 'IT', holidayRegion: '',
    holidaySnapshot: { country: 'IT', region: '', firstYear: 2027, lastYear: 2027, dates: IT_2027,
      fetchedAt: '2026-12-04T10:00:00Z', periodStart: '2027-01-01', periodEnd: '2027-12-31' },
    localAnnualHolidays: [], excludedRanges: [], specialRules: []
  }, extra);
}
const spans = (frames) => frames.map((f) => f.startDate === f.endDate ? f.startDate : f.startDate + '..' + f.endDate);
// Is `date` covered by a frame (inside its range and on one of its weekdays)?
function covered(mod, frames, date) {
  const wd = ALL_DAYS[(new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7];
  return frames.some((f) => f.startDate <= date && date <= f.endDate && f.weekdays.includes(wd));
}

function runHolidayModeChecks(mod, label) {
  // 1. Backwards compatibility: 3.2.0 / 4.0.0 calendars have no holidayMode => "exclude".
  assert.equal(mod.normalizeStoredCalendar(cal2027()).holidayMode, 'exclude', `${label}: missing holidayMode must mean exclude.`);
  assert.throws(() => mod.normalizeStoredCalendar(cal2027({ holidayMode: 'sometimes' })), /cal_invalid_error/);
  assert.throws(() => mod.normalizeStoredCalendar(cal2027({ holidayMode: 'only', holidaySelectionEnabled: false, holidayCountry: '', holidaySnapshot: null })),
    /cal_invalid_error/, `${label}: "only" without any holiday source must be rejected, never turned into exclude.`);

  // 2. Holidays only, every day all day: one frame per run of consecutive holidays.
  const only = mod.expandCalendarFrames(cal2027({ holidayMode: 'only' }));
  assert.deepEqual(spans(only), ['2027-01-01', '2027-01-06', '2027-03-28..2027-03-29', '2027-04-25', '2027-05-01',
    '2027-06-02', '2027-08-15', '2027-11-01', '2027-12-08', '2027-12-25..2027-12-26'], `${label}: holidays-only frames.`);
  assert.deepEqual(only[2].weekdays, ['MONDAY', 'SUNDAY'], 'Easter Sunday + Monday in one frame');
  assert.ok(only.every((f) => f.fromTime === null && f.toTime === null && f.repeatYearly === null && f.timeZone === 'Europe/Rome'));
  for (const d of IT_2027) assert.ok(covered(mod, only, d), `${label}: ${d} must be active in holidays-only mode.`);
  for (const d of ['2027-01-02', '2027-03-30', '2027-07-14', '2027-12-24', '2027-12-27']) {
    assert.ok(!covered(mod, only, d), `${label}: working day ${d} must NOT be active in holidays-only mode.`);
  }

  // 3. Holidays only on weekdays, with times (e.g. Mon–Fri 08:00–20:00).
  const weekdayOnly = mod.expandCalendarFrames(cal2027({ holidayMode: 'only', slots: [{ weekdays: WORK_DAYS, allDay: false, fromTime: '08:00', toTime: '20:00' }] }));
  assert.deepEqual(spans(weekdayOnly), ['2027-01-01', '2027-01-06', '2027-03-29', '2027-06-02', '2027-11-01', '2027-12-08']);
  assert.ok(weekdayOnly.every((f) => f.fromTime === '08:00' && f.toTime === '20:00' && f.weekdays.length === 1));

  // 4. Custom excluded periods still win; local annual holidays join (and merge with adjacent days).
  const withExcl = mod.expandCalendarFrames(cal2027({ holidayMode: 'only', excludedRanges: [{ startDate: '2027-12-20', endDate: '2027-12-31', label: 'Natale' }] }));
  assert.ok(!covered(mod, withExcl, '2027-12-25') && !covered(mod, withExcl, '2027-12-26'));
  assert.equal(withExcl.length, 9);
  const withLocal = mod.expandCalendarFrames(cal2027({ holidayMode: 'only', localAnnualHolidays: [{ name: 'Sant\'Ambrogio', month: 12, day: 7 }] }));
  assert.ok(spans(withLocal).includes('2027-12-07..2027-12-08'), `${label}: local holiday adjacent to a public one must merge.`);

  // 5. Exclude mode unchanged: holidays never active.
  const excl = mod.expandCalendarFrames(cal2027({ holidayMode: 'exclude' }));
  for (const d of IT_2027) assert.ok(!covered(mod, excl, d), `${label}: ${d} must stay excluded in exclude mode.`);
  assert.ok(covered(mod, excl, '2027-07-14'));
  assert.deepEqual(mod.expandCalendarFrames(cal2027()), excl, 'No holidayMode == exclude');

  // 6. Nothing to do / SAFE20 budget stays fail-closed.
  assert.throws(() => mod.expandCalendarFrames(cal2027({ holidayMode: 'only', holidaySnapshot: Object.assign({}, cal2027().holidaySnapshot, { dates: ['2027-04-25', '2027-08-15'] }),
    slots: [{ weekdays: WORK_DAYS, allDay: true }] })), /cal_holiday_only_empty/, 'Only Sunday holidays on Mon–Fri slot => explicit error');
  const twoSlots = [{ weekdays: ALL_DAYS, allDay: false, fromTime: '07:00', toTime: '12:00' }, { weekdays: ALL_DAYS, allDay: false, fromTime: '14:00', toTime: '19:00' }];
  assert.equal(mod.expandCalendarFrames(cal2027({ holidayMode: 'only', slots: twoSlots })).length, 20, '10 runs x 2 slots = 20 (SAFE20 limit)');
  assert.throws(() => mod.expandCalendarFrames(cal2027({ holidayMode: 'only', slots: twoSlots, localAnnualHolidays: [{ name: 'Patrono', month: 7, day: 10 }] })),
    /conversion_overbudget/, `${label}: over SAFE20 must be refused, never truncated.`);

  // 7. JSON backup round trip keeps the mode.
  const parsed = mod.parseBackupPayload(JSON.stringify({ rmBackupVersion: 1, presets: {}, calendars: [cal2027({ holidayMode: 'only' })] }));
  assert.equal(parsed.calendars[0].holidayMode, 'only', `${label}: backup must preserve holidayMode.`);
  const legacy = mod.parseBackupPayload(JSON.stringify({ rmBackupVersion: 1, presets: {}, calendars: [cal2027()] }));
  assert.equal(legacy.calendars[0].holidayMode, 'exclude');
}

module.exports = { runHolidayModeChecks };
