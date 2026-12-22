import * as XLSX from 'xlsx';
import type { AuditDataset, AuditRecord, DatasetMeta, ParsedAuditAction } from '../types/audit';

const HEADER_SEARCH_LIMIT = 8;

const REQUIRED_HEADERS = {
  date: 'Fecha',
  auditor: 'Auditor',
  eventId: 'ID del evento',
  sourceMedium: 'Medio de origen',
  operator: 'Operador auditado',
  delaySae: 'Demora en crear hecho en SAE',
  action: 'Acción tomada',
  affectedSystem: 'Sistema afectado',
  correctionReason: 'Motivo de corrección',
  additionalNotes: 'Observaciones adicionales',
} as const;

type HeaderKey = keyof typeof REQUIRED_HEADERS;

const OPTIONAL_HEADERS_FROM_SEPTEMBER_2026: HeaderKey[] = ['sourceMedium', 'affectedSystem'];

// Algunos acumulados de diciembre se exportan sin la fila de títulos, pero con
// el mismo orden de ocho columnas que el esquema reducido de septiembre.
const HEADERLESS_REDUCED_SCHEMA: Record<HeaderKey, number> = {
  date: 0,
  auditor: 1,
  eventId: 2,
  sourceMedium: -1,
  operator: 3,
  delaySae: 4,
  action: 5,
  affectedSystem: -1,
  correctionReason: 6,
  additionalNotes: 7,
};

const supportsReducedSchema = (meta: DatasetMeta) =>
  meta.year !== undefined && meta.month !== undefined && (meta.year > 2026 || (meta.year === 2026 && meta.month >= 9));

const isOptionalHeaderForPeriod = (key: HeaderKey, meta: DatasetMeta) => supportsReducedSchema(meta) && OPTIONAL_HEADERS_FROM_SEPTEMBER_2026.includes(key);

const supportsHeaderlessReducedSchema = (meta: DatasetMeta) => meta.year !== undefined && meta.month !== undefined && (meta.year > 2026 || (meta.year === 2026 && meta.month >= 12));

const HEADER_MATCHES: Record<HeaderKey, string[]> = {
  date: ['fecha'],
  auditor: ['auditor'],
  eventId: ['id del evento'],
  sourceMedium: ['medio de origen'],
  operator: ['operador auditado'],
  delaySae: ['demora en crear hecho en sae'],
  action: ['accion tomada'],
  affectedSystem: ['sistema afectado'],
  correctionReason: ['motivo de correccion'],
  additionalNotes: ['observaciones adicionales'],
};

const normalizeKey = (value: unknown) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const getVisibleSheetNames = (workbook: XLSX.WorkBook) =>
  workbook.SheetNames.filter((_, index) => {
    const hiddenState = workbook.Workbook?.Sheets?.[index]?.Hidden ?? 0;
    return hiddenState === 0;
  });

const selectAuditSheetName = (workbook: XLSX.WorkBook, meta: DatasetMeta) => {
  const visibleSheetNames = getVisibleSheetNames(workbook);
  const candidateSheetNames = visibleSheetNames.length ? visibleSheetNames : workbook.SheetNames;
  const expectedSheetName = normalizeKey(meta.monthLabel);
  const expectedMonth = expectedSheetName.split(' ')[0];
  const expectedYear = String(meta.year ?? '');
  const expectedShortYear = expectedYear.slice(-2);
  const matchingSheetName =
    candidateSheetNames.find((sheetName) => normalizeKey(sheetName) === expectedSheetName) ??
    candidateSheetNames.find((sheetName) => normalizeKey(sheetName).includes(expectedSheetName)) ??
    candidateSheetNames.find((sheetName) => {
      const sheetNameTokens = normalizeKey(sheetName).split(' ');
      return sheetNameTokens.includes(expectedMonth) && (sheetNameTokens.includes(expectedYear) || sheetNameTokens.includes(expectedShortYear));
    });

  return matchingSheetName ?? candidateSheetNames[0];
};

const normalizeText = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().replace(/\s+/g, ' ');
  if (!text || text === '-') return null;
  return text;
};

const normalizeName = (value: unknown) => {
  const text = normalizeText(value);
  if (!text) return 'Accion desconocida';
  return text
    .toLocaleLowerCase('es-AR')
    .replace(/(^|\s|[-.])\p{L}/gu, (letter) => letter.toLocaleUpperCase('es-AR'));
};

const normalizeAction = (value: unknown): ParsedAuditAction | null => {
  const text = normalizeKey(value);
  if (!text) return null;
  if (text === 'validado') return 'Validado';
  if (text === 'corregido') return 'Corregido';
  if (text === 'observado') return 'Observado';
  return 'Accion desconocida';
};

const parseDelay = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = normalizeText(value);
  if (!text) return null;
  const numeric = Number(text.replace(',', '.').replace(/[^\d.-]/g, ''));
  return Number.isFinite(numeric) ? numeric : null;
};

const normalizeDateForPeriod = (date: Date, meta: DatasetMeta) => {
  // Corrige años incompletos, por ejemplo "07/12/0206", que aparecen en
  // algunos acumulados manuales del período actual.
  if (meta.year && meta.month && date.getFullYear() < 1000 && date.getMonth() + 1 === meta.month) {
    return new Date(meta.year, date.getMonth(), date.getDate());
  }
  return date;
};

const parseDate = (value: unknown, meta: DatasetMeta): Date | null => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return normalizeDateForPeriod(value, meta);
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) return null;
    return normalizeDateForPeriod(new Date(parsed.y, parsed.m - 1, parsed.d), meta);
  }
  const text = normalizeText(value);
  if (!text) return null;
  const [day, month, year] = text.split(/[/-]/).map(Number);
  if (day && month && year) return normalizeDateForPeriod(new Date(year, month - 1, day), meta);
  const fallback = new Date(text);
  return Number.isNaN(fallback.getTime()) ? null : normalizeDateForPeriod(fallback, meta);
};

const isEmptyRow = (row: unknown[]) => row.every((cell) => normalizeText(cell) === null);

const mapHeadersFromRow = (headerRow: unknown[]) => {
  const headerMap = new Map<string, number>();
  headerRow.forEach((header, index) => headerMap.set(normalizeKey(header), index));

  return Object.entries(REQUIRED_HEADERS).reduce<Record<HeaderKey, number>>((acc, [key, label]) => {
    const expectedHeaders = HEADER_MATCHES[key as HeaderKey] ?? [normalizeKey(label)];
    const exactColumnIndex = expectedHeaders.map((expectedHeader) => headerMap.get(expectedHeader)).find((index) => index !== undefined);
    const compatibleColumn = Array.from(headerMap.entries()).find(([actualHeader]) => expectedHeaders.some((expectedHeader) => actualHeader.startsWith(expectedHeader)));
    const columnIndex = exactColumnIndex ?? compatibleColumn?.[1];
    acc[key as HeaderKey] = columnIndex ?? -1;
    return acc;
  }, {} as Record<HeaderKey, number>);
};

const countMappedHeaders = (headers: Record<HeaderKey, number>) => Object.values(headers).filter((index) => index >= 0).length;

const mapHeaders = (rows: unknown[][]) => {
  const candidates = rows.slice(0, HEADER_SEARCH_LIMIT).map((row, index) => ({
    index,
    headers: mapHeadersFromRow(row),
  }));
  const bestCandidate = candidates.sort((a, b) => countMappedHeaders(b.headers) - countMappedHeaders(a.headers))[0];

  return {
    headerRowIndex: bestCandidate?.index ?? 0,
    headers: bestCandidate?.headers ?? mapHeadersFromRow([]),
  };
};

const isLikelyHeaderlessReducedSchema = (rows: unknown[][], meta: DatasetMeta) => {
  const sample = rows.find((row) => !isEmptyRow(row));
  if (!sample) return false;
  return Boolean(parseDate(sample[0], meta) && normalizeText(sample[1]) && normalizeText(sample[2]) && normalizeText(sample[3]) && normalizeAction(sample[5]));
};

const toRecord = (row: unknown[], headers: Record<HeaderKey, number>, meta: DatasetMeta): AuditRecord | null => {
  const value = (key: HeaderKey) => row[headers[key]];
  const date = parseDate(value('date'), meta);
  const auditor = normalizeName(value('auditor'));
  const eventId = normalizeText(value('eventId'));
  const operator = normalizeName(value('operator'));
  const action = normalizeAction(value('action'));

  if (!date || !auditor || !eventId || !operator || !action) return null;

  return {
    date,
    auditor,
    eventId: String(eventId),
    sourceMedium: normalizeText(value('sourceMedium')),
    operator,
    delaySae: parseDelay(value('delaySae')),
    action,
    affectedSystem: normalizeText(value('affectedSystem')),
    correctionReason: normalizeText(value('correctionReason')),
    additionalNotes: normalizeText(value('additionalNotes')),
  };
};

export const parseAuditWorkbook = (buffer: ArrayBuffer, meta: DatasetMeta): AuditDataset => {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName = selectAuditSheetName(workbook, meta);
  const sheet = workbook.Sheets[sheetName];
  const sheetRange = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
  const headerRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    blankrows: false,
    range: {
      s: sheetRange.s,
      e: { r: Math.min(sheetRange.e.r, sheetRange.s.r + HEADER_SEARCH_LIMIT - 1), c: sheetRange.e.c },
    },
  });
  const mappedHeaders = mapHeaders(headerRows);
  const usesHeaderlessReducedSchema = countMappedHeaders(mappedHeaders.headers) === 0 && supportsHeaderlessReducedSchema(meta) && isLikelyHeaderlessReducedSchema(headerRows, meta);
  const headers = usesHeaderlessReducedSchema ? HEADERLESS_REDUCED_SCHEMA : mappedHeaders.headers;
  const headerRowIndex = usesHeaderlessReducedSchema ? -1 : mappedHeaders.headerRowIndex;
  const missingHeaders = Object.entries(headers)
    .filter(([key, index]) => index < 0 && !isOptionalHeaderForPeriod(key as HeaderKey, meta))
    .map(([key]) => REQUIRED_HEADERS[key as HeaderKey]);

  if (missingHeaders.length > 0) {
    throw new Error(`El archivo no contiene todos los encabezados requeridos en la fila 2: ${missingHeaders.join(', ')}.`);
  }

  // Algunos Excel tienen decenas de columnas vacías al final. Limitar la lectura a
  // las columnas efectivamente usadas reduce de forma importante el trabajo inicial.
  const lastDataColumn = Math.max(...Object.values(headers).filter((index) => index >= 0));
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    blankrows: false,
    range: {
      s: { r: sheetRange.s.r + headerRowIndex + 1, c: sheetRange.s.c },
      e: { r: sheetRange.e.r, c: lastDataColumn },
    },
  });

  const records = rows
    .filter((row) => !isEmptyRow(row))
    .map((row) => toRecord(row, headers, meta))
    .filter((record): record is AuditRecord => Boolean(record));

  const lastUpdated = records.reduce<Date | null>((latest, record) => {
    if (!latest || record.date > latest) return record.date;
    return latest;
  }, null);

  return {
    meta: { ...meta, lastUpdated },
    records,
  };
};
