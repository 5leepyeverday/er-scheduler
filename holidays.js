'use strict';

// Korean public holidays data
// Lunar-based holidays hardcoded for 2024-2032
const LUNAR_HOLIDAYS = {
  seollal: { // 설날 전날, 당일, 다음날
    2024: ['2024-02-09','2024-02-10','2024-02-11'],
    2025: ['2025-01-28','2025-01-29','2025-01-30'],
    2026: ['2026-02-16','2026-02-17','2026-02-18'],
    2027: ['2027-02-06','2027-02-07','2027-02-08'],
    2028: ['2028-01-26','2028-01-27','2028-01-28'],
    2029: ['2029-02-12','2029-02-13','2029-02-14'],
    2030: ['2030-02-02','2030-02-03','2030-02-04'],
    2031: ['2031-01-22','2031-01-23','2031-01-24'],
    2032: ['2032-02-10','2032-02-11','2032-02-12'],
  },
  chuseok: { // 추석 전날, 당일, 다음날
    2024: ['2024-09-16','2024-09-17','2024-09-18'],
    2025: ['2025-10-05','2025-10-06','2025-10-07'],
    2026: ['2026-09-24','2026-09-25','2026-09-26'],
    2027: ['2027-09-14','2027-09-15','2027-09-16'],
    2028: ['2028-10-02','2028-10-03','2028-10-04'],
    2029: ['2029-09-21','2029-09-22','2029-09-23'],
    2030: ['2030-09-11','2030-09-12','2030-09-13'],
    2031: ['2031-09-30','2031-10-01','2031-10-02'],
    2032: ['2032-09-18','2032-09-19','2032-09-20'],
  },
  buddha: { // 부처님오신날
    2024: '2024-05-15',
    2025: '2025-05-05',
    2026: '2026-05-24',
    2027: '2027-05-13',
    2028: '2028-05-02',
    2029: '2029-05-20',
    2030: '2030-05-09',
    2031: '2031-05-28',
    2032: '2032-05-15',
  }
};

// Fixed solar holidays (month, day)
const FIXED_HOLIDAYS = [
  { month: 1,  day: 1,  name: '신정' },
  { month: 3,  day: 1,  name: '삼일절' },
  { month: 5,  day: 5,  name: '어린이날' },
  { month: 6,  day: 6,  name: '현충일' },
  { month: 8,  day: 15, name: '광복절' },
  { month: 10, day: 3,  name: '개천절' },
  { month: 10, day: 9,  name: '한글날' },
  { month: 12, day: 25, name: '크리스마스' },
];

function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

function getDayOfWeek(dateStr) {
  return new Date(dateStr + 'T00:00:00').getDay(); // 0=Sun
}

/**
 * Build a Set of holiday date strings for the given year range [yearStart, yearEnd].
 * Includes weekends, fixed holidays, lunar holidays, and substitute holidays.
 */
function buildHolidaySet(yearStart, yearEnd) {
  const holidays = new Set();

  for (let y = yearStart; y <= yearEnd; y++) {
    // --- Fixed solar holidays ---
    for (const h of FIXED_HOLIDAYS) {
      const ds = `${y}-${String(h.month).padStart(2,'0')}-${String(h.day).padStart(2,'0')}`;
      holidays.add(ds);
    }

    // --- Lunar holidays ---
    if (LUNAR_HOLIDAYS.seollal[y]) {
      LUNAR_HOLIDAYS.seollal[y].forEach(d => holidays.add(d));
    }
    if (LUNAR_HOLIDAYS.chuseok[y]) {
      LUNAR_HOLIDAYS.chuseok[y].forEach(d => holidays.add(d));
    }
    if (LUNAR_HOLIDAYS.buddha[y]) {
      holidays.add(LUNAR_HOLIDAYS.buddha[y]);
    }
  }

  // --- Substitute holidays (대체공휴일) ---
  // Collect all non-weekend holidays and check if they fall on weekends
  // Rules:
  //  - If a holiday falls on Sunday -> next Monday is substitute
  //  - 어린이날: if Saturday -> next Monday is substitute
  //  - 설날/추석: if any of the 3 days falls on Sun or overlaps -> next non-holiday weekday
  const substitutes = new Set();

  function addSubstitute(dateStr) {
    let candidate = addDays(dateStr, 1);
    // Skip if candidate is already a holiday or weekend
    while (holidays.has(candidate) || substitutes.has(candidate) ||
           getDayOfWeek(candidate) === 0 || getDayOfWeek(candidate) === 6) {
      candidate = addDays(candidate, 1);
    }
    substitutes.add(candidate);
  }

  // Check fixed holidays
  for (let y = yearStart; y <= yearEnd; y++) {
    for (const h of FIXED_HOLIDAYS) {
      const ds = `${y}-${String(h.month).padStart(2,'0')}-${String(h.day).padStart(2,'0')}`;
      const dow = getDayOfWeek(ds);
      if (dow === 0) { // Sunday
        addSubstitute(ds);
      } else if (h.month === 5 && h.day === 5 && dow === 6) { // 어린이날 Saturday
        addSubstitute(ds);
      }
    }

    // Lunar holidays substitute
    const seollalDays = LUNAR_HOLIDAYS.seollal[y] || [];
    const chuseokDays = LUNAR_HOLIDAYS.chuseok[y] || [];

    for (const group of [seollalDays, chuseokDays]) {
      for (const ds of group) {
        const dow = getDayOfWeek(ds);
        if (dow === 0 || dow === 6) {
          addSubstitute(group[group.length - 1]); // substitute after last day of the group
          break;
        }
      }
    }

    // Buddha's birthday substitute
    const buddhaDay = LUNAR_HOLIDAYS.buddha[y];
    if (buddhaDay) {
      const dow = getDayOfWeek(buddhaDay);
      if (dow === 0) addSubstitute(buddhaDay);
      else if (dow === 6) addSubstitute(buddhaDay);
    }
  }

  substitutes.forEach(d => holidays.add(d));

  return holidays;
}

/**
 * Returns true if the given Date object is a public holiday (excluding weekends,
 * those are checked separately with isHoliday).
 */
function isPublicHoliday(date, holidaySet) {
  return holidaySet.has(toDateStr(date));
}

/**
 * Returns true if the date is a weekend or public holiday.
 */
function isHoliday(date, holidaySet) {
  const dow = date.getDay();
  if (dow === 0 || dow === 6) return true;
  return holidaySet.has(toDateStr(date));
}

/**
 * Get holiday name for display (returns empty string if not a holiday).
 */
function getHolidayName(dateStr, year) {
  // Check fixed
  const d = new Date(dateStr + 'T00:00:00');
  const m = d.getMonth() + 1;
  const day = d.getDate();

  for (const h of FIXED_HOLIDAYS) {
    if (h.month === m && h.day === day) return h.name;
  }

  const seollal = LUNAR_HOLIDAYS.seollal[year] || [];
  if (seollal.includes(dateStr)) {
    const idx = seollal.indexOf(dateStr);
    return idx === 0 ? '설날 전날' : idx === 1 ? '설날' : '설날 다음날';
  }

  const chuseok = LUNAR_HOLIDAYS.chuseok[year] || [];
  if (chuseok.includes(dateStr)) {
    const idx = chuseok.indexOf(dateStr);
    return idx === 0 ? '추석 전날' : idx === 1 ? '추석' : '추석 다음날';
  }

  if (LUNAR_HOLIDAYS.buddha[year] === dateStr) return '부처님오신날';

  return '대체공휴일';
}
