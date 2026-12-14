// Cloud Security Converter Page (/cloud-converter/)
import { SITE, SOURCES } from '../data/site.mjs';
import { renderPage, esc, breadcrumbJsonLd } from '../components/layout.mjs';

const CLOUD_SOURCES = [
  ...SOURCES,
  { id: 'aws-sg', name: 'AWS Security Group / NACL JSON' },
  { id: 'azure-nsg', name: 'Azure NSG JSON / ARM' },
  { id: 'gcp-firewall', name: 'GCP VPC Firewall JSON' },
  { id: 'oci-seclist', name: 'OCI Security List / NSG JSON' },
];

const CLOUD_TARGETS = [
  { id: 'aws-sg-nacl', name: 'AWS Security Groups + NACL (Terraform HCL)' },
  { id: 'aws-network-firewall', name: 'AWS Network Firewall Rule Groups (Suricata + Terraform)' },
  { id: 'azure-nsg-fw', name: 'Azure NSG + Azure Firewall Policy (Terraform + Bicep)' },
  { id: 'gcp-vpc-ngfw', name: 'GCP VPC Firewall Rules / Cloud NGFW (Terraform)' },
  { id: 'oci-seclist-nsg', name: 'OCI Security Lists / NSG (Terraform)' },
];

export function buildCloudConverterPage() {
  const webAppLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'TechClick Cloud Firewall & Security Group Converter',
    url: `${SITE.baseUrl}/cloud-converter/`,
    applicationCategory: 'SecurityApplication',
    operatingSystem: 'Any (Browser Web Worker)',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    description: 'Browser-only converter from on-prem firewalls or AWS SG / Azure NSG / GCP / OCI JSON into AWS, Azure, GCP & OCI Terraform/Bicep.',
  };

  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Cloud Firewall Converter</span></nav>
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;">
        <div>
          <span class="eyebrow">100% Browser-Side · Terraform · Bicep · Suricata</span>
          <h1>Cloud Firewall &amp; Security Group Converter</h1>
          <div class="answer-first"><strong>Answer-First Summary:</strong> Convert on-prem firewall configs (ASA, FortiGate, Palo Alto, Check Point, SRX, Sophos, pfSense, IOS, iptables) or existing cloud rules (AWS SG, Azure NSG, GCP, OCI JSON) into AWS, Azure, GCP, or OCI Terraform/Bicep — 100% in your browser with automatic secret masking and cloud quota checks.</div>
        </div>
        <button id="cc-clear-btn" type="button" class="btn btn-danger">Clear all &amp; wipe memory</button>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="card" style="margin-bottom:20px;">
        <div class="grid-2" style="margin-bottom:14px;">
          <div>
            <label class="field-label" for="cc-source">Source Firewall or Cloud JSON</label>
            <select id="cc-source">
              <option value="auto">Auto-detect source format</option>
              ${CLOUD_SOURCES.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label" for="cc-target">Target Cloud IaC Output</label>
            <select id="cc-target">
              ${CLOUD_TARGETS.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="margin-bottom:10px;">
          <span class="small muted" style="font-weight:600;display:block;margin-bottom:6px;">Load a lab sample (1 click):</span>
          <div class="btn-row">
            <button type="button" class="btn btn-secondary btn-sm" data-cc-sample="cisco-asa">Cisco ASA</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cc-sample="fortigate">FortiGate</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cc-sample="palo-alto">Palo Alto</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cc-sample="aws-sg">AWS SG JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cc-sample="azure-nsg">Azure NSG JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cc-sample="gcp-firewall">GCP FW JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cc-sample="oci-seclist">OCI SecList JSON</button>
          </div>
        </div>

        <label class="field-label" for="cc-input">Paste Firewall Config or Cloud JSON</label>
        <textarea id="cc-input" class="code-input" placeholder='{"SecurityGroups":[{"GroupName":"prod-web-sg","IpPermissions":[{"IpProtocol":"tcp","FromPort":443,"ToPort":443,"IpRanges":[{"CidrIp":"0.0.0.0/0"}]}]}]}'></textarea>

        <div style="display:flex;flex-wrap:wrap;gap:16px;margin-top:12px;">
          <label class="small"><input type="checkbox" checked disabled> Auto-mask secrets</label>
          <label class="small" style="cursor:pointer;"><input id="cc-mask-ips" type="checkbox"> Also mask public IPs</label>
          <label class="small" style="cursor:pointer;"><input id="cc-mask-hosts" type="checkbox"> Also mask hostnames</label>
        </div>

        <div class="btn-row" style="margin-top:14px;">
          <button id="cc-convert-btn" type="button" class="btn btn-primary">Convert to Cloud IaC</button>
          <a class="btn btn-secondary" href="https://services.techclick.in/cloud-migration/cloud-firewall-migration/" target="_blank" rel="noopener">Get Expert Cloud Firewall Migration ↗</a>
        </div>
      </div>

      <div id="cc-status" class="callout" style="display:none;" role="status"></div>

      <div id="cc-results" style="display:none;">
        <div class="callout callout-warn"><strong>Disclaimer:</strong> ${esc(SITE.draftDisclaimer)}</div>
        <div id="cc-stats" class="stat-grid"></div>

        <div class="card" style="margin-bottom:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <h2 style="margin:0;">Generated Cloud IaC (Terraform / Bicep / Suricata)</h2>
            <div class="btn-row">
              <button id="cc-copy-btn" type="button" class="btn btn-primary btn-sm">Copy IaC</button>
              <button id="cc-download-btn" type="button" class="btn btn-secondary btn-sm">Download .tf</button>
            </div>
          </div>
          <pre id="cc-output" class="code-viewer"></pre>
        </div>

        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card">
            <h3>What Mapped 1:1</h3>
            <ul id="cc-mapped" class="small" style="padding-left:18px;"></ul>
            <h3>Cloud Limit &amp; Quota Warnings</h3>
            <ul id="cc-limits" class="small" style="padding-left:18px;"></ul>
          </div>
          <div class="card">
            <h3>Suggested Landing-Zone Design</h3>
            <p id="cc-lz-advice" class="small muted"></p>
            <a class="btn btn-secondary btn-sm" href="https://services.techclick.in/cloud-migration/landing-zone-network-design/" target="_blank" rel="noopener">Explore Landing Zone Design Desk ↗</a>
          </div>
        </div>

        <div class="card">
          <h3>Items Needing Cloud Redesign (NAT, App-ID, User-ID, IPS, VPN)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Area</th><th>Count</th><th>Redesign Guidance</th></tr></thead>
              <tbody id="cc-redesign"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Cloud Firewall & Security Group Converter | TechClick',
    description: 'Convert on-prem firewalls or AWS SG, Azure NSG, GCP & OCI JSON rules to Terraform, Bicep & Suricata 100% in your browser with zero upload.',
    canonicalPath: '/cloud-converter/',
    activeNav: '/cloud-converter/',
    bodyHtml,
    jsonLd: [
      webAppLd,
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Cloud Firewall Converter', href: '/cloud-converter/' },
      ]),
    ],
    extraScripts: ['/assets/cloud-converter-ui.js'],
    strictConverterCsp: true,
  });
}
