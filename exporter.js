'use strict';

/**
 * Export schedule to CSV string.
 */
function exportCSV(entries, doctorStats) {
  const rows = [];
  rows.push(['날짜', '요일', '구분', '데이 근무자', '나이트 근무자', '데이 인원', '나이트 인원']);

  for (const e of entries) {
    const dow = DOW_LABELS[e.date.getDay()];
    const type = e.isHoliday ? '휴일' : '평일';
    if (!e.isWorking) {
      rows.push([e.dateStr, dow, type, '(비근무)', '(비근무)', '', '']);
    } else {
      const dayWorkers = (e.dayShift || []).map(i => indexToLabel(i)).join(', ');
      const nightWorkers = (e.nightShift || []).map(i => indexToLabel(i)).join(', ');
      rows.push([
        e.dateStr, dow, type,
        dayWorkers, nightWorkers,
        e.dayShift ? e.dayShift.length : 0,
        e.nightShift ? e.nightShift.length : 0,
      ]);
    }
  }

  rows.push([]);
  rows.push(['=== 의사별 근무 통계 ===']);
  rows.push(['의사', '평일 데이', '평일 나이트', '휴일 데이', '휴일 나이트', '총계']);
  for (const s of doctorStats) {
    rows.push([s.label, s.weekdayDay, s.weekdayNight, s.holidayDay, s.holidayNight, s.total]);
  }

  return rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
}

/**
 * Trigger CSV download in the browser.
 */
function downloadCSV(entries, doctorStats) {
  const csv = exportCSV(entries, doctorStats);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, 'ER_schedule.csv');
}

/**
 * Export to Excel using SheetJS (xlsx).
 * SheetJS must be loaded before calling this.
 */
function downloadExcel(entries, doctorStats) {
  if (typeof XLSX === 'undefined') {
    alert('Excel 라이브러리(SheetJS)가 로드되지 않았습니다.');
    return;
  }

  const wb = XLSX.utils.book_new();

  // --- Sheet 1: Schedule ---
  const schedData = [['날짜', '요일', '구분', '데이 근무자', '나이트 근무자', '데이 인원', '나이트 인원']];
  for (const e of entries) {
    const dow = DOW_LABELS[e.date.getDay()];
    const type = e.isHoliday ? '휴일' : '평일';
    if (!e.isWorking) {
      schedData.push([e.dateStr, dow, type, '', '', '', '']);
    } else {
      const dayW = (e.dayShift || []).map(i => indexToLabel(i)).join(', ');
      const nightW = (e.nightShift || []).map(i => indexToLabel(i)).join(', ');
      schedData.push([e.dateStr, dow, type, dayW, nightW,
        e.dayShift ? e.dayShift.length : 0,
        e.nightShift ? e.nightShift.length : 0]);
    }
  }

  const ws1 = XLSX.utils.aoa_to_sheet(schedData);

  // Column widths
  ws1['!cols'] = [
    { wch: 12 }, { wch: 6 }, { wch: 8 },
    { wch: 20 }, { wch: 20 }, { wch: 10 }, { wch: 10 }
  ];

  // Color rows: yellow for working day rows (data rows starting at index 1)
  // SheetJS free version doesn't support cell styles; skip coloring for free version.
  // Users can apply formatting manually in Excel.

  XLSX.utils.book_append_sheet(wb, ws1, '근무 일정');

  // --- Sheet 2: Doctor Stats ---
  const statsData = [['의사', '평일 데이', '평일 나이트', '휴일 데이', '휴일 나이트', '총계']];
  for (const s of doctorStats) {
    statsData.push([s.label, s.weekdayDay, s.weekdayNight, s.holidayDay, s.holidayNight, s.total]);
  }
  const ws2 = XLSX.utils.aoa_to_sheet(statsData);
  ws2['!cols'] = [{ wch: 8 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(wb, ws2, '의사별 통계');

  XLSX.writeFile(wb, 'ER_schedule.xlsx');
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
