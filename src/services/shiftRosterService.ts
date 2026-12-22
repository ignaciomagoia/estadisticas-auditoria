import { getAugust2026ShiftRoster } from '../config/august-2026-operator-shifts';
import { getJuly2026ShiftRoster } from '../config/july-2026-operator-shifts';
import { getOctober2026ShiftRoster } from '../config/october-2026-operator-shifts';
import { getNovember2026ShiftRoster } from '../config/november-2026-operator-shifts';
import { getDecember2026ShiftRoster } from '../config/december-2026-operator-shifts';
import { getSeptember2026ShiftRoster } from '../config/september-2026-operator-shifts';
import type { ShiftRoster } from '../domain/shift-types';
import type { DatasetMeta } from '../types/audit';

export const LEGACY_SHIFT_ROSTER_PATH = '/data/turnos/nomina-turnos.xlsx';

const isJuly2026 = (period: DatasetMeta | null) => period?.year === 2026 && period.month === 7;
const isAugust2026 = (period: DatasetMeta | null) => period?.year === 2026 && period.month === 8;
const isSeptember2026 = (period: DatasetMeta | null) => period?.year === 2026 && period.month === 9;
const isOctober2026 = (period: DatasetMeta | null) => period?.year === 2026 && period.month === 10;
const isNovember2026 = (period: DatasetMeta | null) => period?.year === 2026 && period.month === 11;
const isDecember2026 = (period: DatasetMeta | null) => period?.year === 2026 && period.month === 12;

const loadLegacyShiftRoster = async (): Promise<ShiftRoster> => {
  const response = await fetch(LEGACY_SHIFT_ROSTER_PATH);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el archivo ${LEGACY_SHIFT_ROSTER_PATH}.`);
  }

  const buffer = await response.arrayBuffer();
  const { parseShiftRosterWorkbook } = await import('../data/shiftRosterParser');
  return parseShiftRosterWorkbook(buffer);
};

export const loadShiftRoster = async (period: DatasetMeta | null): Promise<ShiftRoster> => {
  if (isJuly2026(period)) return getJuly2026ShiftRoster();
  if (isAugust2026(period)) return getAugust2026ShiftRoster();
  if (isSeptember2026(period)) return getSeptember2026ShiftRoster();
  if (isOctober2026(period)) return getOctober2026ShiftRoster();
  if (isNovember2026(period)) return getNovember2026ShiftRoster();
  if (isDecember2026(period)) return getDecember2026ShiftRoster();
  return loadLegacyShiftRoster();
};
