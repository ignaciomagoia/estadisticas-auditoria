import { getAugust2026ShiftMembers } from '../config/august-2026-operator-shifts';
import { getJuly2026ShiftMembers } from '../config/july-2026-operator-shifts';
import { OCTOBER_2026_OPERATOR_NAME_ALIASES } from '../config/october-2026-operator-name-aliases';
import { getOctober2026ShiftMembers } from '../config/october-2026-operator-shifts';
import { DECEMBER_2026_OPERATOR_NAME_ALIASES } from '../config/december-2026-operator-name-aliases';
import { getDecember2026ShiftMembers } from '../config/december-2026-operator-shifts';
import { NOVEMBER_2026_OPERATOR_NAME_ALIASES } from '../config/november-2026-operator-name-aliases';
import { getNovember2026ShiftMembers } from '../config/november-2026-operator-shifts';
import { SEPTEMBER_2026_OPERATOR_NAME_ALIASES } from '../config/september-2026-operator-name-aliases';
import { getSeptember2026ShiftMembers } from '../config/september-2026-operator-shifts';
import { OPERATOR_NAME_ALIASES } from '../config/operator-name-aliases';
import type { ShiftMember } from '../domain/shift-types';
import type { AuditDataset, AuditRecord, DatasetMeta } from '../types/audit';
import { areShortNameTokensContained, normalizePersonName } from '../utils/normalize-person-name';

const isJuly2026 = (meta: DatasetMeta | null) => meta?.year === 2026 && meta.month === 7;
const isAugust2026 = (meta: DatasetMeta | null) => meta?.year === 2026 && meta.month === 8;
const isSeptember2026 = (meta: DatasetMeta | null) => meta?.year === 2026 && meta.month === 9;
const isOctober2026 = (meta: DatasetMeta | null) => meta?.year === 2026 && meta.month === 10;
const isNovember2026 = (meta: DatasetMeta | null) => meta?.year === 2026 && meta.month === 11;
const isDecember2026 = (meta: DatasetMeta | null) => meta?.year === 2026 && meta.month === 12;

const toDisplayNameFromNormalizedKey = (normalizedName: string) =>
  normalizedName
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase('es-AR') + part.slice(1))
    .join(' ');

const getPeriodMembers = (meta: DatasetMeta | null) => {
  if (isJuly2026(meta)) return getJuly2026ShiftMembers();
  if (isAugust2026(meta)) return getAugust2026ShiftMembers();
  if (isSeptember2026(meta)) return getSeptember2026ShiftMembers();
  if (isOctober2026(meta)) return getOctober2026ShiftMembers();
  if (isNovember2026(meta)) return getNovember2026ShiftMembers();
  if (isDecember2026(meta)) return getDecember2026ShiftMembers();
  return [];
};

const getPeriodAliases = (meta: DatasetMeta | null) => {
  if (isOctober2026(meta)) {
    return { ...OPERATOR_NAME_ALIASES, ...SEPTEMBER_2026_OPERATOR_NAME_ALIASES, ...OCTOBER_2026_OPERATOR_NAME_ALIASES };
  }
  if (isNovember2026(meta)) {
    return { ...OPERATOR_NAME_ALIASES, ...NOVEMBER_2026_OPERATOR_NAME_ALIASES };
  }
  if (isDecember2026(meta)) {
    return { ...OPERATOR_NAME_ALIASES, ...NOVEMBER_2026_OPERATOR_NAME_ALIASES, ...DECEMBER_2026_OPERATOR_NAME_ALIASES };
  }
  if (isSeptember2026(meta)) return { ...OPERATOR_NAME_ALIASES, ...SEPTEMBER_2026_OPERATOR_NAME_ALIASES };
  return OPERATOR_NAME_ALIASES;
};

interface PeriodNameContext {
  members: ShiftMember[];
  aliases: Record<string, string>;
}

const getPeriodNameContext = (meta: DatasetMeta | null): PeriodNameContext => ({
  members: getPeriodMembers(meta),
  aliases: getPeriodAliases(meta),
});

const findUniqueByNormalizedName = (normalizedName: string, members: ShiftMember[]) => {
  const candidates = members.filter((member) => member.normalizedName === normalizedName);
  return candidates.length === 1 ? candidates[0] : null;
};

const findUniqueContainedMatch = (operatorName: string, members: ShiftMember[]) => {
  const candidates = members.filter(
    (member) => areShortNameTokensContained(operatorName, member.originalName) || areShortNameTokensContained(member.originalName, operatorName),
  );
  return candidates.length === 1 ? candidates[0] : null;
};

const getCanonicalOperatorNameFromContext = (operatorName: string, context: PeriodNameContext) => {
  const cleanedOperatorName = operatorName.trim().replace(/\s+/g, ' ');
  const normalizedOperatorName = normalizePersonName(cleanedOperatorName);
  const { members, aliases } = context;
  const aliasTarget = aliases[normalizedOperatorName];

  if (aliasTarget) {
    const aliasCandidate = findUniqueByNormalizedName(normalizePersonName(aliasTarget), members);
    if (aliasCandidate) return aliasCandidate.originalName;
  }

  return (
    findUniqueByNormalizedName(normalizedOperatorName, members)?.originalName ??
    findUniqueContainedMatch(cleanedOperatorName, members)?.originalName ??
    (aliasTarget ? toDisplayNameFromNormalizedKey(aliasTarget) : cleanedOperatorName)
  );
};

export const getCanonicalOperatorName = (operatorName: string, meta: DatasetMeta | null) => getCanonicalOperatorNameFromContext(operatorName, getPeriodNameContext(meta));

export const canonicalizeAuditRecords = (records: AuditRecord[], meta: DatasetMeta | null) => {
  const context = getPeriodNameContext(meta);
  const canonicalNames = new Map<string, string>();

  return records.map((record) => {
    const canonicalOperator = canonicalNames.get(record.operator) ?? getCanonicalOperatorNameFromContext(record.operator, context);
    canonicalNames.set(record.operator, canonicalOperator);
    return canonicalOperator === record.operator ? record : { ...record, operator: canonicalOperator };
  });
};

export const canonicalizeAuditDatasetOperators = (dataset: AuditDataset): AuditDataset => ({
  ...dataset,
  records: canonicalizeAuditRecords(dataset.records, dataset.meta),
});
