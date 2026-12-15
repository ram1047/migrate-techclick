// Shared HTML layout for migrate.techclick.in
import { SITE, orgJsonLd, whatsappUrl, mailtoUrl } from '../data/site.mjs';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: item.href.startsWith('http') ? item.href : `${SITE.baseUrl}${item.href}`,
    })),
  };
}

export function faqJsonLd(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function renderPage({
  title,
  description,
  canonicalPath = '/',
  activeNav = '/',
  bodyHtml,
  jsonLd = [],
  extraScripts = [],
  ogImage = SITE.ogImage,
  noindex = false,
  strictConverterCsp = false,
}) {
  const canonicalUrl = `${SITE.baseUrl}${canonicalPath}`;
  const fullOg = ogImage.startsWith('http') ? ogImage : `${SITE.baseUrl}${ogImage}`;
  const schemas = [orgJsonLd(), ...jsonLd];

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${strictConverterCsp ? `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; base-uri 'self'; object-src 'none';">` : ''}
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  ${noindex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow">'}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(SITE.name)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:image" content="${esc(fullOg)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(fullOg)}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/favicon-32x32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="/assets/design-system.css?v=20261215c">
  <script src="/assets/theme-init.js?v=20261215c"></script>
  ${schemas.map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n  ')}
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>

  <div class="privacy-strip" role="region" aria-label="Privacy guarantee">
    <div class="wrap privacy-strip-inner">
      <span class="privacy-strip-msg"><span class="privacy-dot" aria-hidden="true"></span>${esc(SITE.privacyBanner)} 100% browser-side parsing &amp; automatic secret masking.</span>
      <a href="/privacy/" style="color:inherit;text-decoration:underline;">How privacy works</a>
    </div>
  </div>

  <header class="app-bar">
    <div class="wrap app-bar-inner">
      <a class="brand-text-link" href="/">
        <span>Firewall Migration Studio</span>
        <span class="brand-badge">Client-Side</span>
      </a>

      <nav class="main-nav" aria-label="Primary navigation">
        ${SITE.nav
          .map(
            (n) =>
              `<a href="${esc(n.href)}"${activeNav === n.href ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`
          )
          .join('\n        ')}
      </nav>

      <div class="app-bar-right">
        <div id="tc-auth-slot" class="auth-slot">
          <a class="btn btn-secondary btn-sm" href="/login/">Login</a>
        </div>
        <button id="theme-toggle" class="icon-btn" type="button" aria-label="Toggle light or dark theme" title="Toggle light/dark theme">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>
        </button>
        <button id="mobile-menu-btn" class="icon-btn mobile-menu-btn" type="button" aria-label="Open menu" aria-expanded="false">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <a class="brand-logo-wrap" href="https://services.techclick.in" target="_blank" rel="noopener" aria-label="TechClick Infosec">
          <img src="${SITE.logoPath}" alt="${esc(SITE.logoAlt)}" width="92" height="30">
        </a>
      </div>
    </div>
    <div id="mobile-drawer" class="mobile-drawer" aria-label="Mobile navigation">
      ${SITE.nav.map((n) => `<a href="${esc(n.href)}">${esc(n.label)}</a>`).join('\n      ')}
      <a href="/login/">Login / My Profile</a>
    </div>
  </header>

  <main id="main-content">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-grid">
        <div class="footer-col">
          <div style="margin-bottom:10px;">
            <span class="brand-logo-wrap"><img src="${SITE.logoPath}" alt="${esc(SITE.logoAlt)}" width="92" height="30" loading="lazy"></span>
          </div>
          <p style="margin:0 0 8px;"><strong>${esc(SITE.orgName)}</strong><br>CIN: ${esc(SITE.cin)} · ${esc(SITE.location)}</p>
          <p style="margin:0 0 8px;">
            WhatsApp: <a href="${esc(whatsappUrl())}" target="_blank" rel="noopener">${esc(SITE.contact.whatsappDisplay)}</a><br>
            Email: <a href="${esc(mailtoUrl())}">${esc(SITE.contact.email)}</a>
          </p>
          <p class="small muted" style="margin:0;">${esc(SITE.draftDisclaimer)}</p>
        </div>

        <div class="footer-col">
          <h4>Migration Studio</h4>
          <ul>
            <li><a href="/converter/">Firewall Config Converter</a></li>
            <li><a href="/cloud-converter/">Cloud Firewall Converter</a></li>
            <li><a href="/guides/">Migration Guides</a></li>
            <li><a href="/academy/">Student Learning Academy</a></li>
            <li><a href="/supported-features/">Supported Features Matrix</a></li>
            <li><a href="/expert-migration/">Expert-Assisted Migration</a></li>
            <li><a href="/blog/">Migration Engineering Blog</a></li>
            <li><a href="/security/">Browser Security &amp; CSP</a> · <a href="/privacy/">Privacy</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h4>Firewall Services</h4>
          <ul>
            ${SITE.servicesLinks
              .map((l) => `<li><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`)
              .join('\n            ')}
          </ul>
        </div>

        <div class="footer-col">
          <h4>TechClick Ecosystem</h4>
          <ul>
            ${SITE.sisterSites
              .map((s) => `<li><a href="${esc(s.href)}" target="_blank" rel="noopener">${esc(s.label)} — ${esc(s.name)}</a></li>`)
              .join('\n            ')}
            <li><a href="/sitemap.xml">sitemap.xml</a> · <a href="/llms.txt">llms.txt</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <span>&copy; ${SITE.year} ${esc(SITE.orgName)}. Updated ${esc(SITE.updatedDate)}. All rights reserved.</span>
        <span>${esc(SITE.privacyBanner)}</span>
      </div>
    </div>
  </footer>

  <script src="/assets/app.js?v=20261215c" defer></script>
  <script src="/assets/chatbot.js?v=20261215c" defer></script>
  ${extraScripts.map((s) => `<script src="${esc(s)}" defer></script>`).join('\n  ')}
</body>
</html>`;
}
