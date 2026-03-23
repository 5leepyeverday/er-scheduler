'use strict';

/**
 * Config shape:
 * {
 *   numDoctors: number,          // total doctors (A, B, C, ...)
 *   startDate: Date,
 *   endDate: Date,
 *   workingDays: {               // keyed by JS day-of-week (0=Sun..6=Sat)
 *     [dow]: { day: number, night: number }
 *   },
 *   prevNightWorkers: number[],  // doctor indices who worked night on the day before startDate
 *   holidaySet: Set<string>,     // from buildHolidaySet()
 * }
 *
 * Returns:
 * {
 *   entries: ScheduleEntry[],
 *   warnings: string[],
 *   doctorStats: DoctorStat[],
 * }
 *
 * ScheduleEntry: { date, dateStr, isWorking, isHoliday, dayShift: number[]|null, nightShift: number[]|null, dayViolation, nightViolation }
 * DoctorStat: { id, label, weekdayDay, weekdayNight, holidayDay, holidayNight, total }
 */
function generateSchedule(config) {
  const { numDoctors, startDate, endDate, workingDays, prevNightWorkers, holidaySet } = config;

  // Doctor state
  const counts = Array.from({ length: numDoctors }, () => ({
    weekdayDay: 0, weekdayNight: 0, holidayDay: 0, holidayNight: 0
  }));

  // Track who worked night on the previous calendar day
  let lastNightWorkers = prevNightWorkers ? [...prevNightWorkers] : [];

  const entries = [];
  const warnings = [];

  // Iterate dates
  const cur = new Date(startDate);
  cur.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  while (cur <= end) {
    const dow = cur.getDay();
    const dateStr = toDateStr(cur);
    const holiday = isHoliday(cur, holidaySet);
    const isWorking = workingDays.hasOwnProperty(dow);

    if (!isWorking) {
      entries.push({ date: new Date(cur), dateStr, isWorking: false, isHoliday: holiday, dayShift: null, nightShift: null });
      // Non-working day: the "next day" constraint resets because there's no shift today
      lastNightWorkers = [];
      cur.setDate(cur.getDate() + 1);
      continue;
    }

    const { day: dayCount, night: nightCount } = workingDays[dow];
    const shiftPrefix = holiday ? 'holiday' : 'weekday';

    // --- Assign day shift ---
    const dayResult = assignWorkers(
      numDoctors, counts, lastNightWorkers, [], dayCount,
      shiftPrefix + 'Day', dateStr, '데이', warnings
    );

    // --- Assign night shift ---
    // Excluded: day shift workers (same-day constraint)
    const nightResult = assignWorkers(
      numDoctors, counts, [], dayResult.assigned, nightCount,
      shiftPrefix + 'Night', dateStr, '나이트', warnings
    );

    entries.push({
      date: new Date(cur),
      dateStr,
      isWorking: true,
      isHoliday: holiday,
      dayShift: dayResult.assigned,
      nightShift: nightResult.assigned,
      dayViolation: dayResult.violated,
      nightViolation: nightResult.violated,
    });

    lastNightWorkers = nightResult.assigned;
    cur.setDate(cur.getDate() + 1);
  }

  // Build doctor stats
  const doctorStats = Array.from({ length: numDoctors }, (_, i) => ({
    id: i,
    label: indexToLabel(i),
    ...counts[i],
    total: counts[i].weekdayDay + counts[i].weekdayNight + counts[i].holidayDay + counts[i].holidayNight,
  }));

  return { entries, warnings, doctorStats };
}

/**
 * Assign `needed` workers from [0..numDoctors-1],
 * excluding `hardExcluded` (constraint violation - carry from prev night),
 * excluding `softExcluded` (same-day conflict - already assigned today).
 *
 * Priority: lowest count for this shiftKey, then lowest total.
 * If not enough eligible after hard exclusion, pick best from hard-excluded (with violation flag).
 */
function assignWorkers(numDoctors, counts, hardExcluded, softExcluded, needed, shiftKey, dateStr, shiftLabel, warnings) {
  if (needed <= 0) return { assigned: [], violated: false };

  const allDoctors = Array.from({ length: numDoctors }, (_, i) => i);

  // Primary pool: not in hard or soft excluded
  let pool = allDoctors.filter(i => !hardExcluded.includes(i) && !softExcluded.includes(i));
  pool = sortByPriority(pool, counts, shiftKey);

  let assigned = pool.slice(0, needed);
  let violated = false;

  if (assigned.length < needed) {
    const still = needed - assigned.length;
    // Try soft-excluded only (same-day: day→night same person, less serious but still wrong)
    let fallback = allDoctors.filter(i => !hardExcluded.includes(i) && softExcluded.includes(i));
    fallback = sortByPriority(fallback, counts, shiftKey);
    assigned = [...assigned, ...fallback.slice(0, still)];
  }

  if (assigned.length < needed) {
    // Must use hard-excluded (constraint violation)
    const still2 = needed - assigned.length;
    let violators = allDoctors.filter(i => hardExcluded.includes(i) && !softExcluded.includes(i));
    violators = sortByPriority(violators, counts, shiftKey);
    assigned = [...assigned, ...violators.slice(0, still2)];
    violated = true;
    warnings.push(`⚠️ ${dateStr} ${shiftLabel}: 인원 부족으로 연속 근무 제약을 지킬 수 없습니다 (${still2}명 제약 위반).`);
  }

  if (assigned.length < needed) {
    warnings.push(`⚠️ ${dateStr} ${shiftLabel}: 의사 수 부족 (필요 ${needed}명, 배정 ${assigned.length}명).`);
  }

  // Update counts
  assigned.forEach(i => { counts[i][shiftKey]++; });

  return { assigned, violated };
}

function sortByPriority(pool, counts, shiftKey) {
  return [...pool].sort((a, b) => {
    const diff = counts[a][shiftKey] - counts[b][shiftKey];
    if (diff !== 0) return diff;
    const totalA = total(counts[a]);
    const totalB = total(counts[b]);
    return totalA - totalB;
  });
}

function total(c) {
  return c.weekdayDay + c.weekdayNight + c.holidayDay + c.holidayNight;
}

function indexToLabel(i) {
  // A-Z for 0-25, AA-AZ for 26+
  if (i < 26) return String.fromCharCode(65 + i);
  return String.fromCharCode(65 + Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26));
}

function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Day-of-week Korean labels
const DOW_LABELS = ['일', '월', '화', '수', '목', '금', '토'];
