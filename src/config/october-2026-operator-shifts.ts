import type { ShiftMember, ShiftRoster } from '../domain/shift-types';
import { SEPTEMBER_2026_OPERATOR_SHIFTS } from './september-2026-operator-shifts';
import { normalizePersonName } from '../utils/normalize-person-name';

// Octubre conserva la nómina de septiembre, con los cambios confirmados.
export const OCTOBER_2026_OPERATOR_SHIFTS = {
  ...SEPTEMBER_2026_OPERATOR_SHIFTS,
  'ESQUIVEL Juan Cruz': 'B',
  'MERLO Dan Ivan': 'D',
  'Nancy Farias': 'E',
} as const;

export const getOctober2026ShiftMembers = (): ShiftMember[] =>
  Object.entries(OCTOBER_2026_OPERATOR_SHIFTS).map(([originalName, shift]) => ({
    originalName,
    normalizedName: normalizePersonName(originalName),
    shift,
  }));

export const getOctober2026ShiftRoster = (): ShiftRoster => ({
  members: getOctober2026ShiftMembers(),
});
