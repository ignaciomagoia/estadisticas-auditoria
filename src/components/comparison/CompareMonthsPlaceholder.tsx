import { AlertTriangle, ArrowDown, ArrowUp, Loader2, Minus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getActionDistribution, getKpiSummary, getOperatorSummaries, getTopCorrectionReasons } from '../../services/metricsService';
import { loadAuditDataset } from '../../services/auditDataService';
import type { AuditDataset, DatasetMeta, KpiSummary, OperatorSummary } from '../../types/audit';
import { formatNumber, formatPercent } from '../../utils/formatters';

interface CompareMonthsPlaceholderProps {
  periods: DatasetMeta[];
}

interface ComparisonRow {
  label: string;
  monthA: number;
  monthB: number;
  kind: 'number' | 'percent';
}

interface OperatorComparisonRow {
  operator: string;
  totalA: number;
  totalB: number;
  validationA: number;
  validationB: number;
}

const formatDifference = (value: number, kind: ComparisonRow['kind']) => {
  const sign = value > 0 ? '+' : '';
  return kind === 'percent' ? `${sign}${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(value)} pp` : `${sign}${formatNumber(value)}`;
};

const Delta = ({ value, kind }: { value: number; kind: ComparisonRow['kind'] }) => {
  const Icon = value > 0 ? ArrowUp : value < 0 ? ArrowDown : Minus;
  const tone = value > 0 ? 'text-emerald-700' : value < 0 ? 'text-rose-700' : 'text-slate-500';
  return (
    <span className={`inline-flex items-center justify-end gap-1 font-semibold ${tone}`}>
      <Icon size={14} />
      {formatDifference(value, kind)}
    </span>
  );
};

const getComparisonRows = (monthA: KpiSummary, monthB: KpiSummary): ComparisonRow[] => [
  { label: 'Total auditorias', monthA: monthA.totalAudits, monthB: monthB.totalAudits, kind: 'number' },
  { label: 'Operadores auditados', monthA: monthA.totalOperators, monthB: monthB.totalOperators, kind: 'number' },
  { label: 'Porcentaje validado', monthA: monthA.validatedRate, monthB: monthB.validatedRate, kind: 'percent' },
  { label: '% corregido u observado', monthA: monthA.noveltyRate, monthB: monthB.noveltyRate, kind: 'percent' },
  { label: 'Casos validados', monthA: monthA.validCount, monthB: monthB.validCount, kind: 'number' },
  { label: 'Casos corregidos', monthA: monthA.correctedCount, monthB: monthB.correctedCount, kind: 'number' },
  { label: 'Casos observados', monthA: monthA.observedCount, monthB: monthB.observedCount, kind: 'number' },
];

const getOperatorComparison = (monthA: OperatorSummary[], monthB: OperatorSummary[]): OperatorComparisonRow[] => {
  const summariesA = new Map(monthA.map((summary) => [summary.operator, summary]));
  const summariesB = new Map(monthB.map((summary) => [summary.operator, summary]));
  const operators = new Set([...summariesA.keys(), ...summariesB.keys()]);

  return Array.from(operators)
    .map((operator) => {
      const summaryA = summariesA.get(operator);
      const summaryB = summariesB.get(operator);
      return {
        operator,
        totalA: summaryA?.totalAudits ?? 0,
        totalB: summaryB?.totalAudits ?? 0,
        validationA: summaryA?.validatedRate ?? 0,
        validationB: summaryB?.validatedRate ?? 0,
      };
    })
    .sort((left, right) => Math.abs(right.totalB - right.totalA) - Math.abs(left.totalB - left.totalA) || left.operator.localeCompare(right.operator, 'es'))
    .slice(0, 12);
};

const getReasonComparison = (datasetA: AuditDataset, datasetB: AuditDataset) => {
  const reasonMap = new Map<string, { label: string; monthA: number; monthB: number }>();

  getTopCorrectionReasons(datasetA.records, 10).forEach((reason) => {
    reasonMap.set(reason.key, { label: reason.label, monthA: reason.count, monthB: 0 });
  });
  getTopCorrectionReasons(datasetB.records, 10).forEach((reason) => {
    const current = reasonMap.get(reason.key);
    reasonMap.set(reason.key, { label: current?.label ?? reason.label, monthA: current?.monthA ?? 0, monthB: reason.count });
  });

  return Array.from(reasonMap.values())
    .sort((left, right) => Math.max(right.monthA, right.monthB) - Math.max(left.monthA, left.monthB) || left.label.localeCompare(right.label, 'es'))
    .slice(0, 10);
};

export const CompareMonthsPlaceholder = ({ periods }: CompareMonthsPlaceholderProps) => {
  const [monthAId, setMonthAId] = useState('');
  const [monthBId, setMonthBId] = useState('');
  const [datasets, setDatasets] = useState<{ monthA: AuditDataset; monthB: AuditDataset } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (periods.length === 0) return;
    setMonthAId((current) => (periods.some((period) => period.id === current) ? current : periods[Math.max(0, periods.length - 2)]?.id ?? ''));
    setMonthBId((current) => (periods.some((period) => period.id === current) ? current : periods[periods.length - 1]?.id ?? ''));
  }, [periods]);

  const monthA = useMemo(() => periods.find((period) => period.id === monthAId) ?? null, [monthAId, periods]);
  const monthB = useMemo(() => periods.find((period) => period.id === monthBId) ?? null, [monthBId, periods]);

  useEffect(() => {
    if (!monthA || !monthB) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    Promise.all([loadAuditDataset(monthA), loadAuditDataset(monthB)])
      .then(([datasetA, datasetB]) => {
        if (!cancelled) setDatasets({ monthA: datasetA, monthB: datasetB });
      })
      .catch((loadError: Error) => {
        if (!cancelled) {
          setDatasets(null);
          setError(loadError.message);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [monthA, monthB]);

  if (periods.length < 2) {
    return <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-700 shadow-sm">Agrega al menos un segundo archivo para habilitar la comparacion.</section>;
  }

  const summaryA = datasets ? getKpiSummary(datasets.monthA.records) : null;
  const summaryB = datasets ? getKpiSummary(datasets.monthB.records) : null;
  const comparisonRows = summaryA && summaryB ? getComparisonRows(summaryA, summaryB) : [];
  const actionsA = datasets ? new Map(getActionDistribution(datasets.monthA.records).map((item) => [item.label, item.count])) : new Map<string, number>();
  const actionsB = datasets ? new Map(getActionDistribution(datasets.monthB.records).map((item) => [item.label, item.count])) : new Map<string, number>();
  const reasonRows = datasets ? getReasonComparison(datasets.monthA, datasets.monthB) : [];
  const operatorRows = datasets ? getOperatorComparison(getOperatorSummaries(datasets.monthA.records), getOperatorSummaries(datasets.monthB.records)) : [];

  return (
    <section className="grid gap-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-950">Comparar meses</h2>
        <p className="mt-1 text-sm text-slate-500">Compara los datos completos de cada Excel, sin aplicar los filtros de la vista mensual.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Mes A
            <select value={monthAId} onChange={(event) => setMonthAId(event.target.value)} className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100">
              {periods.map((period) => <option key={period.id} value={period.id}>{period.monthLabel}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Mes B
            <select value={monthBId} onChange={(event) => setMonthBId(event.target.value)} className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100">
              {periods.map((period) => <option key={period.id} value={period.id}>{period.monthLabel}</option>)}
            </select>
          </label>
        </div>
      </div>

      {isLoading ? <div className="flex min-h-56 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm"><Loader2 className="mr-3 animate-spin" size={22} /> Cargando los dos periodos...</div> : null}

      {error ? (
        <div className="flex gap-3 rounded-lg border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
          <AlertTriangle size={20} />
          <div><p className="font-semibold">No se pudo cargar la comparacion.</p><p className="mt-1">{error}</p></div>
        </div>
      ) : null}

      {datasets && summaryA && summaryB && !isLoading ? (
        <>
          {monthAId === monthBId ? <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Seleccionaste el mismo mes en ambos lados. Elegí otro período para ver variaciones.</p> : null}

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-4"><h2 className="text-base font-semibold text-slate-950">Indicadores generales</h2><p className="mt-1 text-sm text-slate-500">La variacion compara Mes B contra Mes A.</p></div>
            <div className="max-w-full overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3 text-left font-semibold">Indicador</th><th className="px-4 py-3 text-right font-semibold">{monthA?.monthLabel}</th><th className="px-4 py-3 text-right font-semibold">{monthB?.monthLabel}</th><th className="px-4 py-3 text-right font-semibold">Variacion</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {comparisonRows.map((row) => {
                    const difference = row.monthB - row.monthA;
                    const formatter = row.kind === 'percent' ? formatPercent : formatNumber;
                    return <tr key={row.label}><td className="px-4 py-3 font-medium text-slate-900">{row.label}</td><td className="px-4 py-3 text-right">{formatter(row.monthA)}</td><td className="px-4 py-3 text-right">{formatter(row.monthB)}</td><td className="px-4 py-3 text-right"><Delta value={difference} kind={row.kind} /></td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-4"><h2 className="text-base font-semibold text-slate-950">Acciones auditadas</h2></div>
              <div className="max-w-full overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3 text-left font-semibold">Accion</th><th className="px-4 py-3 text-right font-semibold">{monthA?.monthLabel}</th><th className="px-4 py-3 text-right font-semibold">{monthB?.monthLabel}</th><th className="px-4 py-3 text-right font-semibold">Variacion</th></tr></thead><tbody className="divide-y divide-slate-100">
                {['Validado', 'Corregido', 'Observado'].map((action) => {
                  const valueA = actionsA.get(action) ?? 0;
                  const valueB = actionsB.get(action) ?? 0;
                  return <tr key={action}><td className="px-4 py-3 font-medium text-slate-900">{action}</td><td className="px-4 py-3 text-right">{formatNumber(valueA)}</td><td className="px-4 py-3 text-right">{formatNumber(valueB)}</td><td className="px-4 py-3 text-right"><Delta value={valueB - valueA} kind="number" /></td></tr>;
                })}
              </tbody></table></div>
            </section>

            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-4"><h2 className="text-base font-semibold text-slate-950">Motivos de correccion u observacion</h2><p className="mt-1 text-sm text-slate-500">Motivos con mayor volumen en cualquiera de los dos meses.</p></div>
              <div className="max-h-100 overflow-auto"><table className="min-w-full text-sm"><thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th className="px-4 py-3 text-left font-semibold">Motivo</th><th className="px-4 py-3 text-right font-semibold">Mes A</th><th className="px-4 py-3 text-right font-semibold">Mes B</th><th className="px-4 py-3 text-right font-semibold">Variacion</th></tr></thead><tbody className="divide-y divide-slate-100">
                {reasonRows.map((reason) => <tr key={reason.label}><td className="max-w-64 px-4 py-3 text-slate-900">{reason.label}</td><td className="px-4 py-3 text-right">{formatNumber(reason.monthA)}</td><td className="px-4 py-3 text-right">{formatNumber(reason.monthB)}</td><td className="px-4 py-3 text-right"><Delta value={reason.monthB - reason.monthA} kind="number" /></td></tr>)}
              </tbody></table></div>
            </section>
          </div>

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-4"><h2 className="text-base font-semibold text-slate-950">Operadores con mayor cambio de volumen</h2><p className="mt-1 text-sm text-slate-500">Incluye altas, bajas y cambios en la cantidad de auditorias.</p></div>
            <div className="max-w-full overflow-x-auto"><table className="min-w-180 text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3 text-left font-semibold">Operador</th><th className="px-4 py-3 text-right font-semibold">Auditorias A</th><th className="px-4 py-3 text-right font-semibold">Auditorias B</th><th className="px-4 py-3 text-right font-semibold">Variacion</th><th className="px-4 py-3 text-right font-semibold">% validado A</th><th className="px-4 py-3 text-right font-semibold">% validado B</th></tr></thead><tbody className="divide-y divide-slate-100">
              {operatorRows.map((operator) => <tr key={operator.operator}><td className="px-4 py-3 font-medium text-slate-900">{operator.operator}</td><td className="px-4 py-3 text-right">{formatNumber(operator.totalA)}</td><td className="px-4 py-3 text-right">{formatNumber(operator.totalB)}</td><td className="px-4 py-3 text-right"><Delta value={operator.totalB - operator.totalA} kind="number" /></td><td className="px-4 py-3 text-right">{formatPercent(operator.validationA)}</td><td className="px-4 py-3 text-right">{formatPercent(operator.validationB)}</td></tr>)}
            </tbody></table></div>
          </section>
        </>
      ) : null}
    </section>
  );
};
