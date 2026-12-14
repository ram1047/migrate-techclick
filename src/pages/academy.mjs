// Student Learning Hub (/academy/) + 33 Track Guide Pages (/academy/<slug>/)
import { SITE } from '../data/site.mjs';
import { TRACKS_META } from '../data/academy-tracks-1-3.mjs';
import { ALL_ACADEMY_GUIDES } from '../data/academy-track-4-soc.mjs';
import { renderPage, esc, breadcrumbJsonLd } from '../components/layout.mjs';

function buildArchSvg(guide) {
  const nodes = guide.diagramNodes || ['Source', 'Process', 'Target', 'Verify'];
  return `<svg viewBox="0 0 820 130" role="img" aria-label="${esc(guide.title)} architecture diagram" style="width:100%;height:auto;border:1px solid var(--border);border-radius:10px;background:var(--surface);margin:12px 0 20px;">
    <rect x="0" y="0" width="820" height="34" fill="#1a56db" opacity="0.1"/>
    <text x="18" y="22" font-family="Inter,sans-serif" font-size="12.5" font-weight="700" fill="currentColor">${esc(guide.title)} — Architecture Flow</text>
    <text x="802" y="22" text-anchor="end" font-family="JetBrains Mono,monospace" font-size="11" fill="#1a56db">migrate.techclick.in/academy</text>
    ${nodes
      .map((n, i) => {
        const x = 20 + i * 200;
        return `<rect x="${x}" y="52" width="174" height="54" rx="8" fill="#1a56db" fill-opacity="0.08" stroke="#1a56db" stroke-width="1.3"/>
      <text x="${x + 87}" y="75" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10.5" font-weight="700" fill="#1a56db">STAGE 0${i + 1}</text>
      <text x="${x + 87}" y="94" text-anchor="middle" font-family="Inter,sans-serif" font-size="12" font-weight="600" fill="currentColor">${esc(n)}</text>
      ${i < nodes.length - 1 ? `<line x1="${x + 174}" y1="79" x2="${x + 200}" y2="79" stroke="#1a56db" stroke-width="1.8"/><polygon points="${x + 194},74 ${x + 200},79 ${x + 194},84" fill="#1a56db"/>` : ''}`;
      })
      .join('')}
  </svg>`;
}

function buildInterviewQs(guide) {
  const t = guide.title;
  return [
    [`What is the primary operational goal of ${t}?`, guide.goal],
    ['Why should you always stage and validate in a lab before production cutover?', 'Lab validation catches missing drivers, syntax errors, routing/ACL drops, and parsing issues before touching live users.'],
    ['What prerequisites must be verified before starting the lab?', (guide.prereqs || []).join('; ') + '.'],
    ['What is the #1 common failure mode in this workflow and how do you fix it?', guide.errors && guide.errors[0] ? `${guide.errors[0][0]} — Fix: ${guide.errors[0][1]}` : 'Unverified dependencies or permissions; validate in pilot first.'],
    ['How do you verify success immediately after completing the steps?', (guide.verify || [])[0] || 'Run end-to-end health, log, and connectivity checks.'],
    ['Why is NTP / UTC time synchronization critical during migrations and SOC logging?', 'Accurate UTC timestamps prevent Kerberos auth failures and ensure SIEM correlation rules align across firewalls and servers.'],
    ['What belongs in a safe rollback plan?', 'Pre-agreed objective triggers (e.g., P1 outage > 20 min), untouched legacy system kept ready, and documented DNS/ARP revert commands.'],
    ['How do you minimise production downtime during cutover?', 'Pre-seed data or stage configs in parallel ahead of the change window, then run a short delta sync during cutover.'],
    ['How do you prevent credential leakage when documenting configs or playbooks?', 'Mask all passwords, PSKs, API keys, and hashes before sharing or archiving, and store real secrets only in an approved vault.'],
    ['What post-cutover checks should run at Day 7 and Day 30?', 'Review logs, alert false positives or policy hit-counts, resource utilisation/cost, backups, and update As-Built LLD documentation.'],
  ];
}

function buildMiniQuiz(guide) {
  return [
    { q: `1. What is the safest first step before executing ${guide.title} in production?`, opts: ['A. Delete the legacy system immediately', 'B. Capture backups, inventory & validate in an isolated lab', 'C. Disable all logging to speed up cutover'], ans: 'B' },
    { q: '2. Why should legacy systems stay powered off/unchanged for a short soak period after cutover?', opts: ['A. Fast, clean rollback if an unexpected P1 issue appears', 'B. To consume extra power', 'C. It is not needed'], ans: 'A' },
    { q: '3. How should passwords, PSKs, and API tokens be handled in migration documentation?', opts: ['A. Paste them in plain text in email', 'B. Commit them to public GitHub', 'C. Redact/mask in docs and keep real secrets in a vault'], ans: 'C' },
    { q: '4. Which time standard should all servers, firewalls, and SIEM nodes use?', opts: ['A. Manual local clock', 'B. NTP-synced UTC', 'C. Random offset per VM'], ans: 'B' },
    { q: '5. When is a migration or SOC deployment truly complete?', opts: ['A. After verification checks pass, soak review finishes, and LLD/SOP handover is delivered', 'B. Right after clicking Start', 'C. Before testing connectivity'], ans: 'A' },
  ];
}

export function buildAcademyHubPage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:34px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Student Learning Academy</span></nav>
      <span class="eyebrow">Free Hands-On Engineering Tracks · ${ALL_ACADEMY_GUIDES.length} Step-by-Step Guides</span>
      <h1>TechClick Migration &amp; SOC Learning Academy</h1>
      <div class="answer-first"><strong>Answer-First Summary:</strong> Free step-by-step lab guides for students, freshers, and practising engineers across 4 tracks — Server Migration, Firewall &amp; Network Migration, Cloud Migration, and SOC Tools Implementation — each with real commands, architecture diagrams, 10 interview questions, interactive 5-question quiz, and downloadable cheatsheet PDF.</div>
      <div class="btn-row">
        <a class="btn btn-primary" href="https://ai.techclick.in" target="_blank" rel="noopener">Join Live Training (ai.techclick.in) ↗</a>
        <a class="btn btn-secondary" href="https://soc.techclick.in" target="_blank" rel="noopener">SOC Alert Triage Simulator ↗</a>
        <a class="btn btn-secondary" href="https://support.techclick.in" target="_blank" rel="noopener">Get Lab Ticket Help ↗</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      ${TRACKS_META.map((tr) => {
        const items = ALL_ACADEMY_GUIDES.filter((g) => g.track === tr.id);
        return `<div id="${esc(tr.id)}" style="margin-bottom:44px;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:10px;">
            <h2>${esc(tr.name)}</h2>
            <span class="chip chip-accent">${items.length} Guides</span>
          </div>
          <p class="muted" style="margin-top:0;margin-bottom:18px;">${esc(tr.summary)}</p>
          <div class="grid-3">
            ${items
              .map(
                (g) => `<article class="card card-hover" style="display:flex;flex-direction:column;justify-content:space-between;">
                  <div>
                    <h3 style="font-size:16.5px;"><a href="/academy/${esc(g.slug)}/" style="color:inherit;">${esc(g.title)}</a></h3>
                    <p class="small muted">${esc(g.goal)}</p>
                  </div>
                  <div class="btn-row" style="margin-top:10px;">
                    <a class="btn btn-primary btn-sm" href="/academy/${esc(g.slug)}/">Start Lab Guide</a>
                    <a class="btn btn-secondary btn-sm" href="/academy-pdf/${esc(g.slug)}-cheatsheet.pdf" download>PDF</a>
                  </div>
                </article>`
              )
              .join('\n            ')}
          </div>
        </div>`;
      }).join('\n      ')}
    </div>
  </section>`;

  return renderPage({
    title: 'Free Migration & SOC Learning Academy | TechClick',
    description: `${ALL_ACADEMY_GUIDES.length} free step-by-step lab guides: Windows/Linux/AD server migration, firewall, cloud & SOC tools (Wazuh, Sentinel, TheHive, MISP).`,
    canonicalPath: '/academy/',
    activeNav: '/academy/',
    bodyHtml,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: 'TechClick Migration & SOC Implementation Academy',
        description: 'Free hands-on learning tracks covering Server Migration, Firewall Migration, Cloud Migration, and SOC Tools Implementation.',
        provider: { '@type': 'Organization', name: SITE.orgName, url: SITE.baseUrl },
        isAccessibleForFree: true,
      },
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Academy', href: '/academy/' },
      ]),
    ],
  });
}

export function buildAcademyGuidePage(guide) {
  const trackMeta = TRACKS_META.find((t) => t.id === guide.track) || TRACKS_META[0];
  const iqs = buildInterviewQs(guide);
  const quiz = buildMiniQuiz(guide);
  const isSoc = guide.track === 'soc-tools';

  const howToLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: guide.title,
    description: guide.description,
    step: guide.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.cmd })),
  };
  const learnLd = {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: guide.title,
    description: guide.description,
    educationalLevel: 'Beginner to Intermediate',
    isAccessibleForFree: true,
    provider: { '@type': 'Organization', name: SITE.orgName, url: SITE.baseUrl },
  };

  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><a href="/academy/">Academy</a><span>/</span><span>${esc(guide.title)}</span></nav>
      <span class="eyebrow">${esc(trackMeta.name)}</span>
      <h1>${esc(guide.title)}</h1>
      <div class="answer-first"><strong>Learning Goal:</strong> ${esc(guide.goal)} ${esc(guide.theory)}</div>
      <div class="btn-row">
        <a class="btn btn-primary btn-sm" href="/academy-pdf/${esc(guide.slug)}-cheatsheet.pdf" download>Download Cheatsheet PDF</a>
        <a class="btn btn-secondary btn-sm" href="https://ai.techclick.in" target="_blank" rel="noopener">Join Live Training ↗</a>
        <a class="btn btn-secondary btn-sm" href="https://support.techclick.in" target="_blank" rel="noopener">Need Lab Help? Ticket Desk ↗</a>
        ${isSoc ? '<a class="btn btn-secondary btn-sm" href="https://soc.techclick.in" target="_blank" rel="noopener">Practise in SOC Simulator ↗</a>' : ''}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap" style="max-width:960px;">
      <div class="grid-2" style="margin-bottom:24px;">
        <div class="card">
          <h3>Prerequisites</h3>
          <ul class="small muted" style="padding-left:18px;margin:0;">${guide.prereqs.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <h3>Theory in Simple Words</h3>
          <p class="small muted" style="margin:0;">${esc(guide.theory)}</p>
        </div>
      </div>

      ${isSoc && guide.sizing ? `<div class="card" style="margin-bottom:24px;">
        <h3>Home-Lab Hardware / VM Sizing</h3>
        <div class="stat-grid" style="margin-bottom:0;">
          <div class="stat-box"><div class="stat-val" style="font-size:17px;">${esc(guide.sizing.cpu)}</div><div class="stat-lbl">CPU</div></div>
          <div class="stat-box"><div class="stat-val" style="font-size:17px;">${esc(guide.sizing.ram)}</div><div class="stat-lbl">Memory</div></div>
          <div class="stat-box"><div class="stat-val" style="font-size:17px;">${esc(guide.sizing.disk)}</div><div class="stat-lbl">Storage</div></div>
          <div class="stat-box"><div class="stat-val" style="font-size:17px;">${esc(guide.sizing.os)}</div><div class="stat-lbl">OS / Platform</div></div>
        </div>
      </div>` : ''}

      <h2>Architecture &amp; Integration Diagram</h2>
      ${buildArchSvg(guide)}

      <h2>Numbered Lab Steps &amp; Commands</h2>
      ${guide.steps
        .map(
          (st, idx) => `<div class="card" style="margin-bottom:14px;">
            <h3>Step ${idx + 1}: ${esc(st.title)}</h3>
            <pre class="code-viewer" style="max-height:200px;margin:8px 0;">${esc(st.cmd)}</pre>
            <div class="small muted" style="border:1px dashed var(--border-strong);border-radius:6px;padding:8px 12px;">
              <strong>Screenshot Checkpoint ${idx + 1}:</strong> Capture terminal/console output confirming Step ${idx + 1} completed with zero errors for your lab portfolio.
            </div>
          </div>`
        )
        .join('\n      ')}

      ${isSoc && guide.sampleAlert ? `<div class="callout callout-warn" style="margin:20px 0;">
        <strong>Sample Alert Walkthrough:</strong> ${esc(guide.sampleAlert)}
      </div>` : ''}

      <div class="grid-2" style="margin:24px 0;">
        <div class="card">
          <h3>Verification Steps</h3>
          <ul class="small muted" style="padding-left:18px;margin:0;">${guide.verify.map((v) => `<li style="margin-bottom:6px;">${esc(v)}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <h3>Common Errors &amp; Fixes</h3>
          <ul class="small muted" style="padding-left:18px;margin:0;">${guide.errors.map(([e, f]) => `<li style="margin-bottom:6px;"><strong>${esc(e)}:</strong> ${esc(f)}</li>`).join('')}</ul>
        </div>
      </div>

      <h2>10 Interview Questions &amp; Answers</h2>
      <div style="margin-bottom:28px;">
        ${iqs.map(([q, a], i) => `<details class="faq-item"><summary>${i + 1}. ${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n        ')}
      </div>

      <h2>5-Question Mini-Quiz (Check Your Knowledge)</h2>
      <div class="quiz-box">
        ${quiz
          .map(
            (item, qi) => `<div data-q-ans="${item.ans}" style="margin-bottom:14px;">
              <p style="font-weight:600;margin:0 0 6px;">${esc(item.q)}</p>
              ${item.opts
                .map((opt) => {
                  const val = opt.slice(0, 1);
                  return `<label class="quiz-opt"><input type="radio" name="q_${qi}" value="${val}" style="width:auto;margin-right:8px;">${esc(opt)}</label>`;
                })
                .join('')}
            </div>`
          )
          .join('\n        ')}
        <button type="button" class="btn btn-primary btn-sm" data-quiz-grade>Check Quiz Score</button>
        <div class="callout callout-ok" data-quiz-result style="display:none;margin-top:12px;"></div>
      </div>

      <div class="card" style="margin-top:24px;">
        <h3>Next Steps: Live Mentorship or Enterprise Implementation</h3>
        <p class="small muted">Want live instructor-led labs, resume projects, or enterprise L3 implementation for your organisation?</p>
        <div class="btn-row">
          <a class="btn btn-primary" href="https://ai.techclick.in" target="_blank" rel="noopener">Join Live Training (ai.techclick.in) ↗</a>
          <a class="btn btn-secondary" href="https://support.techclick.in" target="_blank" rel="noopener">Ticket Help (support.techclick.in) ↗</a>
          ${isSoc && guide.serviceSlug ? `<a class="btn btn-secondary" href="https://services.techclick.in/soc-implementation/${esc(guide.serviceSlug)}/" target="_blank" rel="noopener">Enterprise SOC Service ↗</a>` : '<a class="btn btn-secondary" href="https://services.techclick.in/cloud-migration/" target="_blank" rel="noopener">Enterprise Migration Desk ↗</a>'}
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: guide.seoTitle,
    description: guide.description,
    canonicalPath: `/academy/${guide.slug}/`,
    activeNav: '/academy/',
    bodyHtml,
    jsonLd: [
      learnLd,
      howToLd,
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Academy', href: '/academy/' },
        { label: guide.title, href: `/academy/${guide.slug}/` },
      ]),
    ],
    extraScripts: ['/assets/quiz.js'],
  });
}
