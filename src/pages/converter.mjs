// Interactive Converter Page (/converter/)
import { SITE, SOURCES, TARGETS, whatsappUrl } from '../data/site.mjs';
import { renderPage, esc, breadcrumbJsonLd } from '../components/layout.mjs';

export function buildConverterPage() {
  const webAppJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'TechClick Firewall Config Converter',
    url: `${SITE.baseUrl}/converter/`,
    applicationCategory: 'SecurityApplication',
    operatingSystem: 'Any (Browser-based Web Worker)',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    description: 'Free 100% browser-based firewall configuration converter supporting Cisco ASA, Check Point, FortiGate, Palo Alto, Juniper SRX, Sophos XG, pfSense, Cisco IOS, and iptables/nftables.',
  };

  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a><span>/</span><span>Firewall Config Converter</span>
      </nav>

      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;">
        <div>
          <span class="eyebrow">100% Browser-Side Web Worker</span>
          <h1>Firewall Configuration Converter</h1>
          <div class="answer-first" style="margin-bottom:0;"><strong>Answer-First Summary:</strong> Parse 9 firewall vendors (Cisco ASA/FTD, Check Point, FortiGate, Palo Alto, Juniper SRX, Sophos XG, pfSense/OPNsense, Cisco IOS, iptables/nftables) into a neutral model, map interfaces/zones, mask secrets automatically, and generate ready-to-review target configs + 7-phase runbook — 100% locally in your browser.</div>
        </div>
        <div class="btn-row">
          <button id="cv-clear-btn" type="button" class="btn btn-danger">Clear all &amp; wipe memory</button>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="callout callout-ok" role="status" style="margin-top:0;">
        <strong>Privacy Guarantee:</strong> ${esc(SITE.privacyBanner)} All parsing, secret redaction, and PDF creation run locally in a Web Worker. Zero server uploads, zero localStorage, zero third-party scripts.
      </div>

      <div class="stepper" aria-label="Conversion steps">
        <span class="step-pill active" data-step="1">1. Select Source &amp; Target</span>
        <span class="step-pill" data-step="2">2. Paste / Upload Config</span>
        <span class="step-pill" data-step="3">3. Map Interfaces &amp; Zones</span>
        <span class="step-pill" data-step="4">4. Review Results &amp; PDF</span>
      </div>

      <div class="card" style="margin-bottom:20px;">
        <div class="grid-2" style="margin-bottom:16px;">
          <div>
            <label class="field-label" for="cv-source">Source Firewall Vendor</label>
            <select id="cv-source">
              <option value="auto">Auto-detect vendor &amp; version</option>
              ${SOURCES.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.formats)})</option>`).join('\n              ')}
            </select>
          </div>
          <div>
            <label class="field-label" for="cv-target">Target Firewall Format</label>
            <select id="cv-target">
              ${TARGETS.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('\n              ')}
            </select>
          </div>
        </div>

        <div id="cv-dropzone" class="dropzone" tabindex="0" role="button" aria-label="Upload firewall configuration file">
          <input id="cv-file" type="file" accept=".txt,.cfg,.conf,.xml,.json,.tgz" class="sr-only">
          <strong>Drop config file here or click to browse</strong>
          <div class="small muted" style="margin-top:4px;">Max 20 MB · Accepted: .txt, .cfg, .conf, .xml, .json, .tgz · Executables rejected</div>
        </div>

        <div style="margin-top:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;">
            <label class="field-label" for="cv-input" style="margin:0;">Or paste firewall configuration</label>
            <span id="cv-detect-badge" class="chip chip-accent" style="display:none;"></span>
          </div>
          <div style="margin-bottom:10px;">
            <span class="small muted" style="font-weight:600;display:block;margin-bottom:6px;">Load sample config per vendor (RFC 5737/1918 lab data):</span>
            <div class="btn-row">
              ${SOURCES.map((s) => `<button type="button" class="btn btn-secondary btn-sm" data-sample-vendor="${esc(s.id)}">${esc(s.short)}</button>`).join('')}
              <button id="cv-load-sample" type="button" class="btn btn-secondary btn-sm">Load selected sample</button>
            </div>
          </div>
          <textarea id="cv-input" class="code-input" placeholder="ASA Version 9.18(4)
hostname lab-asa-edge01
object network LAN_CORP
 subnet 10.10.10.0 255.255.255.0
access-list inside_in extended permit tcp object LAN_CORP any eq https log
route outside 0.0.0.0 0.0.0.0 203.0.113.1 1"></textarea>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--border);">
          <label class="small" style="display:inline-flex;align-items:center;gap:6px;">
            <input type="checkbox" checked disabled> Auto-mask secrets (PSKs, passwords, hashes, SNMP, RADIUS/TACACS, keys, certs)
          </label>
          <label class="small" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
            <input id="cv-mask-ips" type="checkbox"> Also mask public IPs
          </label>
          <label class="small" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
            <input id="cv-mask-hosts" type="checkbox"> Also mask hostnames
          </label>
        </div>

        <div class="btn-row" style="margin-top:16px;">
          <button id="cv-parse-btn" type="button" class="btn btn-primary">Parse &amp; Detect Vendor</button>
        </div>
      </div>

      <div id="cv-status" class="callout" style="display:none;" role="alert"></div>

      <!-- Step 3: Interface & Zone Mapping -->
      <section id="cv-mapping-section" class="card" style="display:none;margin-bottom:24px;">
        <h2>Step 3: Interface &amp; Zone Mapping</h2>
        <p class="muted small" style="margin-top:0;">Map each detected source interface/zone to your target firewall interface or security zone before generating output.</p>
        <div class="table-wrap" style="margin-bottom:16px;">
          <table>
            <thead>
              <tr><th>Source Zone / Nameif</th><th>Source Interface</th><th>Detected CIDR</th><th>Target Interface / Zone</th></tr>
            </thead>
            <tbody id="cv-mapping-body"></tbody>
          </table>
        </div>
        <div class="btn-row">
          <button id="cv-convert-btn" type="button" class="btn btn-primary">Convert Configuration</button>
        </div>
      </section>

      <!-- Step 4: 6-Tab Results -->
      <section id="cv-results-section" style="display:none;">
        <div class="callout callout-warn">
          <strong>Disclaimer:</strong> ${esc(SITE.draftDisclaimer)}
        </div>

        <div class="tabs" role="tablist">
          <button class="tab-btn active" type="button" data-tab="tab-config">1. Converted Config</button>
          <button class="tab-btn" type="button" data-tab="tab-report">2. Conversion Report</button>
          <button class="tab-btn" type="button" data-tab="tab-findings">3. Security Findings</button>
          <button class="tab-btn" type="button" data-tab="tab-diff">4. Side-by-Side Diff</button>
          <button class="tab-btn" type="button" data-tab="tab-guide">5. Migration Guide</button>
          <button class="tab-btn" type="button" data-tab="tab-pdf">6. Download PDF Report</button>
        </div>

        <div id="tab-config" class="tab-panel active">
          <div class="btn-row" style="margin-bottom:12px;">
            <button id="cv-copy-btn" type="button" class="btn btn-primary btn-sm">Copy config</button>
            <button id="cv-download-txt" type="button" class="btn btn-secondary btn-sm">Download .txt</button>
            <button id="cv-download-pdf" type="button" class="btn btn-secondary btn-sm">Download PDF report</button>
          </div>
          <div id="cv-code-output" class="code-viewer"></div>
        </div>

        <div id="tab-report" class="tab-panel">
          <div id="cv-report-stats" class="stat-grid"></div>
          <h3>Manual Action Required &amp; Unsupported Items</h3>
          <div class="table-wrap" style="margin-bottom:20px;">
            <table>
              <thead><tr><th>Category</th><th>Item</th><th>Reason</th><th>Suggested Fix</th></tr></thead>
              <tbody id="cv-manual-body"></tbody>
            </table>
          </div>
          <h3>Object &amp; Rule Rename Log</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Category</th><th>Original Name</th><th>Target Name</th><th>Reason</th></tr></thead>
              <tbody id="cv-rename-body"></tbody>
            </table>
          </div>
        </div>

        <div id="tab-findings" class="tab-panel">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Severity</th><th>Category</th><th>Rule / Object</th><th>Details &amp; Cleanup Suggestion</th></tr></thead>
              <tbody id="cv-findings-body"></tbody>
            </table>
          </div>
        </div>

        <div id="tab-diff" class="tab-panel">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Rule</th><th>Source Configuration</th><th>Generated Target Configuration</th></tr></thead>
              <tbody id="cv-diff-body"></tbody>
            </table>
          </div>
        </div>

        <div id="tab-guide" class="tab-panel">
          <div class="btn-row no-print" style="margin-bottom:14px;">
            <button id="cv-print-guide" type="button" class="btn btn-secondary btn-sm">Print Checklist</button>
            <a class="btn btn-primary btn-sm" href="/expert-migration/">Get Expert Cutover Support</a>
          </div>
          <div id="cv-guide-body"></div>
        </div>

        <div id="tab-pdf" class="tab-panel">
          <div class="card">
            <h3>Full Migration Report PDF (Generated 100% Locally)</h3>
            <p class="muted">Includes migration coverage metrics, security findings, manual action list, rename log, 7-phase runbook checklist, and masked configuration preview — with the official TechClick logo top-right and TechClick contact footer.</p>
            <div class="btn-row">
              <button id="cv-download-pdf-tab" type="button" class="btn btn-primary">Download Full PDF Report</button>
              <a class="btn btn-secondary" href="${esc(whatsappUrl('Hi TechClick, I generated a draft conversion on migrate.techclick.in and would like an L3 engineer to review it before cutover.'))}" target="_blank" rel="noopener">Book L3 Review on WhatsApp</a>
            </div>
          </div>
        </div>
      </section>
    </div>
  </section>`;

  return renderPage({
    title: 'Firewall Config Converter | TechClick Migration Studio',
    description: 'Free 100% browser-based firewall config converter for Cisco ASA, Check Point, FortiGate, Palo Alto, Juniper SRX, Sophos XG, pfSense, IOS & iptables.',
    canonicalPath: '/converter/',
    activeNav: '/converter/',
    bodyHtml,
    jsonLd: [
      webAppJsonLd,
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Firewall Config Converter', href: '/converter/' },
      ]),
    ],
    extraScripts: ['/assets/converter-ui.js'],
    strictConverterCsp: true,
  });
}
