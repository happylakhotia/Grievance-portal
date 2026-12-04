/**
 * IST Working-Day SLA Engine
 * - All times in IST (UTC+05:30)
 * - Skips Sundays, 2nd & 4th Saturdays, and DB holidays
 * - Submissions after 18:00 IST count from next working day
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
  return new Date(utcMs).toISOString();
}

export function isSecondOrFourthSaturday(year, month, day, dayOfWeek) {
  if (dayOfWeek !== 6) return false;
  const occurrence = Math.ceil(day / 7);
  return occurrence === 2 || occurrence === 4;
}

export function isWorkingDay(dateInput, holidaySet) {
  const { year, month, day, dayOfWeek, isoDate } = toISTParts(dateInput);
  if (dayOfWeek === 0) return false; // Sunday
  if (isSecondOrFourthSaturday(year, month, day, dayOfWeek)) return false;
  if (holidaySet.has(isoDate)) return false;
  return true;
}

export function buildHolidaySet(holidays = []) {
  return new Set(holidays.map((h) => (typeof h === 'string' ? h : h.date)));
}

export function nextDayIST(year, month, day) {
  const d = new Date(Date.UTC(year, month, day + 1, 12, 0, 0));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
  };
}

export function addWorkingDaysIST(startIso, workingDays, holidays = []) {
  const holidaySet = buildHolidaySet(holidays);
  const start = toISTParts(startIso);

  let cur = { year: start.year, month: start.month, day: start.day };
  const startDateIso = makeISTDate(cur.year, cur.month, cur.day, 12, 0);

  // If submitted after 18:00 IST or on a non-working day, start counting from next working day
  const submittedAfter18 = start.hour >= 18;
  if (submittedAfter18 || !isWorkingDay(startDateIso, holidaySet)) {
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

  return makeISTDate(cur.year, cur.month, cur.day, 18, 0);
}

export function countWorkingDaysBetween(startIso, endIso, holidays = []) {
  const holidaySet = buildHolidaySet(holidays);
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (endMs <= startMs) return 0;

  let cur = toISTParts(startIso);
  const endParts = toISTParts(endIso);
  let count = 0;
  let guard = 0;
  while (guard < 400) {
    guard += 1;
    cur = nextDayIST(cur.year, cur.month, cur.day);
    const curIso = makeISTDate(cur.year, cur.month, cur.day, 12, 0);
    const curDayStr = toISTParts(curIso).isoDate;
    if (isWorkingDay(curIso, holidaySet)) {
      count += 1;
    }
    if (curDayStr >= endParts.isoDate) break;
  }
  return count;
}

export function formatISTDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatISTDateTime(iso, withSeconds = false) {
  if (!iso) return '—';
  const d = new Date(iso);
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
    ...(withSeconds ? { second: '2-digit' } : {}),
    hourCycle: 'h23',
  }).format(d);
  return `${datePart}, ${timePart} IST`;
}

export function formatINR(amount) {
  if (amount === null || amount === undefined || amount === '') return '—';
  const num = Number(amount);
  if (Number.isNaN(num)) return String(amount);
  return '₹' + new Intl.NumberFormat('en-IN').format(num);
}

export function computeSlaHealth(grievance, nowIso, holidays = []) {
  if (grievance.status === 'Closed' || grievance.status === 'Resolved') {
    return { code: 'resolved', label: grievance.status, remainingDays: 0 };
  }
  if (grievance.status === 'Breached') {
    const overdue = Math.max(1, countWorkingDaysBetween(grievance.currentDeadline, nowIso, holidays));
    return { code: 'overdue', label: 'Breached', overdueDays: overdue };
  }
  if (grievance.status === 'Awaiting Contractor') {
    return { code: 'paused', label: 'Paused', remainingDays: countWorkingDaysBetween(nowIso, grievance.currentDeadline, holidays) };
  }
  const nowMs = new Date(nowIso).getTime();
  const dlMs = new Date(grievance.currentDeadline).getTime();
  if (nowMs > dlMs) {
    const overdue = Math.max(1, countWorkingDaysBetween(grievance.currentDeadline, nowIso, holidays));
    return { code: 'overdue', label: 'Overdue', overdueDays: overdue };
  }
  const rem = countWorkingDaysBetween(nowIso, grievance.currentDeadline, holidays);
  if (rem <= 1) {
    return { code: 'approaching', label: 'Approaching', remainingDays: rem };
  }
  return { code: 'on_track', label: 'On Track', remainingDays: rem };
}
