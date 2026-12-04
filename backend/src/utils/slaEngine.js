/**
 * IST Working-Day SLA Engine
 * - All times calculated in IST (UTC+05:30)
 * - Skips Sundays, 2nd & 4th Saturdays, and holidays stored in DB
 * - Grievances raised after 18:00 IST count from the next working day
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toISTParts(dateInput) {
  const d = new Date(dateInput);
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth(), // 0-11
    day: ist.getUTCDate(), // 1-31
    dayOfWeek: ist.getUTCDay(), // 0 Sun .. 6 Sat
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
    isoDate: ist.toISOString().slice(0, 10),
  };
}

export function makeISTDate(year, month, day, hour = 18, minute = 0) {
  const utcMs = Date.UTC(year, month, day, hour, minute, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}

export function isSecondOrFourthSaturday(day, dayOfWeek) {
  if (dayOfWeek !== 6) return false;
  const occurrence = Math.ceil(day / 7);
  return occurrence === 2 || occurrence === 4;
}

export function buildHolidaySet(holidays = []) {
  return new Set(holidays.map((h) => (typeof h === 'string' ? h : h.date)));
}

export function isWorkingDay(dateInput, holidaySet) {
  const { day, dayOfWeek, isoDate } = toISTParts(dateInput);
  if (dayOfWeek === 0) return false; // Sunday
  if (isSecondOrFourthSaturday(day, dayOfWeek)) return false;
  if (holidaySet.has(isoDate)) return false;
  return true;
}

export function nextDayIST(year, month, day) {
  const d = new Date(Date.UTC(year, month, day + 1, 12, 0, 0));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
  };
}

/**
 * Adds `workingDays` IST working days to `startDate`, returning the deadline Date at 18:00 IST.
 * Wait: if startDate is at or before 18:00 on a working day, day 0 is that working day,
 * and `workingDays` working days later at 18:00 IST is the deadline.
 * If startDate is after 18:00 IST (hour > 18 || (hour === 18 && minute > 0) or >= 18:00?)
 * Requirement: "A grievance raised after 18:00 counts from the next working day."
 * So:
 *  - Friday 17:00 IST -> counts from Friday; if Monday is a holiday & Saturday is 2nd/4th Sat (or Sunday),
 *    1 working day = Saturday (if 1st/3rd/5th) or Tuesday (if 2nd/4th Sat + Sun + Mon holiday).
 *  - Friday 18:05 IST -> shifts start to next working day first, then adds `workingDays` working days!
 */
export function addWorkingDaysIST(startDate, workingDays, holidays = [], options = {}) {
  const { preserveTime = false } = options;
  const holidaySet = buildHolidaySet(holidays);
  const start = toISTParts(startDate);

  let cur = { year: start.year, month: start.month, day: start.day };
  const startMidday = makeISTDate(cur.year, cur.month, cur.day, 12, 0);

  const after1800 = start.hour > 18 || (start.hour === 18 && start.minute > 0);
  if (after1800 || !isWorkingDay(startMidday, holidaySet)) {
    do {
      cur = nextDayIST(cur.year, cur.month, cur.day);
    } while (!isWorkingDay(makeISTDate(cur.year, cur.month, cur.day, 12, 0), holidaySet));
  }

  let added = 0;
  while (added < workingDays) {
    cur = nextDayIST(cur.year, cur.month, cur.day);
    if (isWorkingDay(makeISTDate(cur.year, cur.month, cur.day, 12, 0), holidaySet)) {
      added += 1;
    }
  }

  return preserveTime
    ? makeISTDate(cur.year, cur.month, cur.day, start.hour, start.minute)
    : makeISTDate(cur.year, cur.month, cur.day, 18, 0);
}

/**
 * Counts whole working days elapsed between startDate and endDate (in IST).
 */
export function countWorkingDaysBetween(startDate, endDate, holidays = []) {
  const holidaySet = buildHolidaySet(holidays);
  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();
  if (endMs <= startMs) return 0;

  let cur = toISTParts(startDate);
  const endParts = toISTParts(endDate);
  if (cur.isoDate === endParts.isoDate) return 0;

  let count = 0;
  let guard = 0;
  while (guard < 500) {
    guard += 1;
    cur = nextDayIST(cur.year, cur.month, cur.day);
    const curMid = makeISTDate(cur.year, cur.month, cur.day, 12, 0);
    const curIso = toISTParts(curMid).isoDate;
    if (isWorkingDay(curMid, holidaySet)) {
      count += 1;
    }
    if (curIso >= endParts.isoDate) break;
  }
  return count;
}

export function formatISTDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);
  return `${datePart}, ${timePart} IST`;
}

export function getStatusLabel(prismaStatus) {
  switch (prismaStatus) {
    case 'UnderReview':
      return 'Under Review';
    case 'AwaitingContractor':
      return 'Awaiting Contractor';
    default:
      return prismaStatus;
  }
}

export function toPrismaStatus(uiStatus) {
  switch (uiStatus) {
    case 'Under Review':
      return 'UnderReview';
    case 'Awaiting Contractor':
      return 'AwaitingContractor';
    default:
      return uiStatus;
  }
}

