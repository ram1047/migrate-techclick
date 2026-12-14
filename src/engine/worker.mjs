// Web Worker — runs 100% in browser thread; zero network calls, zero persistent storage.
import { parseOnly, runConversion, runCloudConversion } from './pipeline.mjs';
import { buildConversionReportPdf } from './pdf-builder.mjs';

self.onmessage = (event) => {
  const { id, action, payload } = event.data || {};
  try {
    if (action === 'parse') {
      const res = parseOnly(payload.rawText, payload.sourceVendor, payload.maskOptions);
      self.postMessage({ id, ok: true, result: res });
    } else if (action === 'convert') {
      const res = runConversion(
        payload.rawText,
        payload.sourceVendor,
        payload.targetVendor,
        payload.ifaceMap,
        payload.maskOptions
      );
      self.postMessage({ id, ok: true, result: res });
    } else if (action === 'cloud-convert') {
      const res = runCloudConversion(
        payload.rawText,
        payload.sourceVendor,
        payload.cloudTarget,
        payload.maskOptions
      );
      self.postMessage({ id, ok: true, result: res });
    } else if (action === 'pdf') {
      const pdfBytes = buildConversionReportPdf(payload.result, payload.logoBytes || null);
      self.postMessage({ id, ok: true, pdfBytes }, [pdfBytes.buffer]);
    } else if (action === 'clear') {
      self.postMessage({ id, ok: true });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: err?.message || String(err) });
  }
};
