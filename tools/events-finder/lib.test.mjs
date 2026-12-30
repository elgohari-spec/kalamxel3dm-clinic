import test from 'node:test';
import assert from 'node:assert/strict';
import { findDates, toEvent, sameEvent, dedupe, parseChat, cairoTime, toRow } from './lib.mjs';
import { build, readState } from './report.mjs';
const T = '2026-12-30', d = (s, y) => findDates(s, T, y).map(x => [x.start, x.end]);

test('date formats', () => {
  for (const [s, a, b] of [
    ['July 22-24, 2027', '2027-07-22', '2027-07-24'], ['22-24 July 2027', '2027-07-22', '2027-07-24'], ['25 January 2027', '2027-01-25', '2027-01-25'],
    ['19–20 Feb 2027', '2027-02-19', '2027-02-20'], ['30 June - 3 July 2027', '2027-06-30', '2027-07-03'], ['Jun 30–Jul 3, 2027', '2027-06-30', '2027-07-03'],
    ['22nd, 23rd & 24th of April 2027', '2027-04-22', '2027-04-24'], ['25/01/2027', '2027-01-25', '2027-01-25'], ['2027-02-03', '2027-02-03', '2027-02-03'],
    ['٢٢ - ٢٤ أبريل ٢٠٢٧', '2027-04-22', '2027-04-24'], ['Thursday 18th March 2027', '2027-03-18', '2027-03-18'], ['30 Dec 2026 - 2 Jan 2027', '2026-12-30', '2027-01-02'],
    ['From 11 to 13 March, 2027', '2027-03-11', '2027-03-13']]) assert.deepEqual(d(s), [[a, b]], s);
});
test('a missing year is flagged, never presented as fact', () => {
  assert.equal(findDates('17 June', T)[0].yearKnown, false);
  assert.deepEqual(d('Jan 28', 2027), [['2027-01-28', '2027-01-28']]);
});
test('non-dates are ignored', () => { for (const s of ['Mark 5 hours', '8 PM', 'may be 40 patients', '31 February 2027', '0122 57 839 52', 'mastering 3 marches']) assert.deepEqual(d(s), [], s); });
test('keeps ortho in Egypt or online, drops the rest', () => {
  const S = { name: 'X' }, ev = text => toEvent({ text, url: 'https://x.org' }, S, T);
  assert.equal(ev('Knee Arthroscopy Workshop\n12-13 March 2027\nMansoura University').city, 'المنصورة');
  assert.equal(ev('Knee Arthroscopy Workshop\n12-13 March 2027\nAthens, Greece'), null);
  assert.equal(ev('Hypertension Webinar\n12 March 2027'), null);
  assert.equal(ev('Knee Arthroscopy Workshop\n12-13 March 2026\nCairo'), null);
  const w = ev('Free registration: Spine Trauma Webinar\n12 March 2027, 8:30 PM Cairo time');
  assert.deepEqual([w.type, w.city, w.time, w.fee], ['web', '', '8:30 مساءً', 'مجاني']);
  assert.equal(cairoTime('8 PM CET'), '');
  assert.equal(toRow(w).length, 10);
});
test('the same event twice is one, ORP course stays separate', () => {
  const a = { start: '2027-07-02', title: 'Basic Principles of Fracture Management' };
  assert.ok(sameEvent(a, { ...a, title: 'AO Trauma Course—Basic Principles of Fracture Management' }));
  assert.ok(!sameEvent(a, { ...a, title: 'Basic Principles of Fracture Management for ORP' }));
  assert.equal(dedupe([{ ...a, from: 'poster', city: 'القاهرة' }, { ...a, from: 'text', city: '' }])[0].city, 'القاهرة');
});
test('WhatsApp export: no names or numbers survive', () => {
  const c = parseChat('12/28/26, 8:14 PM - Messages are end-to-end encrypted\n12/28/26, 8:15 PM - Dr Someone: Hip Course\n5 March 2027 Cairo\n12/28/26, 8:16 PM - +20 100 000 0000: IMG-20261228-WA0001.jpg (file attached)\n[29/12/2026, 20:14:02] Dr B: \u200e<attached: 0002-PHOTO.jpg>');
  assert.deepEqual(c, [{ text: 'Hip Course\n5 March 2027 Cairo', file: '' }, { text: '', file: 'IMG-20261228-WA0001.jpg' }, { text: '', file: '0002-PHOTO.jpg' }]);
});
test('report: only new events, memory survives, silent when nothing is new', () => {
  const e = toEvent({ text: 'Hip Course -- advanced\n5 March 2027 Cairo', url: 'https://x.org' }, { name: 'X' }, T), stats = [{ name: 'X', pages: 1, posters: 0, errors: [], found: 1 }];
  const r = build({ today: T, events: [e], stats }, [], []);
  assert.ok(r.send);
  const s = readState(r.body);
  assert.equal(s.seen[0].start, '2027-03-05');
  assert.equal(build({ today: T, events: [e], stats }, s.seen, []).send, false);
  const down = [{ name: 'X', pages: 0, posters: 0, errors: ['HTTP 403'], found: 0 }];
  assert.ok(build({ today: T, events: [], stats: down }, [], []).send);
  assert.equal(build({ today: T, events: [], stats: down }, [], ['X']).send, false);
});
