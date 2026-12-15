// Static SEO Migration Guides Hub (/guides/) + 12 Pair Pages (/guides/<slug>/)
import { SITE } from '../data/site.mjs';
import { GUIDES } from '../data/guides.mjs';
import { renderPage, esc, breadcrumbJsonLd, faqJsonLd } from '../components/layout.mjs';

function buildConceptMapSvg(guide) {
  const rows = guide.terminology.slice(0, 5);
  const h = 110 + rows.length * 46;
  return `<svg viewBox="0 0 820 ${h}" role="img" aria-label="${esc(guide.srcName)} to ${esc(guide.tgtName)} concept map" style="width:100%;height:auto;border:1px solid var(--border);border-radius:10px;background:var(--surface);">
    <rect x="0" y="0" width="820" height="52" fill="#1a56db" opacity="0.12"/>
    <text x="24" y="32" font-family="Inter,sans-serif" font-size="15" font-weight="700" fill="currentColor">${esc(guide.srcName)} &rarr; ${esc(guide.tgtName)} Concept Map</text>
    <text x="796" y="32" text-anchor="end" font-family="Inter,sans-serif" font-size="12" font-weight="600" fill="#1a56db">migrate.techclick.in</text>
    <text x="40" y="80" font-family="Inter,sans-serif" font-size="12" font-weight="700" fill="#64748b">SOURCE CONSTRUCT (${esc(guide.srcName.toUpperCase())})</text>
    <text x="455" y="80" font-family="Inter,sans-serif" font-size="12" font-weight="700" fill="#64748b">TARGET CONSTRUCT (${esc(guide.tgtName.toUpperCase())})</text>
    ${rows
      .map((r, i) => {
        const y = 96 + i * 46;
        return `
      <rect x="24" y="${y}" width="340" height="34" rx="6" fill="none" stroke="#94a3b8" stroke-width="1.2"/>
      <text x="36" y="${y + 21}" font-family="JetBrains Mono,monospace" font-size="11.5" fill="currentColor">${esc(r[0])}</text>
      <line x1="364" y1="${y + 17}" x2="438" y2="${y + 17}" stroke="#1a56db" stroke-width="2"/>
      <polygon points="438,${y + 12} 448,${y + 17} 438,${y + 22}" fill="#1a56db"/>
      <rect x="452" y="${y}" width="344" height="34" rx="6" fill="#1a56db" fill-opacity="0.08" stroke="#1a56db" stroke-width="1.2"/>
      <text x="464" y="${y + 21}" font-family="JetBrains Mono,monospace" font-size="11.5" fill="currentColor">${esc(r[1])}</text>`;
      })
      .join('')}
  </svg>`;
}

export function buildGuidesHubPage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Migration Guides</span></nav>
      <div class="section-head" style="margin-bottom:0;">
        <span class="eyebrow">${GUIDES.length} Vendor &amp; Cloud Migration Playbooks</span>
        <h1>Firewall &amp; Cloud Migration Guides</h1>
        <p class="lead" style="margin-bottom:0;">Answer-first migration playbooks with feature matrices, terminology concept maps, common pitfalls, step-by-step runbooks, and free downloadable checklist PDFs.</p>
      </div>
    </div>
  </section>
  <section class="section">
    <div class="wrap">
      <div class="grid-3">
        ${GUIDES.map(
          (g) => `<article class="card card-hover" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <span class="chip chip-accent" style="margin-bottom:10px;">${esc(g.srcName)} &rarr; ${esc(g.tgtName)}</span>
              <h3><a href="/guides/${esc(g.slug)}/" style="color:inherit;">${esc(g.title)}</a></h3>
              <p class="small muted">${esc(g.summary)}</p>
            </div>
            <div class="btn-row" style="margin-top:12px;">
              <a class="btn btn-primary btn-sm" href="/guides/${esc(g.slug)}/">Read Guide</a>
              <a class="btn btn-secondary btn-sm" href="${esc(g.converterPath || `/converter/?source=${g.srcId}&target=${g.tgtId}`)}">Convert</a>
            </div>
          </article>`
        ).join('\n        ')}
      </div>
    </div>
  </section>`;

  return renderPage({
    title: `Firewall & Cloud Migration Guides (${GUIDES.length} Pairs) | TechClick`,
    description: `Step-by-step migration guides (${GUIDES.length} pairs) for ASA, Check Point, FortiGate, Palo Alto, Juniper SRX, Sophos, pfSense, AWS, Azure, GCP & OCI.`,
    canonicalPath: '/guides/',
    activeNav: '/guides/',
    bodyHtml,
    jsonLd: [
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Migration Guides', href: '/guides/' },
      ]),
    ],
  });
}

export function buildGuideDetailPage(guide) {
  const howToJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: guide.title,
    description: guide.description,
    step: guide.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })),
  };

  const related = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);

  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs">
        <a href="/">Home</a><span>/</span><a href="/guides/">Migration Guides</a><span>/</span><span>${esc(guide.title)}</span>
      </nav>

      <span class="eyebrow">${esc(guide.srcName)} &rarr; ${esc(guide.tgtName)}</span>
      <h1>${esc(guide.title)}</h1>
      <div class="answer-first">
        <strong>Answer-First Summary:</strong> ${esc(guide.summary)}
      </div>

      <div class="btn-row" style="margin:14px 0 0;">
        <a class="btn btn-primary" href="${esc(guide.converterPath || `/converter/?source=${guide.srcId}&target=${guide.tgtId}`)}">Try the Converter (${esc(guide.srcName)} &rarr; ${esc(guide.tgtName)})</a>
        <a class="btn btn-secondary" href="/guides-pdf/${esc(guide.slug)}-checklist.pdf" download>Download Free Checklist PDF</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <h2>Source &rarr; Target Concept Map Infographic</h2>
      <div style="margin-bottom:28px;">
        ${buildConceptMapSvg(guide)}
      </div>

      <h2>Feature Mapping Coverage</h2>
      <div class="table-wrap" style="margin-bottom:28px;">
        <table>
          <thead><tr><th>Feature Area</th><th>Automated Coverage</th><th>Migration Notes</th></tr></thead>
          <tbody>
            ${guide.features
              .map(([feat, cov, note]) => {
                const cls = cov === 'Full' ? 'chip-ok' : cov === 'Partial' ? 'chip-warn' : 'chip-err';
                return `<tr><td><strong>${esc(feat)}</strong></td><td><span class="chip ${cls}">${esc(cov)}</span></td><td>${esc(note)}</td></tr>`;
              })
              .join('\n            ')}
          </tbody>
        </table>
      </div>

      <h2>Terminology Mapping (${esc(guide.srcName)} vs ${esc(guide.tgtName)})</h2>
      <div class="table-wrap" style="margin-bottom:28px;">
        <table>
          <thead><tr><th>${esc(guide.srcName)}</th><th>${esc(guide.tgtName)}</th><th>Engineering Note</th></tr></thead>
          <tbody>
            ${guide.terminology
              .map(([a, b, c]) => `<tr><td><code>${esc(a)}</code></td><td><code>${esc(b)}</code></td><td>${esc(c)}</td></tr>`)
              .join('\n            ')}
          </tbody>
        </table>
      </div>

      <div class="grid-2" style="margin-bottom:28px;">
        <div class="card">
          <h2>Common Migration Pitfalls</h2>
          <ul style="padding-left:18px;margin:0;color:var(--text-2);">
            ${guide.pitfalls.map((p) => `<li style="margin-bottom:8px;">${esc(p)}</li>`).join('\n            ')}
          </ul>
        </div>
        <div class="card">
          <h2>Step-by-Step Migration Workflow</h2>
          <ol style="padding-left:18px;margin:0;color:var(--text-2);">
            ${guide.steps.map((s) => `<li style="margin-bottom:8px;">${esc(s)}</li>`).join('\n            ')}
          </ol>
        </div>
      </div>

      <h2>Frequently Asked Questions</h2>
      <div style="margin-bottom:28px;">
        ${guide.faqs.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n        ')}
      </div>

      <div class="card" style="margin-bottom:28px;">
        <h3>Ready to Migrate ${esc(guide.srcName)} to ${esc(guide.tgtName)}?</h3>
        <p class="muted small">${esc(SITE.draftDisclaimer)} Need our practising L3 engineers to review your rules, test in lab, and run the cutover?</p>
        <div class="btn-row">
          <a class="btn btn-primary" href="/converter/?source=${esc(guide.srcId)}&amp;target=${esc(guide.tgtId)}">Launch Converter</a>
          <a class="btn btn-secondary" href="/expert-migration/">Request Expert-Assisted Migration</a>
          <a class="btn btn-secondary" href="${esc(guide.servicesHref)}" target="_blank" rel="noopener">View Enterprise Runbook on services.techclick.in</a>
        </div>
      </div>

      <h3>Related Migration Guides</h3>
      <div class="grid-3">
        ${related
          .map(
            (r) => `<a class="card card-hover" href="/guides/${esc(r.slug)}/" style="text-decoration:none;color:inherit;">
              <strong>${esc(r.title)}</strong>
              <p class="small muted" style="margin:6px 0 0;">${esc(r.srcName)} &rarr; ${esc(r.tgtName)}</p>
            </a>`
          )
          .join('\n        ')}
      </div>
    </div>
  </section>`;

  return renderPage({
    title: guide.seoTitle,
    description: guide.description,
    canonicalPath: `/guides/${guide.slug}/`,
    activeNav: '/guides/',
    bodyHtml,
    jsonLd: [
      howToJsonLd,
      faqJsonLd(guide.faqs),
      breadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Migration Guides', href: '/guides/' },
        { label: guide.title, href: `/guides/${guide.slug}/` },
      ]),
    ],
  });
}
