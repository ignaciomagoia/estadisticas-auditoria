import { CalendarRange } from 'lucide-react';
import type { WeekPeriod } from '../../domain/week-periods';
import { formatWeekPeriod } from '../../domain/week-periods';
import { formatNumber } from '../../utils/formatters';

interface WeeklyPeriodSelectorProps {
  weeks: WeekPeriod[];
  selectedWeekId: string;
  onChange: (weekId: string) => void;
}

export const WeeklyPeriodSelector = ({ weeks, selectedWeekId, onChange }: WeeklyPeriodSelectorProps) => {
  const activeWeek = weeks.find((week) => week.id === selectedWeekId) ?? null;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-slate-950">
            <CalendarRange size={19} className="text-sky-700" />
            <h2 className="text-base font-semibold">Vista semanal</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">Las semanas se agrupan de viernes a jueves e incluyen los registros disponibles de los meses vecinos cuando corresponde.</p>
        </div>
        <label className="flex w-full flex-col gap-1 text-sm font-medium text-slate-700 md:w-[26rem]">
          Semana
          <select value={selectedWeekId} onChange={(event) => onChange(event.target.value)} className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100">
            {weeks.map((week) => (
              <option key={week.id} value={week.id}>
                {formatWeekPeriod(week)} ({formatNumber(week.recordCount)} auditorias)
              </option>
            ))}
          </select>
        </label>
      </div>
      {activeWeek ? <p className="mt-3 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">Mostrando: {formatWeekPeriod(activeWeek)} — {formatNumber(activeWeek.recordCount)} auditorias.</p> : null}
    </section>
  );
};
