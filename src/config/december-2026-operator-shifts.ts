import type { ShiftMember, ShiftRoster } from '../domain/shift-types';
import { normalizePersonName } from '../utils/normalize-person-name';
import { NOVEMBER_2026_OPERATOR_SHIFTS } from './november-2026-operator-shifts';

// Diciembre usa la última nómina confirmada (noviembre) hasta recibir una actualización.
export const DECEMBER_2026_OPERATOR_SHIFTS = { ...NOVEMBER_2026_OPERATOR_SHIFTS };

// Operadores confirmados para diciembre que no figuraban en la nómina base.
Object.assign(DECEMBER_2026_OPERATOR_SHIFTS, {
  'Agostina Diaz': 'E',
  'Emiliano Huerta': 'E',
  'Gabriela Colazo': 'E',
  'Sofia Sanabria': 'E',
});

export const getDecember2026ShiftMembers = (): ShiftMember[] =>
  Object.entries(DECEMBER_2026_OPERATOR_SHIFTS).map(([originalName, shift]) => ({
    originalName,
    normalizedName: normalizePersonName(originalName),
    shift,
  }));

export const getDecember2026ShiftRoster = (): ShiftRoster => ({
  members: getDecember2026ShiftMembers(),
});
