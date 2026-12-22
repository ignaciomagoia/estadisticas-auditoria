import type { AuditRecord } from '../types/audit';

export interface WeekPeriod {
  id: string;
  start: Date;
  end: Date;
  recordCount: number;
}

const atStartOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const getWeekStart = (date: Date) => {
  const start = atStartOfDay(date);
  const daysSinceFriday = (start.getDay() + 2) % 7;
  start.setDate(start.getDate() - daysSinceFriday);
  return start;
};

const toWeekId = (date: Date) => {
  const start = getWeekStart(date);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
};

export const getWeekPeriods = (records: AuditRecord[]): WeekPeriod[] => {
  const grouped = new Map<string, WeekPeriod>();

  records.forEach((record) => {
    const start = getWeekStart(record.date);
    const id = toWeekId(record.date);
    const current = grouped.get(id);
    grouped.set(id, {
      id,
      start,
      end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6),
      recordCount: (current?.recordCount ?? 0) + 1,
    });
  });

  return Array.from(grouped.values()).sort((left, right) => right.start.getTime() - left.start.getTime());
};

export const filterRecordsByWeek = (records: AuditRecord[], weekId: string) => records.filter((record) => toWeekId(record.date) === weekId);

export const formatWeekPeriod = (week: Pick<WeekPeriod, 'start' | 'end'>) => {
  const dayFormatter = new Intl.DateTimeFormat('es-AR', { day: 'numeric' });
  const monthFormatter = new Intl.DateTimeFormat('es-AR', { month: 'long' });
  const yearFormatter = new Intl.DateTimeFormat('es-AR', { year: 'numeric' });
  const startsAndEndsInSameMonth = week.start.getMonth() === week.end.getMonth() && week.start.getFullYear() === week.end.getFullYear();

  if (startsAndEndsInSameMonth) {
    return `Semana del ${dayFormatter.format(week.start)} al ${dayFormatter.format(week.end)} de ${monthFormatter.format(week.end)} de ${yearFormatter.format(week.end)}`;
  }

  return `Semana del ${dayFormatter.format(week.start)} de ${monthFormatter.format(week.start)} al ${dayFormatter.format(week.end)} de ${monthFormatter.format(week.end)} de ${yearFormatter.format(week.end)}`;
};
