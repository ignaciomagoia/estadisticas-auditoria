import { useEffect, useMemo, useState } from 'react';
import { loadAuditDataset } from '../services/auditDataService';
import type { AuditDataset, DatasetMeta } from '../types/audit';

interface WeeklyAuditContextState {
  datasets: AuditDataset[];
  isLoading: boolean;
}

// Una semana puede empezar en un mes y terminar en el siguiente. Se cargan
// solamente los dos períodos vecinos cuando el usuario abre la vista semanal.
export const useWeeklyAuditContext = (selectedPeriod: DatasetMeta | null, periods: DatasetMeta[], enabled: boolean): WeeklyAuditContextState => {
  const adjacentPeriods = useMemo(() => {
    if (!selectedPeriod || !enabled) return [];
    const selectedIndex = periods.findIndex((period) => period.id === selectedPeriod.id);
    if (selectedIndex < 0) return [];
    return [periods[selectedIndex - 1], periods[selectedIndex + 1]].filter((period): period is DatasetMeta => Boolean(period));
  }, [enabled, periods, selectedPeriod]);
  const adjacentPeriodIds = adjacentPeriods.map((period) => period.id).join('|');
  const [state, setState] = useState<WeeklyAuditContextState>({ datasets: [], isLoading: false });

  useEffect(() => {
    if (!enabled || !selectedPeriod) {
      setState({ datasets: [], isLoading: false });
      return;
    }

    let cancelled = false;
    setState((current) => ({ datasets: current.datasets, isLoading: true }));

    Promise.all(adjacentPeriods.map(loadAuditDataset))
      .then((datasets) => {
        if (!cancelled) setState({ datasets, isLoading: false });
      })
      .catch(() => {
        // La vista semanal continúa disponible con el mes seleccionado si un
        // archivo vecino no se pudiera leer.
        if (!cancelled) setState({ datasets: [], isLoading: false });
      });

    return () => {
      cancelled = true;
    };
  }, [adjacentPeriodIds, adjacentPeriods, enabled, selectedPeriod]);

  return state;
};
