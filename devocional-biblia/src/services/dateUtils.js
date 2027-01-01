// Utilitários de data e cálculo dinâmico de dia atual, projeção anual e pendências

const MONTHS_BR = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];

const WEEKDAYS_BR = [
  'domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'
];

export function getCurrentYear(now = new Date()) {
  return now.getFullYear();
}

export function getWeekdayNamePT(year, month, day) {
  const dt = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(dt.getTime())) return '';
  return WEEKDAYS_BR[dt.getDay()] || '';
}

export function projectDaysForYear(daysList = [], targetYear = getCurrentYear()) {
  if (!Array.isArray(daysList)) return [];
  const yearNum = Number(targetYear) || getCurrentYear();
  return daysList.map(d => {
    if (!d || typeof d.date !== 'string') {
      return { ...d, planYear: yearNum };
    }
    const parts = d.date.split('-');
    if (parts.length < 3) {
      return { ...d, planYear: yearNum };
    }
    const mm = parts[1];
    const dd = parts[2];
    return {
      ...d,
      date: `${yearNum}-${mm}-${dd}`,
      dayOfWeek: getWeekdayNamePT(yearNum, Number(mm), Number(dd)) || d.dayOfWeek,
      planYear: yearNum
    };
  });
}

export function getTodayDay(daysList, now = new Date()) {
  if (!daysList || daysList.length === 0) return null;
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;

  const found = daysList.find(d => d.date === todayStr);
  if (found) return found;

  // Em anos bissextos (29/02), mapeia para 28/02 para preservar alinhamento de 365 dias
  const mmdd = (month === '02' && day === '29') ? '02-28' : `${month}-${day}`;
  const foundByMonthDay = daysList.find(d => typeof d.date === 'string' && d.date.endsWith(`-${mmdd}`));
  if (foundByMonthDay) return foundByMonthDay;

  // Fallback: cálculo de dia do ano
  const start = new Date(year, 0, 1);
  const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24)) + 1;
  const clamped = Math.min(Math.max(1, diffDays), 365);
  return daysList.find(d => d.id === clamped) || daysList[clamped - 1] || daysList[0];
}

export function getPendingDays(daysList, currentDayId, chapterProgress = {}, startDayId = 1) {
  if (!daysList) return [];
  const effectiveStart = startDayId || 1;
  return daysList.filter(d => {
    // Para novos usuários que iniciam o plano ao longo do ano:
    // Dias anteriores ao início do plano NUNCA são considerados pendências/atrasos!
    if (d.id < effectiveStart) return false;
    // Se o dia já está marcado como concluído, não é pendente
    if (d.completed) return false;
    // Se não é dia anterior a hoje, não é pendência acumulada
    if (d.id >= currentDayId) return false;
    // Se todos os capítulos do dia já foram concluídos individualmente, NÃO é pendência
    if (d.readings && d.readings.length > 0 && d.readings.every(r => !!chapterProgress[r]?.completed)) {
      return false;
    }
    return true;
  });
}

export function formatDateBR(dateStr, full = false, includeYear = false) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  const day = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const year = parts[0];

  if (full) {
    const base = `${day} de ${MONTHS_BR[monthIdx] || ''}`;
    return includeYear ? `${base} de ${year}` : base;
  }
  return includeYear ? `${parts[2]}/${parts[1]}/${year}` : `${parts[2]}/${parts[1]}`;
}
