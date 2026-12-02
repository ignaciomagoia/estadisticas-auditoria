import { Download } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AuditReportData, AuditReportPayload } from '../../pdf/audit-report-types';

type PdfRenderer = {
  BlobProvider: typeof import('@react-pdf/renderer').BlobProvider;
  AuditReportDocument: typeof import('../../pdf/AuditReportDocument').AuditReportDocument;
};

interface DownloadAuditReportButtonProps {
  report: AuditReportPayload | null;
  fileName: string;
  disabled?: boolean;
}

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
};

const getReportRenderKey = (report: AuditReportData) =>
  [
    report.periodLabel,
    report.viewMode,
    report.reportScope,
    report.filtersSummary.join('|'),
    report.kpis.totalAudits,
    report.kpis.validCount,
    report.kpis.correctedCount,
    report.kpis.observedCount,
    report.shiftPages?.selectedShift ?? '',
    report.shiftPages?.reasonsBySelectedShift.map((reason) => `${reason.label}:${reason.count}`).join('|') ?? '',
  ].join('::');

const PdfPreparation = ({
  blob,
  loading,
  error,
  fileName,
  onComplete,
  onError,
}: {
  blob: Blob | null;
  loading: boolean;
  error: Error | null;
  fileName: string;
  onComplete: () => void;
  onError: () => void;
}) => {
  const hasDownloaded = useRef(false);

  useEffect(() => {
    if (error) {
      onError();
      return;
    }
    if (!blob || hasDownloaded.current) return;
    hasDownloaded.current = true;
    downloadBlob(blob, fileName);
    onComplete();
  }, [blob, error, fileName, onComplete, onError]);

  return (
    <button
      type="button"
      disabled
      aria-label="Descargar informe PDF"
      className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm opacity-50"
    >
      <Download size={16} />
      {loading ? 'Generando informe...' : 'Preparando descarga...'}
    </button>
  );
};

export const DownloadAuditReportButton = ({ report, fileName, disabled = false }: DownloadAuditReportButtonProps) => {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [preparationId, setPreparationId] = useState(0);
  const [pdfRenderer, setPdfRenderer] = useState<PdfRenderer | null>(null);

  const reportDocumentData: AuditReportData | null = useMemo(
    () => (report ? { ...report, generatedAt: new Date() } : null),
    [report],
  );

  const BlobProvider = pdfRenderer?.BlobProvider;
  const AuditReportDocument = pdfRenderer?.AuditReportDocument;

  const prepareDownload = async () => {
    setDownloadError(null);
    try {
      const [{ BlobProvider: loadedBlobProvider }, { AuditReportDocument: loadedDocument }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('../../pdf/AuditReportDocument'),
      ]);
      setPdfRenderer({ BlobProvider: loadedBlobProvider, AuditReportDocument: loadedDocument });
      setPreparationId((current) => current + 1);
    } catch {
      setDownloadError('No se pudo cargar el generador de PDF. Intentalo nuevamente.');
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      {reportDocumentData && preparationId > 0 && BlobProvider && AuditReportDocument ? (
        <BlobProvider key={`${getReportRenderKey(reportDocumentData)}-${preparationId}`} document={<AuditReportDocument report={reportDocumentData} />}>
          {({ blob, loading, error }) => (
            <PdfPreparation
              blob={blob}
              loading={loading}
              error={error}
              fileName={fileName}
              onComplete={() => setPreparationId(0)}
              onError={() => {
                setDownloadError('No se pudo generar el informe PDF.');
                setPreparationId(0);
              }}
            />
          )}
        </BlobProvider>
      ) : (
        <>
          <button
            type="button"
            onClick={prepareDownload}
            disabled={disabled || !reportDocumentData}
            aria-label="Descargar informe PDF"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} />
            Descargar PDF
          </button>
        </>
      )}
      {downloadError ? <p className="text-xs text-rose-700">{downloadError}</p> : null}
    </div>
  );
};
