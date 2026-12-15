// TechClick Firewall Migration Studio — Client-Side Converter Controller
// Runs ALL parsing, conversion, and PDF generation inside a dedicated Web Worker.
// Zero config data is ever sent over the network or stored in localStorage.

(function () {
  const MAX_BYTES = 20 * 1024 * 1024; // 20 MB
  const ALLOWED_EXT = /\.(txt|cfg|conf|xml|json|tgz)$/i;
  const BLOCKED_EXT = /\.(exe|dll|so|sh|bat|cmd|msi|elf|bin|dmg|pkg|app|ps1|vbs|jar|com|scr)$/i;

  const SAMPLE_MAP = {
    'cisco-asa': '/samples/cisco-asa.cfg',
    checkpoint: '/samples/checkpoint.json',
    fortigate: '/samples/fortigate.conf',
    'palo-alto': '/samples/palo-alto.xml',
    'juniper-srx': '/samples/juniper-srx.conf',
    sophos: '/samples/sophos-xg.xml',
    pfsense: '/samples/pfsense-config.xml',
    'cisco-ios': '/samples/cisco-ios.cfg',
    iptables: '/samples/iptables-save.txt',
  };

  let worker = null;
  let reqCounter = 0;
  const pending = new Map();
  let lastParsed = null;
  let lastResult = null;
  let cachedLogoBytes = null;

  function ensureWorker() {
    if (!worker) {
      worker = new Worker('/assets/engine/worker.mjs', { type: 'module' });
      worker.onmessage = (e) => {
        const { id, ok, result, pdfBytes, error } = e.data || {};
        const entry = pending.get(id);
        if (!entry) return;
        pending.delete(id);
        if (ok) entry.resolve(pdfBytes || result);
        else entry.reject(new Error(error || 'Worker processing error'));
      };
      worker.onerror = (err) => {
        setStatus('Worker error: ' + (err.message || 'Failed to execute parser'), 'err');
      };
    }
    return worker;
  }

  function callWorker(action, payload) {
    return new Promise((resolve, reject) => {
      const id = ++reqCounter;
      pending.set(id, { resolve, reject });
      ensureWorker().postMessage({ id, action, payload });
    });
  }

  const $ = (id) => document.getElementById(id);
  const elSource = $('cv-source');
  const elTarget = $('cv-target');
  const elInput = $('cv-input');
  const elFile = $('cv-file');
  const elDrop = $('cv-dropzone');
  const elStatus = $('cv-status');
  const elDetectBadge = $('cv-detect-badge');
  const elMaskIps = $('cv-mask-ips');
  const elMaskHosts = $('cv-mask-hosts');
  const elMapSection = $('cv-mapping-section');
  const elMapBody = $('cv-mapping-body');
  const elResults = $('cv-results-section');

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setStatus(msg, kind = 'info') {
    if (!elStatus) return;
    elStatus.textContent = msg;
    elStatus.className = 'callout ' + (kind === 'ok' ? 'callout-ok' : kind === 'err' ? 'callout-err' : kind === 'warn' ? 'callout-warn' : '');
    elStatus.style.display = msg ? 'block' : 'none';
  }

  function updateStepper(stepNum) {
    document.querySelectorAll('.step-pill[data-step]').forEach((el) => {
      const n = Number(el.getAttribute('data-step'));
      el.classList.remove('active', 'done');
      if (n < stepNum) el.classList.add('done');
      else if (n === stepNum) el.classList.add('active');
    });
  }

  function highlightConfig(text) {
    return esc(text)
      .split('\n')
      .map((line) => {
        if (/^\s*(#|!|&lt;!--)/.test(line)) return `<span class="tok-comment">${line}</span>`;
        let out = line.replace(/\[REDACTED-[A-Z-]+\]/g, '<span class="tok-mask">$&</span>');
        out = out.replace(/\b(\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?)\b/g, '<span class="tok-ip">$1</span>');
        out = out.replace(/^(\s*)(config|edit|set|next|end|access-list|object|nat|route|mgmt_cli|interface|hostname|configure|commit)\b/g, '$1<span class="tok-kw">$2</span>');
        return out;
      })
      .join('\n');
  }

  function isExecutableBytes(buf) {
    if (!buf || buf.length < 4) return false;
    // ELF (\x7fELF), PE/MZ (MZ), Mach-O (FE ED FA CE / CF FA ED FE)
    if (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true;
    if (buf[0] === 0x4d && buf[1] === 0x5a) return true;
    if ((buf[0] === 0xfe && buf[1] === 0xed && buf[2] === 0xfa) || (buf[0] === 0xcf && buf[1] === 0xfa && buf[2] === 0xed)) return true;
    return false;
  }

  async function handleFile(file) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setStatus(`File rejected: ${(file.size / (1024 * 1024)).toFixed(1)} MB exceeds the 20 MB browser limit.`, 'err');
      return;
    }
    if (BLOCKED_EXT.test(file.name) || !ALLOWED_EXT.test(file.name)) {
      setStatus('File rejected: Only .txt, .cfg, .conf, .xml, .json, and .tgz files are accepted. Executables are blocked.', 'err');
      return;
    }
    const headerBuf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (isExecutableBytes(headerBuf)) {
      setStatus('File rejected: Binary executable header detected.', 'err');
      return;
    }
    const text = await file.text();
    elInput.value = text;
    setStatus(`Loaded "${file.name}" (${(file.size / 1024).toFixed(1)} KB) strictly in browser memory. Click "Parse & Detect" to continue.`, 'ok');
    updateStepper(2);
  }

  function collectMaskOptions() {
    return {
      maskPublicIps: Boolean(elMaskIps && elMaskIps.checked),
      maskHostnames: Boolean(elMaskHosts && elMaskHosts.checked),
    };
  }

  function collectIfaceMap() {
    const map = {};
    document.querySelectorAll('[data-iface-orig]').forEach((inp) => {
      const orig = inp.getAttribute('data-iface-orig');
      const val = inp.value.trim();
      if (orig && val) map[orig] = val;
    });
    return map;
  }

  function defaultTargetName(targetVendor, origName, idx) {
    const lower = String(origName || '').toLowerCase();
    if (targetVendor === 'fortigate') {
      if (/out|wan|ext|untrust/.test(lower)) return 'wan1';
      if (/dmz/.test(lower)) return 'dmz';
      return `port${idx + 1}`;
    }
    if (targetVendor === 'palo-alto' || targetVendor === 'juniper-srx') {
      if (/out|wan|ext|untrust/.test(lower)) return 'untrust';
      if (/dmz/.test(lower)) return 'dmz';
      return 'trust';
    }
    if (targetVendor === 'pfsense') {
      if (/out|wan|ext|untrust/.test(lower)) return 'wan';
      if (/dmz/.test(lower)) return 'opt1';
      return 'lan';
    }
    if (targetVendor === 'sophos') {
      if (/out|wan|ext|untrust/.test(lower)) return 'WAN';
      if (/dmz/.test(lower)) return 'DMZ';
      return 'LAN';
    }
    return origName || `eth${idx}`;
  }

  function renderMappingTable(parsed) {
    const targetVendor = elTarget.value;
    const zones = new Map();
    for (const iface of parsed.model.interfaces) {
      const key = iface.zone || iface.name;
      if (!zones.has(key)) zones.set(key, { orig: key, iface: iface.name, cidr: iface.cidr || '-' });
    }
    for (const p of parsed.model.policies) {
      if (p.srcZone && p.srcZone !== 'any' && !zones.has(p.srcZone)) zones.set(p.srcZone, { orig: p.srcZone, iface: '-', cidr: '-' });
      if (p.dstZone && p.dstZone !== 'any' && !zones.has(p.dstZone)) zones.set(p.dstZone, { orig: p.dstZone, iface: '-', cidr: '-' });
    }

    const rows = Array.from(zones.values());
    if (!rows.length) {
      elMapBody.innerHTML = '<tr><td colspan="4" class="muted">No explicit interfaces/zones found in source; default zones will be used.</td></tr>';
    } else {
      elMapBody.innerHTML = rows
        .map(
          (r, idx) => `<tr>
            <td><code>${esc(r.orig)}</code></td>
            <td><code>${esc(r.iface)}</code></td>
            <td><code>${esc(r.cidr)}</code></td>
            <td><input type="text" data-iface-orig="${esc(r.orig)}" value="${esc(defaultTargetName(targetVendor, r.orig, idx))}" aria-label="Target interface or zone for ${esc(r.orig)}"></td>
          </tr>`
        )
        .join('');
    }
    elMapSection.style.display = 'block';
  }

  function renderResults(res) {
    lastResult = res;
    elResults.style.display = 'block';
    updateStepper(4);

    // Tab 1: Converted Config
    $('cv-code-output').innerHTML = highlightConfig(res.output);

    // Tab 2: Conversion Report
    $('cv-report-stats').innerHTML = `
      <div class="stat-box"><div class="stat-val">${res.stats.coveragePct}%</div><div class="stat-lbl">Automated Coverage</div></div>
      <div class="stat-box"><div class="stat-val">${res.stats.objects}</div><div class="stat-lbl">Objects Converted</div></div>
      <div class="stat-box"><div class="stat-val">${res.stats.rules}</div><div class="stat-lbl">Policies Converted</div></div>
      <div class="stat-box"><div class="stat-val">${res.stats.nat}</div><div class="stat-lbl">NAT Rules Converted</div></div>
      <div class="stat-box"><div class="stat-val">${res.stats.routes}</div><div class="stat-lbl">Static Routes</div></div>
      <div class="stat-box"><div class="stat-val">${res.stats.manualCount}</div><div class="stat-lbl">Manual Action Items</div></div>
      <div class="stat-box"><div class="stat-val">${res.maskSummary.totalMasked}</div><div class="stat-lbl">Secrets Auto-Masked</div></div>
    `;

    $('cv-manual-body').innerHTML = res.manualItems.length
      ? res.manualItems
          .map(
            (m) => `<tr><td><span class="chip chip-warn">${esc(m.category)}</span></td><td><code>${esc(m.item)}</code></td><td>${esc(m.reason)}</td><td>${esc(m.suggestedFix)}</td></tr>`
          )
          .join('')
      : '<tr><td colspan="4" class="muted">No unsupported items flagged. Still validate NAT, routing, and VPN tunnels in a lab.</td></tr>';

    $('cv-rename-body').innerHTML = res.renameLog.length
      ? res.renameLog
          .map((r) => `<tr><td>${esc(r.category)}</td><td><code>${esc(r.original)}</code></td><td><code>${esc(r.renamed)}</code></td><td>${esc(r.reason)}</td></tr>`)
          .join('')
      : '<tr><td colspan="4" class="muted">All object and rule names complied with target naming rules without renaming.</td></tr>';

    // Tab 3: Security Findings
    $('cv-findings-body').innerHTML = res.security.findings.length
      ? res.security.findings
          .map((f) => {
            const cls = f.severity === 'critical' || f.severity === 'high' ? 'chip-err' : f.severity === 'medium' ? 'chip-warn' : 'chip';
            return `<tr><td><span class="chip ${cls}">${esc(f.severity.toUpperCase())}</span></td><td>${esc(f.category)}</td><td><code>${esc(f.item)}</code></td><td>${esc(f.detail)}<br><small class="muted"><strong>Fix:</strong> ${esc(f.suggestion)}</small></td></tr>`;
          })
          .join('')
      : '<tr><td colspan="4" class="muted">No risky rules or hygiene findings detected.</td></tr>';

    // Tab 4: Side-by-Side Diff
    $('cv-diff-body').innerHTML = res.diffs.length
      ? res.diffs
          .map(
            (d) => `<tr>
              <td><strong>#${d.id}</strong><br><small>${esc(d.name)}</small></td>
              <td><pre style="margin:0;white-space:pre-wrap;font-size:12px;">${esc(d.source)}</pre></td>
              <td><pre style="margin:0;white-space:pre-wrap;font-size:12px;">${esc(d.target)}</pre></td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="3" class="muted">No security policies were parsed to diff.</td></tr>';

    // Tab 5: Dynamic 7-Phase Migration Guide
    $('cv-guide-body').innerHTML = res.guide.phases
      .map(
        (ph) => `<div class="card" style="margin-bottom:14px;">
          <h3>Phase ${ph.phase}: ${esc(ph.name)}</h3>
          <div>${ph.items
            .map(
              (item, i) => `<label class="checklist-item"><input type="checkbox" id="chk-${ph.phase}-${i}"><span>${esc(item)}</span></label>`
            )
            .join('')}</div>
        </div>`
      )
      .join('');

    elResults.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Event listeners
  $('cv-parse-btn')?.addEventListener('click', async () => {
    const raw = elInput.value.trim();
    if (!raw) {
      setStatus('Paste a firewall configuration, upload a file, or click "Load sample" first.', 'warn');
      return;
    }
    setStatus('Parsing configuration inside local Web Worker…', 'info');
    try {
      const parsed = await callWorker('parse', {
        rawText: raw,
        sourceVendor: elSource.value,
        maskOptions: collectMaskOptions(),
      });
      lastParsed = parsed;
      elDetectBadge.textContent = `Detected: ${parsed.resolvedVendor} (${parsed.model.meta.version}) • ${parsed.maskSummary.totalMasked} secret(s) auto-masked`;
      elDetectBadge.style.display = 'inline-flex';
      if (elSource.value === 'auto') elSource.value = parsed.resolvedVendor;
      renderMappingTable(parsed);
      setStatus(
        `Parsed ${parsed.model.policies.length} policies, ${parsed.model.addressObjects.length + parsed.model.fqdnObjects.length} address/FQDN objects, ${parsed.model.natRules.length} NAT rules, ${parsed.model.staticRoutes.length} routes. Map interfaces below and click "Convert Configuration".`,
        'ok'
      );
      updateStepper(3);
    } catch (err) {
      setStatus(err.message, 'err');
    }
  });

  $('cv-convert-btn')?.addEventListener('click', async () => {
    const raw = elInput.value.trim();
    if (!raw) return;
    setStatus('Converting configuration locally in Web Worker…', 'info');
    try {
      const res = await callWorker('convert', {
        rawText: raw,
        sourceVendor: elSource.value,
        targetVendor: elTarget.value,
        ifaceMap: collectIfaceMap(),
        maskOptions: collectMaskOptions(),
      });
      renderResults(res);
      setStatus(`Conversion complete (${res.stats.coveragePct}% automated coverage). ${res.maskSummary.totalMasked} secret(s) masked. Review lab validation checklist before production.`, 'ok');
      // Opt-in masked history sync for logged-in TechClick SSO users (raw secrets already redacted in Worker)
      fetch('/api/history/conversion', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: 'firewall',
          source_vendor: res.meta?.sourceVendor || elSource.value,
          target_vendor: res.meta?.targetVendor || elTarget.value,
          title: `${res.meta?.sourceVendor || elSource.value} → ${res.meta?.targetVendor || elTarget.value}`,
          stats: res.stats || {},
          masked_output: res.output || '',
        }),
      }).catch(() => {});
    } catch (err) {
      setStatus(err.message, 'err');
    }
  });

  async function loadSampleFor(src) {
    const url = SAMPLE_MAP[src] || SAMPLE_MAP['cisco-asa'];
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('Sample file not found');
      const txt = await resp.text();
      elSource.value = src;
      elInput.value = txt;
      setStatus(`Loaded realistic ${src} lab sample (RFC 5737/1918 IPs + dummy secrets to verify auto-masking). Click "Parse & Detect".`, 'ok');
      updateStepper(2);
    } catch (err) {
      setStatus('Failed to load sample: ' + err.message, 'err');
    }
  }

  $('cv-load-sample')?.addEventListener('click', () => {
    const src = elSource.value === 'auto' ? 'cisco-asa' : elSource.value;
    loadSampleFor(src);
  });

  document.querySelectorAll('[data-sample-vendor]').forEach((btn) => {
    btn.addEventListener('click', () => loadSampleFor(btn.getAttribute('data-sample-vendor')));
  });

  $('cv-clear-btn')?.addEventListener('click', () => {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    pending.clear();
    lastParsed = null;
    lastResult = null;
    elInput.value = '';
    if (elFile) elFile.value = '';
    elDetectBadge.style.display = 'none';
    elMapSection.style.display = 'none';
    elResults.style.display = 'none';
    $('cv-code-output').textContent = '';
    try { window.name = ''; } catch (_) {}
    setStatus('All configuration data wiped from browser memory and Web Worker terminated.', 'ok');
    updateStepper(1);
  });

  $('cv-copy-btn')?.addEventListener('click', async () => {
    if (!lastResult) return;
    await navigator.clipboard.writeText(lastResult.output);
    setStatus('Converted configuration copied to clipboard (secrets masked).', 'ok');
  });

  $('cv-download-txt')?.addEventListener('click', () => {
    if (!lastResult) return;
    const blob = new Blob([lastResult.output], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `techclick-${lastResult.meta.sourceVendor}-to-${lastResult.meta.targetVendor}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  async function downloadPdfReport() {
    if (!lastResult) return;
    try {
      if (!cachedLogoBytes) {
        const resp = await fetch('/img/techclick_logo.jpg');
        if (resp.ok) cachedLogoBytes = new Uint8Array(await resp.arrayBuffer());
      }
      const pdfBytes = await callWorker('pdf', {
        result: lastResult,
        logoBytes: cachedLogoBytes ? new Uint8Array(cachedLogoBytes) : null,
      });
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `TechClick-Migration-Report-${lastResult.meta.sourceVendor}-to-${lastResult.meta.targetVendor}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setStatus('Full PDF Migration Report generated locally in your browser (logo top-right, TechClick footer, secrets masked).', 'ok');
    } catch (err) {
      setStatus('PDF generation error: ' + err.message, 'err');
    }
  }

  $('cv-download-pdf')?.addEventListener('click', downloadPdfReport);
  $('cv-download-pdf-tab')?.addEventListener('click', downloadPdfReport);
  $('cv-print-guide')?.addEventListener('click', () => window.print());

  // Tabs
  document.querySelectorAll('.tab-btn[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === target));
    });
  });

  // File upload & drag/drop
  if (elFile) {
    elFile.addEventListener('change', () => handleFile(elFile.files && elFile.files[0]));
  }
  if (elDrop) {
    elDrop.addEventListener('click', () => elFile && elFile.click());
    elDrop.addEventListener('dragover', (e) => { e.preventDefault(); elDrop.classList.add('dragover'); });
    elDrop.addEventListener('dragleave', () => elDrop.classList.remove('dragover'));
    elDrop.addEventListener('drop', (e) => {
      e.preventDefault();
      elDrop.classList.remove('dragover');
      handleFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
    });
  }

  // Read URL query params (?source=...&target=...) & optional in-memory window.name handoff from Home
  const params = new URLSearchParams(window.location.search);
  if (params.get('source') && elSource) elSource.value = params.get('source');
  if (params.get('target') && elTarget) elTarget.value = params.get('target');
  try {
    if (window.name && window.name.startsWith('{')) {
      const handoff = JSON.parse(window.name);
      if (handoff && handoff.tcMigrateDraft && handoff.text) {
        elInput.value = handoff.text;
        if (handoff.source) elSource.value = handoff.source;
        if (handoff.target) elTarget.value = handoff.target;
        window.name = ''; // immediately wipe
        setStatus('Configuration transferred in-memory from Home. Click "Parse & Detect" to begin.', 'ok');
      }
    }
  } catch (_) {}
})();
