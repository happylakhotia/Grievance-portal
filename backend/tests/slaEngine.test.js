import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addWorkingDaysIST,
  countWorkingDaysBetween,
  makeISTDate,
  toISTParts,
} from '../src/utils/slaEngine.js';

// December 2026 calendar reference:
// Dec 4, 2026 = Friday
// Dec 5, 2026 = 1st Saturday (WORKING DAY)
// Dec 6, 2026 = Sunday (SKIP)
// Dec 7, 2026 = Monday
// Dec 12, 2026 = 2nd Saturday (SKIP)
// Dec 13, 2026 = Sunday (SKIP)
// Dec 26, 2026 = 4th Saturday (SKIP)

test('skips Sundays and 2nd & 4th Saturdays, counts 1st Saturday', () => {
  // Friday Dec 4, 2026 at 11:00 IST
  const fri = makeISTDate(2026, 11, 4, 11, 0);
  // +1 working day -> Saturday Dec 5 (1st Saturday)
  const plus1 = addWorkingDaysIST(fri, 1, []);
  assert.equal(toISTParts(plus1).isoDate, '2026-12-05');

  // +2 working days -> skips Sun Dec 6 -> Monday Dec 7
  const plus2 = addWorkingDaysIST(fri, 2, []);
  assert.equal(toISTParts(plus2).isoDate, '2026-12-07');

  // Friday Dec 11, 2026 at 11:00 IST -> Dec 12 is 2nd Saturday (skip), Dec 13 is Sunday (skip)
  const fri2 = makeISTDate(2026, 11, 11, 11, 0);
  const nextWorking = addWorkingDaysIST(fri2, 1, []);
  assert.equal(toISTParts(nextWorking).isoDate, '2026-12-14');

  // Friday Dec 25 is a holiday, Dec 26 is 4th Saturday (skip), Dec 27 is Sunday (skip)
  const thu24 = makeISTDate(2026, 11, 24, 11, 0);
  const after4thSat = addWorkingDaysIST(thu24, 1, [{ date: '2026-12-25', name: 'Christmas' }]);
  assert.equal(toISTParts(after4thSat).isoDate, '2026-12-28');
});

test('panel scenario: Friday 17:00 IST when next Monday is a holiday', () => {
  // Friday Dec 4, 2026 at 17:00 IST, Monday Dec 7 is a holiday
  const fri1700 = makeISTDate(2026, 11, 4, 17, 0);
  const holidays = [{ date: '2026-12-07', name: 'Monday Holiday' }];

  // 2 working days ack deadline:
  // Day 1 = Sat Dec 5 (1st Sat)
  // Sun Dec 6 skipped, Mon Dec 7 skipped (holiday)
  // Day 2 = Tue Dec 8, 18:00 IST
  const ack = addWorkingDaysIST(fri1700, 2, holidays);
  assert.equal(toISTParts(ack).isoDate, '2026-12-08');
  assert.equal(toISTParts(ack).hour, 18);

  // 7 working days resolution deadline:
  // 1: Dec 5 (Sat), 2: Dec 8 (Tue), 3: Dec 9 (Wed), 4: Dec 10 (Thu), 5: Dec 11 (Fri),
  // [Dec 12 2nd Sat skip, Dec 13 Sun skip], 6: Dec 14 (Mon), 7: Dec 15 (Tue)
  const resDeadline = addWorkingDaysIST(fri1700, 7, holidays);
  assert.equal(toISTParts(resDeadline).isoDate, '2026-12-15');
});

test('after 18:00 IST submission counts from next working day', () => {
  // Monday Dec 7, 2026 at 18:30 IST -> starts counting from Tuesday Dec 8
  const monAfter18 = makeISTDate(2026, 11, 7, 18, 30);
  const dl = addWorkingDaysIST(monAfter18, 2, []);
  // Start shifts to Tue Dec 8, +2 working days -> Thu Dec 10
  assert.equal(toISTParts(dl).isoDate, '2026-12-10');
});

test('pause duration moves deadline forward by exact working days paused', () => {
  const holidays = [{ date: '2026-12-07', name: 'Monday Holiday' }];
  // Paused from Sat Dec 5 12:00 IST to Tue Dec 8 15:00 IST -> Sun Dec 6 & Mon Dec 7 skipped -> 1 working day paused
  const pausedAt = makeISTDate(2026, 11, 5, 12, 0);
  const resumedAt = makeISTDate(2026, 11, 8, 15, 0);
  const pausedDays = countWorkingDaysBetween(pausedAt, resumedAt, holidays);
  assert.equal(pausedDays, 1);

  // Paused from Tue Dec 8 10:00 IST to Thu Dec 10 10:00 IST -> exactly 2 working days paused
  const p2Start = makeISTDate(2026, 11, 8, 10, 0);
  const p2End = makeISTDate(2026, 11, 10, 10, 0);
  const paused2 = countWorkingDaysBetween(p2Start, p2End, holidays);
  assert.equal(paused2, 2);

  const origDeadline = makeISTDate(2026, 11, 15, 18, 0); // Tue Dec 15
  const shifted = addWorkingDaysIST(origDeadline, paused2, holidays, { preserveTime: true });
  assert.equal(toISTParts(shifted).isoDate, '2026-12-17'); // Thu Dec 17
});

