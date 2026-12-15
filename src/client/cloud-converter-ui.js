// Client-Side Cloud Security Converter Controller (100% browser Web Worker)
(function () {
  const SAMPLES = {
    'cisco-asa': '/samples/cisco-asa.cfg',
    fortigate: '/samples/fortigate.conf',
    'palo-alto': '/samples/palo-alto.xml',
    checkpoint: '/samples/checkpoint.json',
    'aws-sg': '/samples/aws-sg.json',
    'azure-nsg': '/samples/azure-nsg.json',
    'gcp-firewall': '/samples/gcp-firewall.json',
    'oci-seclist': '/samples/oci-seclist.json',
  };

  let worker = null;
  let reqId = 0;
  const pending = new Map();
  let lastRes = null;

  function ensureWorker() {
    if (!worker) {
      worker = new Worker('/assets/engine/worker.mjs', { type: 'module' });
      worker.onmessage = (e) => {
        const { id, ok, result, error } = e.data || {};
        const p = pending.get(id);
        if (!p) return;
        pending.delete(id);
        if (ok) p.resolve(result);
        else p.reject(new Error(error || 'Cloud conversion failed'));
      };
    }
    return worker;
  }

  function callWorker(action, payload) {
    return new Promise((resolve, reject) => {
      const id = ++reqId;
      pending.set(id, { resolve, reject });
      ensureWorker().postMessage({ id, action, payload });
    });
  }

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const elSrc = $('cc-source');
  const elTgt = $('cc-target');
  const elInput = $('cc-input');
  const elStatus = $('cc-status');
  const elResults = $('cc-results');

  function setStatus(msg, cls = '') {
    if (!elStatus) return;
    elStatus.textContent = msg;
    elStatus.className = 'callout ' + cls;
    elStatus.style.display = msg ? 'block' : 'none';
  }

  document.querySelectorAll('[data-cc-sample]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const key = btn.getAttribute('data-cc-sample');
      const url = SAMPLES[key];
      if (!url) return;
      const resp = await fetch(url);
      if (!resp.ok) return;
      elInput.value = await resp.text();
      if (elSrc) elSrc.value = key;
      setStatus(`Loaded ${key} sample strictly in browser memory. Click "Convert to Cloud IaC".`, 'callout-ok');
    });
  });

  $('cc-convert-btn')?.addEventListener('click', async () => {
    const raw = (elInput?.value || '').trim();
    if (!raw) {
      setStatus('Paste a firewall config or cloud JSON rule file, or load a sample above.', 'callout-warn');
      return;
    }
    setStatus('Converting inside local Web Worker…');
    try {
      const res = await callWorker('cloud-convert', {
        rawText: raw,
        sourceVendor: elSrc ? elSrc.value : 'auto',
        cloudTarget: elTgt ? elTgt.value : 'aws-sg-nacl',
        maskOptions: {
          maskPublicIps: Boolean($('cc-mask-ips')?.checked),
          maskHostnames: Boolean($('cc-mask-hosts')?.checked),
        },
      });
      lastRes = res;
      elResults.style.display = 'block';
      $('cc-output').textContent = res.output;
      $('cc-stats').innerHTML = `
        <div class="stat-box"><div class="stat-val">${res.stats.sourceRules}</div><div class="stat-lbl">Source Rules Parsed</div></div>
        <div class="stat-box"><div class="stat-val">${res.stats.convertedRules}</div><div class="stat-lbl">Cloud Rules Generated</div></div>
        <div class="stat-box"><div class="stat-val">${res.stats.redesignCount}</div><div class="stat-lbl">Items Needing Redesign</div></div>
        <div class="stat-box"><div class="stat-val">${res.stats.warningCount}</div><div class="stat-lbl">Cloud Limit Warnings</div></div>
        <div class="stat-box"><div class="stat-val">${res.maskSummary.totalMasked}</div><div class="stat-lbl">Secrets Auto-Masked</div></div>
      `;
      $('cc-mapped').innerHTML = res.mapped1to1.map((x) => `<li>${esc(x)}</li>`).join('') || '<li>No rules mapped.</li>';
      $('cc-redesign').innerHTML = res.redesignItems.length
        ? res.redesignItems.map((r) => `<tr><td><span class="chip chip-warn">${esc(r.area)}</span></td><td>${r.count}</td><td>${esc(r.reason)}</td></tr>`).join('')
        : '<tr><td colspan="3" class="muted">No L7/NAT/VPN redesign blockers detected.</td></tr>';
      $('cc-limits').innerHTML = res.limitWarnings.length
        ? res.limitWarnings.map((w) => `<li>${esc(w)}</li>`).join('')
        : '<li class="muted">Rule count fits within default cloud quotas.</li>';
      $('cc-lz-advice').textContent = res.landingZoneAdvice;
      setStatus(`Converted ${res.meta.sourceVendor} -> ${res.meta.cloudTarget} locally in browser. ${res.maskSummary.totalMasked} secret(s) masked.`, 'callout-ok');
      // Opt-in masked history sync for logged-in TechClick SSO users
      fetch('/api/history/conversion', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: 'cloud',
          source_vendor: res.meta?.sourceVendor || (elSrc ? elSrc.value : 'auto'),
          target_vendor: res.meta?.cloudTarget || (elTgt ? elTgt.value : 'aws-sg-nacl'),
          title: `${res.meta?.sourceVendor || 'config'} → ${res.meta?.cloudTarget || 'cloud'}`,
          stats: res.stats || {},
          masked_output: res.output || '',
        }),
      }).catch(() => {});
      elResults.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setStatus(err.message, 'callout-err');
    }
  });

  $('cc-clear-btn')?.addEventListener('click', () => {
    if (worker) { worker.terminate(); worker = null; }
    pending.clear();
    lastRes = null;
    if (elInput) elInput.value = '';
    if (elResults) elResults.style.display = 'none';
    setStatus('Memory wiped and Web Worker terminated.', 'callout-ok');
  });

  $('cc-copy-btn')?.addEventListener('click', async () => {
    if (!lastRes) return;
    await navigator.clipboard.writeText(lastRes.output);
    setStatus('Terraform / Bicep output copied to clipboard.', 'callout-ok');
  });

  $('cc-download-btn')?.addEventListener('click', () => {
    if (!lastRes) return;
    const blob = new Blob([lastRes.output], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `techclick-${lastRes.meta.sourceVendor}-to-${lastRes.meta.cloudTarget}.tf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
})();
