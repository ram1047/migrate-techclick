// Home Page (/) for migrate.techclick.in
import { SITE, SOURCES, TARGETS, whatsappUrl } from '../data/site.mjs';
import { GUIDES } from '../data/guides.mjs';
import { renderPage, esc, faqJsonLd } from '../components/layout.mjs';

const HOME_FAQS = [
  {
    q: 'Does my firewall configuration ever leave my browser or get uploaded to TechClick servers?',
    a: 'No. Every parser, security check, target config generator, and PDF report builder executes 100% inside a local browser Web Worker. Nothing is uploaded, logged, stored in localStorage, or sent to analytics.',
  },
  {
    q: 'How are pre-shared keys, passwords, and SNMP communities handled?',
    a: 'Secrets — including IPsec PSKs, enable/user passwords, ENC/crypt hashes, SNMP communities, RADIUS/TACACS keys, API tokens, and PEM certificates/private keys — are detected and masked automatically before any output is rendered or exported. You can also toggle masking for public IPs and hostnames.',
  },
  {
    q: 'Can I load the generated configuration straight into production?',
    a: 'No. Every conversion is an automated draft. Always review the Conversion Report, resolve every item in the Manual Action list, and validate traffic, NAT, routing, and VPNs in a lab before production cutover.',
  },
  {
    q: 'Which source and target firewall vendors are supported?',
    a: 'We parse 9 sources (Cisco ASA/FTD, Check Point Gaia/JSON/CSV, FortiGate CLI, Palo Alto XML/set, Juniper SRX set/hierarchical, Sophos XG XML, pfSense/OPNsense config.xml, Cisco IOS ACLs, iptables/nftables) and generate 7 targets (FortiGate CLI, PAN-OS set+XML, Cisco ASA, Check Point mgmt_cli, Juniper SRX set, pfSense XML, Sophos CSV).',
  },
];

export function buildHomePage() {
  const bodyHtml = `
  <section class="section hero-topo-wrap" style="padding-top:38px;">
    <canvas class="hero-topo-canvas" aria-hidden="true"></canvas>
    <div class="wrap">
      <div class="grid-2" style="align-items:start;gap:28px;">
        <div>
          <span class="eyebrow">TechClick Firewall Migration Studio</span>
          <h1>Convert your firewall configuration in minutes. Privately.</h1>
          <p class="lead">Parse 9 enterprise firewall vendors and 4 cloud rule formats into a neutral model, mask secrets automatically, audit risky rules, and generate target configs, Terraform/Bicep IaC, and a 7-phase runbook — 100% inside your browser.</p>

          <div class="callout callout-ok" style="margin-bottom:18px;">
            <strong>Zero-Upload Guarantee:</strong> ${esc(SITE.privacyBanner)} Strict CSP blocks external scripts on converter pages. <a href="/security/">Verify via DevTools &rarr;</a>
          </div>

          <div class="btn-row">
            <a class="btn btn-primary" href="/converter/">Open Firewall Converter</a>
            <a class="btn btn-secondary" href="/cloud-converter/">Cloud SG / NSG Converter</a>
            <a class="btn btn-secondary" href="/academy/">Free Learning Academy</a>
          </div>
        </div>

        <div class="card">
          <h2 style="font-size:19px;margin-bottom:6px;">Quick Start — Paste Config Privately</h2>
          <p class="small muted" style="margin:0 0 12px;">Transfers in-memory only to the browser Web Worker (never saved to disk or server).</p>
          <form id="home-quick-convert">
            <div class="grid-2" style="gap:10px;margin-bottom:10px;">
              <div>
                <label class="field-label" for="home-src-select">Source Vendor</label>
                <select id="home-src-select">
                  <option value="auto">Auto-detect</option>
                  ${SOURCES.map((s) => `<option value="${esc(s.id)}">${esc(s.short)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="field-label" for="home-tgt-select">Target Vendor</label>
                <select id="home-tgt-select">
                  ${TARGETS.map((t) => `<option value="${esc(t.id)}">${esc(t.short)}</option>`).join('')}
                </select>
              </div>
            </div>
            <label class="field-label" for="home-paste-input">Firewall Configuration Snippet</label>
            <textarea id="home-paste-input" class="code-input" style="min-height:130px;margin-bottom:12px;" placeholder="Paste ASA, FortiGate, PAN-OS, Check Point, Juniper SRX, Sophos, pfSense, IOS, or iptables config..."></textarea>
            <div class="btn-row">
              <button type="submit" class="btn btn-primary">Launch Private Converter</button>
              <a class="btn btn-secondary btn-sm" href="/converter/">Or try built-in lab samples</a>
            </div>
          </form>
        </div>
      </div>

      <div class="hero-visual-banner">
        <img src="/img/home-firewall-topology.webp" alt="Enterprise HA firewall appliances, fiber-optic switches, and cloud security gateway topology" width="1280" height="720" fetchpriority="high">
        <div class="hero-visual-overlay">
          <div>
            <strong style="font-size:15px;">Enterprise On-Prem NGFW to Cloud &amp; Multi-Vendor Migration Engine</strong>
            <div class="small">Convert HA firewalls, NAT/VIPs, security policies, and cloud security groups with automatic secret masking.</div>
          </div>
          <div class="btn-row">
            <span class="chip chip-ok">9 Firewall Sources</span>
            <span class="chip chip-accent">7 CLI Targets · 5 Cloud IaC</span>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <span class="eyebrow">Built for Real Network &amp; Security Teams</span>
        <h2>From Data Center Racks to Multi-Cloud &amp; L3 Cutovers</h2>
        <p class="muted">Designed by practising network security engineers for real production migrations, student labs, and zero-downtime change windows.</p>
      </div>
      <div class="grid-3">
        <article class="card card-hover photo-card">
          <div class="photo-card-media">
            <img src="/img/home-network-engineer.webp" alt="Network security engineer standing beside enterprise firewall and switch racks" loading="lazy" width="640" height="400">
          </div>
          <div class="photo-card-body">
            <span class="chip chip-accent" style="align-self:flex-start;margin-bottom:8px;">On-Prem Firewall Refresh</span>
            <h3>Legacy ASA &amp; Check Point to NGFW</h3>
            <p class="small muted" style="flex:1;">Translate ACLs, object-groups, VIPs, and static routes to FortiGate, Palo Alto PAN-OS, Juniper SRX, or pfSense in seconds.</p>
            <a class="small" href="/converter/" style="font-weight:600;">Open Firewall Converter &rarr;</a>
          </div>
        </article>

        <article class="card card-hover photo-card">
          <div class="photo-card-media">
            <img src="/img/home-cloud-engineer.webp" alt="Cloud security engineer reviewing cloud firewall and security group topology" loading="lazy" width="640" height="400">
          </div>
          <div class="photo-card-body">
            <span class="chip chip-accent" style="align-self:flex-start;margin-bottom:8px;">Cloud IaC &amp; Landing Zones</span>
            <h3>On-Prem Rules to AWS, Azure, GCP &amp; OCI</h3>
            <p class="small muted" style="flex:1;">Generate Terraform, Bicep, and Suricata rule groups with automatic cloud quota checks and L7 redesign callouts.</p>
            <a class="small" href="/cloud-converter/" style="font-weight:600;">Open Cloud Converter &rarr;</a>
          </div>
        </article>

        <article class="card card-hover photo-card">
          <div class="photo-card-media">
            <img src="/img/home-security-architect.webp" alt="Senior cybersecurity architect reviewing layered defense and HA cutover plans" loading="lazy" width="640" height="400">
          </div>
          <div class="photo-card-body">
            <span class="chip chip-ok" style="align-self:flex-start;margin-bottom:8px;">L3 Expert-Assisted Cutover</span>
            <h3>Lab Validation, HA Staging &amp; Rollback</h3>
            <p class="small muted" style="flex:1;">Need hands-on help with BGP, Twice-NAT, IPSec VPNs, or weekend cutovers? Submit a ticket or connect on WhatsApp.</p>
            <a class="small" href="/expert-migration/#support-form" style="font-weight:600;">Request L3 Support &rarr;</a>
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="section section-tint">
    <div class="wrap">
      <div class="section-head">
        <span class="eyebrow">Multi-Vendor Engine</span>
        <h2>Supported Source &amp; Target Firewall Platforms</h2>
        <p class="muted">One vendor-neutral intermediate JSON model powers every conversion, preserving rule order and logging every object rename.</p>
      </div>
      <div class="vendor-grid" style="margin-bottom:16px;">
        ${SOURCES.map((s) => `<span class="vendor-pill">${esc(s.name)}</span>`).join('\n        ')}
      </div>
      <a href="/supported-features/" class="small" style="font-weight:600;">View full 9 &times; 7 Source-to-Target Feature Matrix &rarr;</a>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <span class="eyebrow">How It Works</span>
        <h2>4-Step Browser-Only Migration Workflow</h2>
      </div>
      <div class="grid-4">
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:10px;">Step 1</span>
          <h3>Select &amp; Paste</h3>
          <p class="small muted">Choose source &amp; target (or auto-detect). Paste text or drop a file up to 20 MB. Executables are blocked.</p>
        </div>
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:10px;">Step 2</span>
          <h3>Mask &amp; Audit</h3>
          <p class="small muted">Secrets (PSKs, passwords, hashes, SNMP, certs) are redacted automatically. Any-any, shadowed, and duplicate rules are flagged.</p>
        </div>
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:10px;">Step 3</span>
          <h3>Map Interfaces</h3>
          <p class="small muted">Map legacy interfaces and security zones to target ports/zones before generating output.</p>
        </div>
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:10px;">Step 4</span>
          <h3>Export &amp; Validate</h3>
          <p class="small muted">Copy or download syntax-highlighted config, side-by-side diff, 7-phase runbook, and branded PDF report.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section section-tint">
    <div class="wrap">
      <div class="section-head">
        <span class="eyebrow">Transparent Coverage</span>
        <h2>What Is Auto-Converted vs Flagged for Manual Review</h2>
        <p class="muted">We never invent IP addresses, secrets, or routing peerings. Anything that cannot be safely translated goes straight into the Manual Action list.</p>
      </div>
      <div class="grid-2">
        <div class="card">
          <h3>Automatically Converted (Draft)</h3>
          <ul class="small" style="padding-left:18px;margin:0;color:var(--text-2);">
            <li>Interfaces, VLANs, and Security Zone bindings</li>
            <li>Address objects (host, subnet, range), FQDN objects, and Address Groups</li>
            <li>Service objects (TCP/UDP/ICMP ports) and Service Groups</li>
            <li>Security Policies (exact top-to-bottom order, action, logging, disabled flag)</li>
            <li>NAT Rules (Source PAT, Static NAT, Destination NAT / VIPs)</li>
            <li>Static Routes, Syslog servers, and IPsec VPN peer inventory (PSKs masked)</li>
          </ul>
        </div>
        <div class="card">
          <h3>Flagged for Manual Action (With Suggested Fix)</h3>
          <ul class="small" style="padding-left:18px;margin:0;color:var(--text-2);">
            <li>Dynamic routing protocols (BGP, OSPF, EIGRP peerings &amp; redistribution)</li>
            <li>Complex Twice-NAT / Identity NAT precedence rules</li>
            <li>Vendor-specific App-ID / UTM / IPS / SSL Inspection profiles</li>
            <li>Remote Access VPN portals (AnyConnect, GlobalProtect, SSL VPN MFA)</li>
            <li>Redacted secrets (re-enter PSKs, certificates, and RADIUS/TACACS keys from vault)</li>
            <li>HA cluster sync, physical cabling, and ARP/MAC cutover steps</li>
          </ul>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <span class="eyebrow">Popular Migration Playbooks</span>
        <h2>Firewall Migration Guides &amp; Free Checklist PDFs</h2>
      </div>
      <div class="grid-3">
        ${GUIDES.slice(0, 6)
          .map(
            (g) => `<a class="card card-hover" href="/guides/${esc(g.slug)}/" style="text-decoration:none;color:inherit;">
              <span class="chip chip-accent" style="margin-bottom:8px;">${esc(g.srcName)} &rarr; ${esc(g.tgtName)}</span>
              <h3>${esc(g.title)}</h3>
              <p class="small muted" style="margin:0;">${esc(g.description)}</p>
            </a>`
          )
          .join('\n        ')}
      </div>
      <div style="margin-top:18px;" class="btn-row">
        <a class="btn btn-secondary" href="/guides/">View All ${GUIDES.length} Migration Guides &rarr;</a>
        <a class="btn btn-primary" href="/expert-migration/">Get Expert-Assisted Migration</a>
      </div>
    </div>
  </section>

  <section class="section section-tint">
    <div class="wrap">
      <div class="section-head">
        <span class="eyebrow">FAQ</span>
        <h2>Frequently Asked Questions</h2>
      </div>
      ${HOME_FAQS.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n      ')}
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="card" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:20px;">
        <div style="max-width:680px;">
          <h2>Need L3 Engineers for Lab Validation &amp; Cutover Support?</h2>
          <p class="muted" style="margin:0;">Our practising network security engineers review your converted config, validate NAT/VPNs in lab, and run your cutover + rollback window remotely.</p>
        </div>
        <div class="btn-row">
          <a class="btn btn-primary" href="/expert-migration/">Explore Expert Migration</a>
          <a class="btn btn-secondary" href="${esc(whatsappUrl())}" target="_blank" rel="noopener">WhatsApp ${esc(SITE.contact.whatsappDisplay)}</a>
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'TechClick Firewall Migration Studio | Config Converter',
    description: 'Convert Cisco ASA, Check Point, FortiGate, Palo Alto, Juniper, Sophos, pfSense, IOS & iptables configs 100% in your browser with auto secret masking.',
    canonicalPath: '/',
    activeNav: '/',
    bodyHtml,
    jsonLd: [faqJsonLd(HOME_FAQS)],
    extraScripts: ['/assets/network-hero-bg.js'],
  });
}
