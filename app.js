'use strict';

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon-Sun display order

let lastResult = null; // store last generated result

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderDayRows();
  bindEvents();
  setDefaultDates();
});

function setDefaultDates() {
  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  const firstDay = `${y}-${String(m).padStart(2,'0')}-01`;
  const lastDay = new Date(y, m, 0);
  const lastDayStr = `${y}-${String(m).padStart(2,'0')}-${String(lastDay.getDate()).padStart(2,'0')}`;
  document.getElementById('start-date').value = firstDay;
  document.getElementById('end-date').value = lastDayStr;
}

// ── Day configuration rows ────────────────────────────────────────────────────
function renderDayRows() {
  const container = document.getElementById('day-rows');
  container.innerHTML = '';
  for (const dow of DAY_ORDER) {
    const row = document.createElement('div');
    row.className = 'day-row';
    row.dataset.dow = dow;
    const isWeekend = (dow === 0 || dow === 6);
    row.innerHTML = `
      <label class="day-label ${isWeekend ? 'weekend' : ''}">
        <input type="checkbox" class="day-check" data-dow="${dow}">
        <span>${DAY_NAMES[dow]}요일</span>
      </label>
      <div class="shift-inputs" id="inputs-${dow}" style="display:none">
        <label>데이
          <input type="number" class="shift-count day-count" data-dow="${dow}" min="0" max="10" value="1" placeholder="인원">
          명
        </label>
        <label>나이트
          <input type="number" class="shift-count night-count" data-dow="${dow}" min="0" max="10" value="1" placeholder="인원">
          명
        </label>
      </div>
    `;
    container.appendChild(row);
  }

  // Toggle inputs when checkbox changes
  container.addEventListener('change', e => {
    if (e.target.classList.contains('day-check')) {
      const dow = e.target.dataset.dow;
      const inputs = document.getElementById(`inputs-${dow}`);
      inputs.style.display = e.target.checked ? 'flex' : 'none';
      updateCarryoverUI();
    }
  });
}

// ── Carryover UI ──────────────────────────────────────────────────────────────
function updateCarryoverUI() {
  const numDoctors = parseInt(document.getElementById('num-doctors').value) || 0;
  const container = document.getElementById('carryover-inputs');
  container.innerHTML = '';
  if (numDoctors < 1) return;

  for (let i = 0; i < numDoctors; i++) {
    const label = indexToLabel(i);
    const cb = document.createElement('label');
    cb.className = 'carryover-item';
    cb.innerHTML = `<input type="checkbox" class="carryover-check" value="${i}"> ${label}`;
    container.appendChild(cb);
  }
}

// ── Event bindings ────────────────────────────────────────────────────────────
function bindEvents() {
  document.getElementById('num-doctors').addEventListener('input', updateCarryoverUI);
  document.getElementById('btn-generate').addEventListener('click', onGenerateClick);
  document.getElementById('btn-modal-cancel').addEventListener('click', closeModal);
  document.getElementById('btn-modal-confirm').addEventListener('click', onConfirmGenerate);
  document.getElementById('btn-excel').addEventListener('click', () => {
    if (lastResult) downloadExcel(lastResult.entries, lastResult.doctorStats);
  });
  document.getElementById('btn-csv').addEventListener('click', () => {
    if (lastResult) downloadCSV(lastResult.entries, lastResult.doctorStats);
  });
}

// ── Validation & Modal ────────────────────────────────────────────────────────
function onGenerateClick() {
  const errors = [];
  const warnings = [];
  const cfg = collectConfig(errors, warnings);
  if (errors.length > 0) {
    showModal(errors, warnings, cfg, false);
    return;
  }
  showModal(errors, warnings, cfg, true);
}

function collectConfig(errors, warnings) {
  const numDoctors = parseInt(document.getElementById('num-doctors').value);
  const startStr = document.getElementById('start-date').value;
  const endStr = document.getElementById('end-date').value;

  if (!numDoctors || numDoctors < 1) errors.push('의사 수를 1명 이상 입력하세요.');
  if (numDoctors > 26) warnings.push(`의사 수가 ${numDoctors}명입니다. 라벨은 AA, AB... 방식으로 확장됩니다.`);
  if (!startStr) errors.push('시작일을 입력하세요.');
  if (!endStr) errors.push('종료일을 입력하세요.');

  let startDate = null, endDate = null;
  if (startStr && endStr) {
    startDate = new Date(startStr + 'T00:00:00');
    endDate = new Date(endStr + 'T00:00:00');
    if (startDate > endDate) errors.push('종료일이 시작일보다 빠릅니다.');
    const days = (endDate - startDate) / 86400000 + 1;
    if (days > 366) warnings.push(`기간이 ${days}일로 매우 깁니다.`);
  }

  // Working days
  const workingDays = {};
  const checkedDays = document.querySelectorAll('.day-check:checked');
  if (checkedDays.length === 0) errors.push('근무 요일을 1개 이상 선택하세요.');

  // Validate unchecked days don't have values (they're hidden but check anyway)
  document.querySelectorAll('.day-check').forEach(cb => {
    const dow = parseInt(cb.dataset.dow);
    const dayInp = document.querySelector(`.day-count[data-dow="${dow}"]`);
    const nightInp = document.querySelector(`.night-count[data-dow="${dow}"]`);
    if (!cb.checked) {
      // inputs are hidden but still have values — ignore them
      return;
    }
    const d = parseInt(dayInp.value) || 0;
    const n = parseInt(nightInp.value) || 0;
    if (d < 0 || n < 0) errors.push(`${DAY_NAMES[dow]}요일: 인원은 0 이상이어야 합니다.`);
    if (d === 0 && n === 0) warnings.push(`${DAY_NAMES[dow]}요일: 데이와 나이트 모두 0명입니다.`);
    if (d >= 5) warnings.push(`${DAY_NAMES[dow]}요일 데이 ${d}명: 5명 이상은 이례적으로 많습니다.`);
    if (n >= 5) warnings.push(`${DAY_NAMES[dow]}요일 나이트 ${n}명: 5명 이상은 이례적으로 많습니다.`);
    if (numDoctors && (d + n) > numDoctors) {
      errors.push(`${DAY_NAMES[dow]}요일: 데이(${d})+나이트(${n})=${d+n}명이 총 의사 수(${numDoctors})를 초과합니다.`);
    }
    workingDays[dow] = { day: d, night: n };
  });

  // Carryover
  const prevNightWorkers = [];
  document.querySelectorAll('.carryover-check:checked').forEach(cb => {
    prevNightWorkers.push(parseInt(cb.value));
  });

  return { numDoctors, startDate, endDate, startStr, endStr, workingDays, prevNightWorkers };
}

function showModal(errors, warnings, cfg, canConfirm) {
  const body = document.getElementById('modal-body');
  let html = '';

  if (errors.length > 0) {
    html += '<div class="modal-section error-section"><h3>오류 (수정 필요)</h3><ul>';
    errors.forEach(e => html += `<li>${e}</li>`);
    html += '</ul></div>';
  }

  if (warnings.length > 0) {
    html += '<div class="modal-section warning-section"><h3>경고</h3><ul>';
    warnings.forEach(w => html += `<li>${w}</li>`);
    html += '</ul></div>';
  }

  if (canConfirm && cfg) {
    html += '<div class="modal-section summary-section"><h3>입력 요약</h3>';
    html += `<p>의사 수: <strong>${cfg.numDoctors}명</strong> (${Array.from({length:cfg.numDoctors},(_,i)=>indexToLabel(i)).join(', ')})</p>`;
    html += `<p>기간: <strong>${cfg.startStr} ~ ${cfg.endStr}</strong></p>`;
    html += '<p>근무 요일 및 인원:</p><ul>';
    for (const dow of DAY_ORDER) {
      if (cfg.workingDays[dow]) {
        const { day, night } = cfg.workingDays[dow];
        html += `<li>${DAY_NAMES[dow]}요일: 데이 ${day}명 / 나이트 ${night}명</li>`;
      }
    }
    html += '</ul>';
    if (cfg.prevNightWorkers.length > 0) {
      const labels = cfg.prevNightWorkers.map(i => indexToLabel(i)).join(', ');
      html += `<p>이월 나이트 근무자: <strong>${labels}</strong></p>`;
    }
    html += '</div>';
  }

  body.innerHTML = html;
  document.getElementById('btn-modal-confirm').style.display = canConfirm ? 'inline-block' : 'none';
  document.getElementById('btn-modal-confirm').dataset.cfg = JSON.stringify(
    canConfirm ? { ...cfg, startDate: cfg.startDate?.toISOString(), endDate: cfg.endDate?.toISOString() } : {}
  );
  document.getElementById('modal').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modal').style.display = 'none';
}

function onConfirmGenerate() {
  closeModal();

  const errors = [], warnings = [];
  const cfg = collectConfig(errors, warnings);
  if (errors.length > 0) return;

  const yearStart = cfg.startDate.getFullYear();
  const yearEnd = cfg.endDate.getFullYear();
  const holidaySet = buildHolidaySet(yearStart, yearEnd + 1);

  const result = generateSchedule({
    numDoctors: cfg.numDoctors,
    startDate: cfg.startDate,
    endDate: cfg.endDate,
    workingDays: cfg.workingDays,
    prevNightWorkers: cfg.prevNightWorkers,
    holidaySet,
  });

  lastResult = result;
  renderResults(result, cfg);
  document.getElementById('section-results').style.display = 'block';
  document.getElementById('section-results').scrollIntoView({ behavior: 'smooth' });
}

// ── Render results ────────────────────────────────────────────────────────────
function renderResults(result, cfg) {
  const { entries, warnings, doctorStats } = result;

  // Warnings
  const warnDiv = document.getElementById('schedule-warnings');
  if (warnings.length > 0) {
    warnDiv.innerHTML = '<h3>⚠️ 생성 경고</h3><ul>' +
      warnings.map(w => `<li>${w}</li>`).join('') + '</ul>';
    warnDiv.style.display = 'block';
  } else {
    warnDiv.innerHTML = '<p class="success">✅ 제약 조건을 모두 만족하는 일정이 생성되었습니다.</p>';
    warnDiv.style.display = 'block';
  }

  // Group entries by month
  const months = {};
  for (const e of entries) {
    const key = e.dateStr.slice(0, 7);
    if (!months[key]) months[key] = [];
    months[key].push(e);
  }

  let html = '';
  for (const [monthKey, monthEntries] of Object.entries(months)) {
    html += `<h3 class="month-heading">${monthKey.replace('-', '년 ')}월</h3>`;
    html += buildMonthTable(monthEntries);
  }

  document.getElementById('schedule-table').innerHTML = html;

  // Stats table
  document.getElementById('stats-table').innerHTML = buildStatsTable(doctorStats);
}

function buildMonthTable(entries) {
  let html = '<div class="table-wrapper"><table class="schedule-table">';
  html += '<thead><tr><th>날짜</th><th>요일</th><th>구분</th><th class="shift-col day-col">데이</th><th class="shift-col night-col">나이트</th></tr></thead>';
  html += '<tbody>';

  for (const e of entries) {
    const dow = e.date.getDay();
    const dowLabel = DAY_NAMES[dow];
    const isWeekend = dow === 0 || dow === 6;
    const rowClass = e.isHoliday ? 'row-holiday' : (isWeekend ? 'row-weekend' : '');
    const dayNum = e.date.getDate();

    if (!e.isWorking) {
      html += `<tr class="${rowClass} row-nowork">
        <td>${dayNum}</td><td>${dowLabel}</td>
        <td>${e.isHoliday ? '휴일' : '평일'}</td>
        <td colspan="2" class="nowork-cell">비근무</td>
      </tr>`;
    } else {
      const dayWorkers = (e.dayShift || []).map(i => indexToLabel(i)).join(' ');
      const nightWorkers = (e.nightShift || []).map(i => indexToLabel(i)).join(' ');
      const dayClass = e.dayViolation ? 'violation' : '';
      const nightClass = e.nightViolation ? 'violation' : '';
      html += `<tr class="${rowClass}">
        <td>${dayNum}</td><td>${dowLabel}</td>
        <td>${e.isHoliday ? '휴일' : '평일'}</td>
        <td class="shift-cell day-cell ${dayClass}">${dayWorkers || '-'}</td>
        <td class="shift-cell night-cell ${nightClass}">${nightWorkers || '-'}</td>
      </tr>`;
    }
  }

  html += '</tbody></table></div>';
  return html;
}

function buildStatsTable(doctorStats) {
  let html = '<h3>의사별 근무 통계</h3><div class="table-wrapper"><table class="stats-table">';
  html += '<thead><tr><th>의사</th><th>평일 데이</th><th>평일 나이트</th><th>휴일 데이</th><th>휴일 나이트</th><th>총계</th></tr></thead>';
  html += '<tbody>';

  for (const s of doctorStats) {
    html += `<tr>
      <td class="doctor-label">${s.label}</td>
      <td>${s.weekdayDay}</td><td>${s.weekdayNight}</td>
      <td>${s.holidayDay}</td><td>${s.holidayNight}</td>
      <td><strong>${s.total}</strong></td>
    </tr>`;
  }
  html += '</tbody></table></div>';
  return html;
}

// ── Utility ───────────────────────────────────────────────────────────────────
function indexToLabel(i) {
  if (i < 26) return String.fromCharCode(65 + i);
  return String.fromCharCode(65 + Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26));
}
