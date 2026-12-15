// Core Secondary Pages: /expert-migration/, /supported-features/, /privacy/, /blog/, /blog/<slug>/, 404
import { SITE, SOURCES, TARGETS, whatsappUrl, mailtoUrl } from '../data/site.mjs';
import { BLOG_POSTS } from '../data/blog.mjs';
import { renderPage, esc, breadcrumbJsonLd } from '../components/layout.mjs';

export function buildExpertMigrationPage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Expert-Assisted Migration</span></nav>
      <div class="section-head" style="margin-bottom:0;">
        <span class="eyebrow">L3 Remote Engineering Desk</span>
        <h1>Expert-Assisted Firewall Migration Services</h1>
        <p class="lead" style="margin-bottom:0;">Use our free browser converter for an instant draft, then hand off config review, lab validation, HA staging, and zero-surprise cutover to TechClick’s practising L3 network security engineers.</p>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="grid-4" style="margin-bottom:32px;">
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:8px;">Package 1</span>
          <h3>Rulebase Assessment &amp; Cleanup</h3>
          <p class="small muted">Full audit of any-any rules, shadowed rules, unused objects, NAT conflicts, and HLD/LLD interface plan.</p>
          <p style="font-size:20px;font-weight:700;margin:10px 0 0;">₹XXXX <span class="small muted">+ GST</span></p>
        </div>
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:8px;">Package 2</span>
          <h3>Conversion Review &amp; Manual Items</h3>
          <p class="small muted">L3 engineer validates converted output and builds manual items: BGP/OSPF, Twice-NAT, App-ID, IPS &amp; VPNs.</p>
          <p style="font-size:20px;font-weight:700;margin:10px 0 0;">₹XXXX <span class="small muted">+ GST</span></p>
        </div>
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:8px;">Package 3</span>
          <h3>Lab Validation &amp; HA Staging</h3>
          <p class="small muted">Syntax load, traffic simulation, NAT/VIP verification, VPN SA proof, and Active-Passive HA failover testing.</p>
          <p style="font-size:20px;font-weight:700;margin:10px 0 0;">₹XXXX <span class="small muted">+ GST</span></p>
        </div>
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:8px;">Package 4</span>
          <h3>Cutover &amp; 30-Day Post-Soak</h3>
          <p class="small muted">Live cutover bridge, ARP/MAC flush, smoke testing, rollback readiness, and Day 7/30 hit-count cleanup.</p>
          <p style="font-size:20px;font-weight:700;margin:10px 0 0;">₹XXXX <span class="small muted">+ GST</span></p>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" id="support-form">
          <span class="chip chip-ok" style="margin-bottom:8px;">Ticket + Email + Admin Desk</span>
          <h2>Submit Support / Migration Request</h2>
          <p class="small muted">Submit your request below. You will receive an instant ticket confirmation email from <strong>TechClick Support</strong>, and our L3 engineers are notified immediately.</p>
          <div id="support-form-status" class="callout" style="display:none;" role="status"></div>
          <form id="expert-enquiry-form">
            <div class="grid-2" style="gap:10px;margin-bottom:12px;">
              <div>
                <label class="field-label" for="ex-name">Your Name *</label>
                <input id="ex-name" name="name" type="text" required placeholder="Full name">
              </div>
              <div>
                <label class="field-label" for="ex-email">Email Address *</label>
                <input id="ex-email" name="email" type="email" required placeholder="you@company.com">
              </div>
            </div>
            <div class="grid-2" style="gap:10px;margin-bottom:12px;">
              <div>
                <label class="field-label" for="ex-phone">Phone / WhatsApp</label>
                <input id="ex-phone" name="phone" type="tel" placeholder="+91 98XXXXXXXX">
              </div>
              <div>
                <label class="field-label" for="ex-org">Organisation / Team</label>
                <input id="ex-org" name="org" type="text" placeholder="Company or team name">
              </div>
            </div>
            <div class="grid-2" style="gap:10px;margin-bottom:12px;">
              <div>
                <label class="field-label" for="ex-src">Source Firewall / Cloud</label>
                <select id="ex-src" name="source">
                  ${SOURCES.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('')}
                  <option value="AWS / Azure / GCP / OCI">AWS / Azure / GCP / OCI</option>
                  <option value="Other / General">Other / General</option>
                </select>
              </div>
              <div>
                <label class="field-label" for="ex-tgt">Target Firewall / Cloud</label>
                <select id="ex-tgt" name="target">
                  ${TARGETS.map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join('')}
                  <option value="AWS / Azure / GCP / OCI">AWS / Azure / GCP / OCI</option>
                  <option value="Other / General">Other / General</option>
                </select>
              </div>
            </div>
            <div style="margin-bottom:12px;">
              <label class="field-label" for="ex-topic">Request Type</label>
              <select id="ex-topic" name="topic">
                <option value="Firewall Migration Support">Firewall Migration / Config Review</option>
                <option value="Cloud SG / NSG Migration">Cloud SG / NSG / Terraform Help</option>
                <option value="Production Cutover & HA Staging">Production Cutover &amp; HA Staging</option>
                <option value="Student Lab / Training Query">Student Lab / Course Guidance</option>
                <option value="Converter Bug or Feature Request">Converter Bug or Feature Request</option>
              </select>
            </div>
            <div style="margin-bottom:14px;">
              <label class="field-label" for="ex-notes">Describe Your Requirement / Issue *</label>
              <textarea id="ex-notes" name="notes" rows="4" required placeholder="Share rule count, NAT/VPN/BGP details, or the issue you need help with (do not paste raw passwords/PSKs)..."></textarea>
            </div>
            <div class="btn-row">
              <button id="ex-submit-btn" type="submit" class="btn btn-primary">Submit Support Ticket</button>
              <a class="btn btn-secondary" href="${esc(whatsappUrl('Hi TechClick Firewall Migration Desk, I need expert help.'))}" target="_blank" rel="noopener">WhatsApp L3 Desk ↗</a>
            </div>
          </form>
        </div>

        <div class="card">
          <h2>Direct Contact &amp; Related Desks</h2>
          <p class="muted small">100% remote engineering across India and worldwide. Written scope and timeline confirmed before engagement begins.</p>
          <p><strong>WhatsApp:</strong> <a href="${esc(whatsappUrl())}" target="_blank" rel="noopener">${esc(SITE.contact.whatsappDisplay)}</a><br>
          <strong>Email:</strong> <a href="${esc(mailtoUrl())}">${esc(SITE.contact.email)}</a><br>
          <strong>Entity:</strong> ${esc(SITE.orgName)} (CIN: ${esc(SITE.cin)})</p>
          <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">
          <h3>Enterprise Firewall Services on services.techclick.in</h3>
          <ul class="small" style="padding-left:18px;">
            ${SITE.servicesLinks.map((l) => `<li style="margin-bottom:6px;"><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('\n            ')}
          </ul>
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Expert-Assisted Firewall Migration Services | TechClick',
    description: 'L3 expert-assisted firewall migration services in India: rulebase audit, conversion review, lab validation, HA staging & cutover support.',
    canonicalPath: '/expert-migration/',
    activeNav: '/expert-migration/',
    bodyHtml,
    jsonLd: [
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Expert-Assisted Migration', href: '/expert-migration/' },
      ]),
    ],
  });
}

export function buildSupportedFeaturesPage() {
  const featureRows = [
    ['Interfaces & VLANs', 'Full', 'Full', 'Full', 'Partial', 'Full', 'Full', 'Full'],
    ['Zones / Security-Levels', 'Full', 'Full', 'Full', 'Partial', 'Full', 'Full', 'Full'],
    ['Address & FQDN Objects', 'Full', 'Full', 'Full', 'Full', 'Full', 'Full', 'Full'],
    ['Address & Service Groups', 'Full', 'Full', 'Full', 'Full', 'Full', 'Partial', 'Partial'],
    ['Security Policies (Order Preserved)', 'Full', 'Full', 'Full', 'Full', 'Full', 'Full', 'Full'],
    ['Source NAT / PAT', 'Full', 'Full', 'Full', 'Full', 'Full', 'Full', 'Full'],
    ['Static NAT / Destination VIPs', 'Full', 'Partial', 'Full', 'Full', 'Partial', 'Full', 'Full'],
    ['Twice-NAT / Identity NAT', 'Manual', 'Partial', 'Partial', 'Manual', 'Manual', 'Manual', 'Manual'],
    ['Static Routes', 'Full', 'Full', 'Full', 'Partial', 'Full', 'Full', 'Full'],
    ['Dynamic Routing (BGP / OSPF)', 'Manual', 'Manual', 'Manual', 'Manual', 'Manual', 'Manual', 'Manual'],
    ['Site-to-Site IPsec VPN (PSKs Masked)', 'Partial', 'Partial', 'Partial', 'Manual', 'Partial', 'Partial', 'Manual'],
    ['Remote Access VPN & UTM/IPS Profiles', 'Manual', 'Manual', 'Manual', 'Manual', 'Manual', 'Manual', 'Manual'],
    ['Syslog / Logging Settings', 'Full', 'Full', 'Full', 'Manual', 'Full', 'Full', 'Manual'],
  ];

  const chip = (v) => `<span class="chip ${v === 'Full' ? 'chip-ok' : v === 'Partial' ? 'chip-warn' : 'chip-err'}">${v}</span>`;

  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Supported Features</span></nav>
      <div class="section-head" style="margin-bottom:0;">
        <span class="eyebrow">9 Sources &times; 7 Targets = 63 Conversion Paths</span>
        <h1>Supported Firewall Matrix &amp; Feature Coverage</h1>
        <p class="lead" style="margin-bottom:0;">Transparent breakdown of what converts automatically (Full), what converts with lab verification notes (Partial), and what is flagged in the Manual Action report (Manual).</p>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <h2>Source &times; Target Conversion Matrix</h2>
      <div class="table-wrap" style="margin-bottom:32px;">
        <table>
          <thead>
            <tr>
              <th>Source \\ Target</th>
              ${TARGETS.map((t) => `<th>${esc(t.short)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${SOURCES.map(
              (s) => `<tr>
                <td><strong>${esc(s.name)}</strong><br><span class="small muted">${esc(s.formats)}</span></td>
                ${TARGETS.map(
                  (t) =>
                    `<td><a href="/converter/?source=${esc(s.id)}&amp;target=${esc(t.id)}" title="Convert ${esc(s.short)} to ${esc(t.short)}">${chip(
                      s.id === 'iptables' || s.id === 'cisco-ios' ? 'Partial' : 'Full'
                    )}</a></td>`
                ).join('')}
              </tr>`
            ).join('\n            ')}
          </tbody>
        </table>
      </div>

      <h2>Feature-Level Coverage by Target Platform</h2>
      <div class="table-wrap" style="margin-bottom:24px;">
        <table>
          <thead>
            <tr>
              <th>Feature Category</th>
              ${TARGETS.map((t) => `<th>${esc(t.short)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${featureRows
              .map((row) => `<tr><td><strong>${esc(row[0])}</strong></td>${row.slice(1).map((v) => `<td>${chip(v)}</td>`).join('')}</tr>`)
              .join('\n            ')}
          </tbody>
        </table>
      </div>

      <div class="btn-row">
        <a class="btn btn-primary" href="/converter/">Open Converter</a>
        <a class="btn btn-secondary" href="/guides/">Read Migration Guides</a>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Supported Firewalls & Feature Matrix | TechClick',
    description: '9x7 firewall conversion matrix showing Full, Partial & Manual coverage across ASA, Check Point, FortiGate, Palo Alto, Juniper, Sophos & pfSense.',
    canonicalPath: '/supported-features/',
    activeNav: '/supported-features/',
    bodyHtml,
    jsonLd: [
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Supported Features', href: '/supported-features/' },
      ]),
    ],
  });
}

export function buildPrivacyPage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Privacy &amp; Browser-Only Security</span></nav>
      <div class="section-head" style="margin-bottom:0;">
        <span class="eyebrow">Security Architecture</span>
        <h1>Your Configuration Never Leaves Your Device</h1>
        <p class="lead" style="margin-bottom:0;">Firewall configurations are crown-jewel security assets. TechClick Firewall Migration Studio is architected from day one so zero bytes of your configuration ever touch a server.</p>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="grid-2" style="margin-bottom:24px;">
        <div class="card">
          <h3>100% Browser Web Worker Execution</h3>
          <p class="small muted">All 9 parsers, the security findings analyzer, all 7 target config generators, and the PDF report builder run strictly inside an isolated browser Web Worker (<code>worker.mjs</code>). You can verify this by opening Browser DevTools &rarr; Network tab during conversion: zero network requests are made.</p>
        </div>
        <div class="card">
          <h3>Automatic Secret Masking Before Output</h3>
          <p class="small muted">Before any converted config, diff, or PDF report is displayed, our sanitizer detects and redacts pre-shared keys (PSKs), passwords, ENC/MD5/SHA/bcrypt hashes, SNMP communities, RADIUS/TACACS keys, API tokens, and PEM certificates/private keys. Optional toggles also mask public IPv4 addresses and hostnames.</p>
        </div>
        <div class="card">
          <h3>No localStorage, No Cookies, No Analytics on Converter</h3>
          <p class="small muted">Configuration content is never written to <code>localStorage</code>, <code>sessionStorage</code>, <code>IndexedDB</code>, or cookies. Clicking "Clear all" terminates the Web Worker and wipes all in-memory state immediately.</p>
        </div>
        <div class="card">
          <h3>Strict CSP &amp; File Upload Hardening</h3>
          <p class="small muted">The <code>/converter/</code> route enforces a strict Content-Security-Policy with zero third-party scripts (<code>script-src 'self'</code>). File uploads are capped at 20 MB, restricted to <code>.txt .cfg .conf .xml .json .tgz</code>, and checked against executable magic bytes (ELF, PE/MZ, Mach-O).</p>
        </div>
      </div>

      <div class="btn-row">
        <a class="btn btn-primary" href="/converter/">Try the Private Converter</a>
        <a class="btn btn-secondary" href="/supported-features/">View Supported Matrix</a>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Browser-Only Privacy & Security | TechClick Migrate',
    description: 'How TechClick Firewall Migration Studio converts configs 100% locally in your browser with auto secret masking, strict CSP & zero server uploads.',
    canonicalPath: '/privacy/',
    activeNav: '/privacy/',
    bodyHtml,
    jsonLd: [
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Privacy', href: '/privacy/' },
      ]),
    ],
  });
}

export function buildBlogIndexPage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Blog</span></nav>
      <div class="section-head" style="margin-bottom:0;">
        <span class="eyebrow">Firewall Migration Engineering</span>
        <h1>Firewall Migration Blog</h1>
        <p class="lead" style="margin-bottom:0;">Practical guides on rule cleanup, vendor terminology, NAT migration traps, and safe rollback planning.</p>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="grid-3">
        ${BLOG_POSTS.map(
          (post) => `<article class="card card-hover" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <span class="chip chip-accent" style="margin-bottom:8px;">${esc(post.category)} · ${esc(post.readTime)}</span>
              <h3><a href="/blog/${esc(post.slug)}/" style="color:inherit;">${esc(post.title)}</a></h3>
              <p class="small muted">${esc(post.summary)}</p>
            </div>
            <div style="margin-top:12px;">
              <a class="small" href="/blog/${esc(post.slug)}/" style="font-weight:600;">Read article &rarr;</a>
            </div>
          </article>`
        ).join('\n        ')}
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Firewall Migration Engineering Blog | TechClick',
    description: 'Guides on firewall migration checklists, ASA vs FortiGate terms, Check Point to Palo Alto pitfalls, NAT mistakes, rule cleanup & rollback planning.',
    canonicalPath: '/blog/',
    activeNav: '/blog/',
    bodyHtml,
    jsonLd: [
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Blog', href: '/blog/' },
      ]),
    ],
  });
}

export function buildBlogPostPage(post) {
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    publisher: { '@type': 'Organization', name: SITE.orgName, url: SITE.baseUrl },
  };

  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap" style="max-width:860px;">
      <nav class="breadcrumbs">
        <a href="/">Home</a><span>/</span><a href="/blog/">Blog</a><span>/</span><span>${esc(post.title)}</span>
      </nav>
      <span class="chip chip-accent" style="margin-bottom:10px;">${esc(post.category)} · ${esc(post.readTime)}</span>
      <h1>${esc(post.title)}</h1>
      <p class="lead" style="margin-bottom:0;">${esc(post.summary)}</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap" style="max-width:860px;">

      ${post.sections
        .map(
          (sec) => `<section style="margin-bottom:24px;">
            <h2>${esc(sec.h)}</h2>
            <p style="color:var(--text-2);">${esc(sec.p)}</p>
          </section>`
        )
        .join('\n      ')}

      <div class="card" style="margin-top:28px;">
        <h3>Put This Playbook Into Practice</h3>
        <p class="small muted">${esc(SITE.draftDisclaimer)}</p>
        <div class="btn-row">
          <a class="btn btn-primary" href="${esc(post.ctaHref)}">${esc(post.ctaLabel)}</a>
          <a class="btn btn-secondary" href="/guides/">Browse 12 Migration Guides</a>
          <a class="btn btn-secondary" href="/expert-migration/">Expert Cutover Support</a>
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: post.seoTitle,
    description: post.description,
    canonicalPath: `/blog/${post.slug}/`,
    activeNav: '/blog/',
    bodyHtml,
    jsonLd: [
      articleLd,
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Blog', href: '/blog/' },
        { label: post.title, href: `/blog/${post.slug}/` },
      ]),
    ],
  });
}

export function buildSecurityPage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Security &amp; Verification</span></nav>
      <span class="eyebrow">Zero-Upload Browser Security Model</span>
      <h1>How to Verify Browser-Only Security &amp; CSP</h1>
      <div class="answer-first"><strong>Answer-First Summary:</strong> TechClick Firewall Migration Studio executes 100% of configuration parsing, secret masking, Terraform/CLI generation, and PDF creation inside a local browser Web Worker. Strict Content-Security-Policy headers block third-party scripts, and you can confirm zero network traffic yourself in Browser DevTools.</div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="grid-2" style="margin-bottom:24px;">
        <div class="card">
          <h3>Step-by-Step DevTools Network Verification</h3>
          <ol class="small muted" style="padding-left:18px;margin:0;">
            <li style="margin-bottom:8px;">Open <a href="/converter/">/converter/</a> or <a href="/cloud-converter/">/cloud-converter/</a> in Chrome, Edge, Firefox, or Safari.</li>
            <li style="margin-bottom:8px;">Press <code>F12</code> (or <code>Cmd+Opt+I</code>) and open the <strong>Network</strong> tab.</li>
            <li style="margin-bottom:8px;">Click <strong>Clear</strong> (trash icon) in DevTools so the request log is empty.</li>
            <li style="margin-bottom:8px;">Paste your firewall config, click <strong>Parse &amp; Detect</strong>, map interfaces, and click <strong>Convert Configuration</strong>.</li>
            <li>Observe the Network tab: <strong>0 outgoing POST/PUT/GET requests</strong> are triggered during parsing, masking, or conversion. Even turning on Airplane Mode / Offline mode after page load works identically.</li>
          </ol>
        </div>
        <div class="card">
          <h3>Enforced Technical Controls</h3>
          <ul class="small muted" style="padding-left:18px;margin:0;">
            <li style="margin-bottom:8px;"><strong>Strict CSP on Converters:</strong> <code>script-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'</code> — zero external analytics or third-party scripts.</li>
            <li style="margin-bottom:8px;"><strong>Automatic Secret Redaction:</strong> PSKs, passwords, ENC/crypt/bcrypt hashes, SNMP communities, RADIUS/TACACS keys, API tokens, and PEM keys are masked before output.</li>
            <li style="margin-bottom:8px;"><strong>Zero Persistent Storage:</strong> Config text is never stored in <code>localStorage</code>, <code>sessionStorage</code>, cookies, or IndexedDB.</li>
            <li><strong>Instant Memory Wipe:</strong> Clicking <em>Clear all</em> terminates the Web Worker thread and clears all DOM/JS references.</li>
          </ul>
        </div>
      </div>

      <div class="btn-row">
        <a class="btn btn-primary" href="/converter/">Test in Firewall Converter</a>
        <a class="btn btn-secondary" href="/cloud-converter/">Test in Cloud Converter</a>
        <a class="btn btn-secondary" href="/privacy/">Read Privacy Policy</a>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Browser-Only Security & CSP Verification | TechClick',
    description: 'Verify how migrate.techclick.in converts firewall configs 100% locally in your browser with strict CSP, secret masking & zero network requests.',
    canonicalPath: '/security/',
    activeNav: '/security/',
    bodyHtml,
    jsonLd: [
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Security & Verification', href: '/security/' },
      ]),
    ],
  });
}

export function buildNotFoundPage() {
  const bodyHtml = `
  <section class="section" style="padding:72px 0;text-align:center;">
    <div class="wrap" style="max-width:600px;">
      <span class="eyebrow">404 Not Found</span>
      <h1>Page Not Found</h1>
      <p class="muted">The page you requested does not exist on migrate.techclick.in.</p>
      <div class="btn-row" style="justify-content:center;">
        <a class="btn btn-primary" href="/">Return Home</a>
        <a class="btn btn-secondary" href="/converter/">Open Converter</a>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: '404 Not Found | TechClick Firewall Migration Studio',
    description: 'Page not found on TechClick Firewall Migration Studio.',
    canonicalPath: '/404.html',
    activeNav: '',
    bodyHtml,
    noindex: true,
  });
}
