import assert from 'node:assert/strict';
import test from 'node:test';
import {
  holidayPopupNote,
  knownDistrictClosure,
  resolveSchoolDay,
  schoolNotesFromHtml,
  schoolSummary,
} from './interruptions.ts';

const bastrop = { name: 'Bastrop ISD', short: 'Bastrop', href: 'https://www.bisdtx.org/' };
const elgin = { name: 'Elgin ISD', short: 'Elgin', href: 'https://www.elginisd.net/' };

const holidayPopup = `
  <div class="popup">
    <h2>Happy Holidays from Bastrop ISD!</h2>
    <p>Wishing you and your family a joyful holiday season and a Happy New Year!</p>
    <p>All Bastrop ISD schools and district offices will be closed beginning Friday, December 18, 2026.</p>
    <p>Staff Return: Monday, January 4, 2027</p>
    <p>Students Return: Wednesday, January 6, 2027</p>
  </div>
`;

const savedNormal = {
  status: 'normal' as const,
  label: 'Normal day',
  note: 'No closing or delay is posted on the district homepage.',
  checkedAt: '2026-12-20T18:16:00.000Z',
};

test('the holiday popup wording marks the district closed during the break', () => {
  const notes = schoolNotesFromHtml(holidayPopup, '2026-12-20');
  assert.equal(notes[0]?.status, 'closed');
  assert.match(notes[0]?.note ?? '', /schools and district offices are closed beginning Friday, December 18, 2026/);
  assert.match(notes[0]?.note ?? '', /staff return Monday, January 4, 2027/);
  assert.match(notes[0]?.note ?? '', /students return Wednesday, January 6, 2027/);
  const popup = holidayPopupNote(holidayPopup, '2026-12-18');
  assert.equal(popup?.status, 'closed');
});

test('the holiday popup does not close the district before the break or on student return day', () => {
  assert.equal(holidayPopupNote(holidayPopup, '2026-12-17'), null);
  assert.equal(schoolNotesFromHtml(holidayPopup, '2026-12-17').length, 0);
  assert.equal(holidayPopupNote(holidayPopup, '2027-01-06'), null);
  assert.equal(schoolNotesFromHtml(holidayPopup, '2027-01-06').length, 0);
  assert.equal(holidayPopupNote(holidayPopup, '2027-01-05')?.status, 'closed');
});

test('Bastrop ISD stays closed from December 18 through January 5', () => {
  assert.equal(knownDistrictClosure('Bastrop', '2026-12-17'), null);
  assert.equal(knownDistrictClosure('Bastrop', '2026-12-18')?.status, 'closed');
  assert.equal(knownDistrictClosure('Bastrop', '2026-12-20')?.status, 'closed');
  assert.equal(knownDistrictClosure('Bastrop', '2027-01-04')?.status, 'closed');
  assert.equal(knownDistrictClosure('Bastrop', '2027-01-05')?.status, 'closed');
  assert.equal(knownDistrictClosure('Bastrop', '2027-01-06'), null);
  assert.match(knownDistrictClosure('Bastrop', '2026-12-20')?.note ?? '', /staff return Monday, January 4, 2027/);
  assert.match(knownDistrictClosure('Bastrop', '2026-12-20')?.note ?? '', /students return Wednesday, January 6, 2027/);
});

test('a blocked Bastrop ISD fetch still shows the holiday closure instead of the old reading', () => {
  const day = resolveSchoolDay(bastrop, '2026-12-20', '', savedNormal, '2026-12-20T18:16:00.000Z');
  assert.equal(day.status, 'closed');
  assert.equal(day.label, 'Closed');
  assert.equal(day.fromMemory, false);
  assert.doesNotMatch(day.label, /Live check failed/);
  assert.doesNotMatch(day.note, /No closing or delay is posted/);
  assert.match(day.note, /district popup reports/);
  const summary = schoolSummary([
    day,
    resolveSchoolDay(elgin, '2026-12-20', '', savedNormal, '2026-12-20T18:16:00.000Z'),
  ]);
  assert.equal(summary.label, 'Closed');
  assert.equal(summary.detail, 'Bastrop');
});

test('Elgin ISD is not marked closed without its own closure evidence', () => {
  assert.equal(knownDistrictClosure('Elgin', '2026-12-20'), null);
  const failed = resolveSchoolDay(elgin, '2026-12-20', '', savedNormal, '2026-12-20T18:16:00.000Z');
  assert.equal(failed.label, 'Live check failed');
  assert.equal(failed.fromMemory, true);
  const live = resolveSchoolDay(elgin, '2026-12-20', '<html><body>Welcome to Elgin ISD</body></html>', null);
  assert.equal(live.status, 'normal');
  assert.equal(live.label, 'Normal day');
});

test('after students return, a blocked Bastrop ISD fetch no longer applies the holiday closure', () => {
  const day = resolveSchoolDay(bastrop, '2027-01-06', '', savedNormal, '2027-01-06T14:00:00.000Z');
  assert.equal(day.label, 'Live check failed');
  assert.equal(day.fromMemory, true);
  assert.match(day.note, /No closing or delay is posted on the district homepage/);
  const live = resolveSchoolDay(bastrop, '2027-01-06', '<html><body>Welcome back</body></html>', null);
  assert.equal(live.status, 'normal');
  assert.equal(live.label, 'Normal day');
});
