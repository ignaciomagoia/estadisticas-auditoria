import AuditParserWorker from '../workers/auditParser.worker?worker';
import type { AuditDataset, DatasetMeta } from '../types/audit';
import { canonicalizeAuditDatasetOperators } from './operatorNameService';

const datasetCache = new Map<string, AuditDataset>();
const pendingDatasetLoads = new Map<string, Promise<AuditDataset>>();

const parseAuditWorkbookInWorker = (buffer: ArrayBuffer, meta: DatasetMeta) =>
  new Promise<AuditDataset>((resolve, reject) => {
    const worker = new AuditParserWorker();
    const cleanUp = () => worker.terminate();

    worker.onmessage = (event: MessageEvent<{ dataset?: AuditDataset; error?: string }>) => {
      cleanUp();
      if (event.data.error) {
        reject(new Error(event.data.error));
        return;
      }
      if (!event.data.dataset) {
        reject(new Error('El archivo de auditorias no devolvio datos procesados.'));
        return;
      }
      resolve(event.data.dataset);
    };

    worker.onerror = () => {
      cleanUp();
      reject(new Error('No se pudo procesar el archivo de auditorias en segundo plano.'));
    };

    worker.postMessage({ buffer, meta }, [buffer]);
  });

export const loadAuditDataset = async (meta: DatasetMeta): Promise<AuditDataset> => {
  const cacheKey = meta.id || meta.sourcePath;
  const cachedDataset = datasetCache.get(cacheKey);
  if (cachedDataset) return cachedDataset;

  const pendingLoad = pendingDatasetLoads.get(cacheKey);
  if (pendingLoad) return pendingLoad;

  const loadPromise = (async () => {
    const response = await fetch(meta.sourcePath);
    if (!response.ok) {
      throw new Error(`No se pudo cargar el archivo ${meta.sourcePath}.`);
    }

    const buffer = await response.arrayBuffer();
    const dataset = canonicalizeAuditDatasetOperators(await parseAuditWorkbookInWorker(buffer, meta));
    datasetCache.set(cacheKey, dataset);
    return dataset;
  })();

  pendingDatasetLoads.set(cacheKey, loadPromise);
  try {
    return await loadPromise;
  } finally {
    pendingDatasetLoads.delete(cacheKey);
  }
};
