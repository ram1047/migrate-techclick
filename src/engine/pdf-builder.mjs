// Zero-dependency PDF 1.4 generator for BOTH browser (Uint8Array) and Node.js
// Embeds the official TechClick logo top-right (/img/techclick_logo.jpg, 400x148) + TechClick footer on every page.

function pdfEscape(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, (ch) => {
      const map = { '—': '-', '–': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '→': '->', '↔': '<->', '·': '|', '©': '(c)', '₹': 'INR ' };
      return map[ch] || ' ';
    })
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function wrapLines(text, maxChars = 84) {
  const words = String(text ?? '').split(/\s+/);
  const out = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  return out.length ? out : [''];
}

function concatBytes(chunks) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

const enc = new TextEncoder();

export function buildPdfUint8Array({ title, subtitle, lines, logoJpegBytes = null, logoWidth = 400, logoHeight = 148 }) {
  const FOOTER_TEXT =
    'TechClick Infosec Private Limited | WhatsApp: +91 92772 29456 | support@techclick.in | migrate.techclick.in';
  const DISCLAIMER =
    'Automated draft. Review and test in a lab before production. Unsupported items are listed in the report.';

  // Paginate lines
  const pages = [];
  let curPage = [];
  let y = 696;
  for (const item of lines) {
    const gap = item.gap || 13;
    if (y - gap < 62) {
      pages.push(curPage);
      curPage = [];
      y = 730;
    }
    curPage.push({ ...item, y });
    y -= gap;
  }
  if (curPage.length || pages.length === 0) pages.push(curPage);

  const objects = []; // each entry is Uint8Array
  const addObj = (body) => {
    objects.push(typeof body === 'string' ? enc.encode(body) : body);
    return objects.length;
  };

  const catalogId = addObj('');
  const pagesId = addObj('');
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const fontMonoId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

  let imgId = null;
  if (logoJpegBytes && logoJpegBytes.length > 0) {
    const header = enc.encode(
      `<< /Type /XObject /Subtype /Image /Width ${logoWidth} /Height ${logoHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoJpegBytes.length} >>\nstream\n`
    );
    const footer = enc.encode('\nendstream');
    imgId = addObj(concatBytes([header, logoJpegBytes, footer]));
  }

  const pageIds = [];
  for (let p = 0; p < pages.length; p++) {
    const ops = [];
    // Top header band (light subtle bar with official TechClick logo top-right)
    ops.push('0.96 0.97 0.99 rg 0 732 612 60 re f');
    ops.push('0.85 0.88 0.93 RG 0.8 w 0 732 m 612 732 l S');
    ops.push(`0.06 0.12 0.24 rg BT /F2 12 Tf 40 764 Td (${pdfEscape(title)}) Tj ET`);
    ops.push(`0.10 0.34 0.86 rg BT /F1 8.5 Tf 40 748 Td (${pdfEscape(subtitle)}) Tj ET`);

    if (imgId) {
      // Draw logo top-right (width 94pt, height ~35pt at x=478, y=745)
      ops.push('q 94 0 0 34.8 478 745 cm /Im1 Do Q');
    } else {
      ops.push('0.10 0.34 0.86 rg BT /F2 11 Tf 495 758 Td (TechClick) Tj ET');
    }

    // Disclaimer strip on page 1
    if (p === 0) {
      ops.push('1.0 0.98 0.92 rg 40 710 532 16 re f');
      ops.push(`0.65 0.32 0.04 rg BT /F1 7.5 Tf 46 715 Td (${pdfEscape(DISCLAIMER)}) Tj ET`);
    }

    for (const item of pages[p]) {
      const font = item.mono ? '/F3' : item.bold ? '/F2' : '/F1';
      const size = item.size || 9.5;
      const color = item.color || '0.10 0.13 0.20';
      ops.push(`${color} rg BT ${font} ${size} Tf 40 ${item.y} Td (${pdfEscape(item.text)}) Tj ET`);
    }

    // Footer bar on every page
    ops.push('0.85 0.88 0.93 RG 0.6 w 40 42 m 572 42 l S');
    ops.push(`0.35 0.40 0.48 rg BT /F1 7.5 Tf 40 28 Td (${pdfEscape(`${FOOTER_TEXT} | Page ${p + 1}/${pages.length}`)}) Tj ET`);

    const streamBytes = enc.encode(ops.join('\n'));
    const contentId = addObj(
      concatBytes([enc.encode(`<< /Length ${streamBytes.length} >>\nstream\n`), streamBytes, enc.encode('\nendstream')])
    );
    const xObjRes = imgId ? ` /XObject << /Im1 ${imgId} 0 R >>` : '';
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R /F3 ${fontMonoId} 0 R >>${xObjRes} >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = enc.encode(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objects[pagesId - 1] = enc.encode(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);

  const chunks = [enc.encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
  let bytePos = chunks[0].length;
  const offsets = [0];

  for (let i = 0; i < objects.length; i++) {
    offsets.push(bytePos);
    const head = enc.encode(`${i + 1} 0 obj\n`);
    const tail = enc.encode('\nendobj\n');
    chunks.push(head, objects[i], tail);
    bytePos += head.length + objects[i].length + tail.length;
  }

  const xrefPos = bytePos;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  chunks.push(enc.encode(xref));

  return concatBytes(chunks);
}

export function buildConversionReportPdf(result, logoJpegBytes = null) {
  const lines = [];
  const heading = (t) => {
    lines.push({ text: '', gap: 8 });
    lines.push({ text: t, bold: true, size: 11.5, color: '0.10 0.34 0.86', gap: 16 });
  };
  const para = (t, prefix = '', bold = false, mono = false) => {
    wrapLines(prefix + t, mono ? 78 : 88).forEach((l) => lines.push({ text: l, bold, mono, size: mono ? 8.2 : 9.2, gap: 12 }));
  };

  heading('1. Migration Summary');
  para(`Source: ${result.meta.sourceVendor} (${result.meta.version}) | Hostname: ${result.meta.hostname}`);
  para(`Target: ${result.meta.targetVendor} | Estimated Automated Coverage: ${result.stats.coveragePct}%`);
  para(`Converted Counts: ${result.stats.objects} objects, ${result.stats.rules} policies, ${result.stats.nat} NAT rules, ${result.stats.routes} static routes, ${result.stats.vpn} VPNs`);
  para(`Secrets Auto-Masked: ${result.maskSummary.totalMasked} secret(s) | Public IPs Masked: ${result.maskSummary.publicIpsMasked} | Manual Action Items: ${result.manualItems.length}`);

  heading('2. Security Findings & Cleanup Suggestions');
  if (result.security.findings.length === 0) {
    para('No high-risk security findings detected in the parsed ruleset.');
  } else {
    for (const f of result.security.findings.slice(0, 35)) {
      para(`[${f.severity.toUpperCase()}] ${f.category} - ${f.item}: ${f.detail}`, '• ');
      para(`Suggestion: ${f.suggestion}`, '    ');
    }
  }

  heading('3. Manual Action Required & Unsupported Items');
  if (result.manualItems.length === 0) {
    para('No unsupported items flagged. Still validate all NAT, routing, and VPN tunnels in a lab.');
  } else {
    for (const m of result.manualItems.slice(0, 30)) {
      para(`[${m.category}] ${m.item} — ${m.reason}`, '• ', true);
      para(`Suggested fix: ${m.suggestedFix}`, '    ');
    }
  }

  heading('4. Object & Rule Rename Log');
  if (result.renameLog.length === 0) {
    para('All names complied with target vendor naming limits without renaming.');
  } else {
    for (const r of result.renameLog.slice(0, 40)) {
      para(`${r.original} -> ${r.renamed} (${r.category})`, '• ');
    }
  }

  heading('5. 7-Phase Migration Runbook');
  for (const ph of result.guide.phases) {
    para(`Phase ${ph.phase}: ${ph.name}`, '', true);
    for (const item of ph.items) {
      para(item, '  [ ] ');
    }
  }

  heading('6. Converted Configuration Preview (Secrets Masked)');
  const previewLines = result.output.split('\n').slice(0, 120);
  for (const cl of previewLines) {
    para(cl, '', false, true);
  }
  if (result.output.split('\n').length > 120) {
    para('... (Download the full .txt configuration from the Converted Config tab for complete output.)');
  }

  return buildPdfUint8Array({
    title: 'TechClick Firewall Migration Report',
    subtitle: `${result.meta.sourceVendor.toUpperCase()} -> ${result.meta.targetVendor.toUpperCase()} | Generated 100% locally in browser`,
    lines,
    logoJpegBytes,
  });
}
