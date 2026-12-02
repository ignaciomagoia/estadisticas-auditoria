/// <reference lib="webworker" />

import { parseAuditWorkbook } from '../data/auditParser';
import type { DatasetMeta } from '../types/audit';

const workerScope = self as DedicatedWorkerGlobalScope;

workerScope.onmessage = (event: MessageEvent<{ buffer: ArrayBuffer; meta: DatasetMeta }>) => {
  try {
    const dataset = parseAuditWorkbook(event.data.buffer, event.data.meta);
    workerScope.postMessage({ dataset });
  } catch (error) {
    workerScope.postMessage({ error: error instanceof Error ? error.message : 'No se pudo procesar el archivo de auditorias.' });
  }
};
