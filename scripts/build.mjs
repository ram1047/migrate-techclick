// Static Site Generator for migrate.techclick.in — TechClick Firewall Migration Studio
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, SOURCES, TARGETS } from '../src/data/site.mjs';
import { GUIDES } from '../src/data/guides.mjs';
import { BLOG_POSTS } from '../src/data/blog.mjs';
import { ALL_ACADEMY_GUIDES } from '../src/data/academy-track-4-soc.mjs';
import { buildHomePage } from '../src/pages/home.mjs';
import { buildConverterPage } from '../src/pages/converter.mjs';
import { buildCloudConverterPage } from '../src/pages/cloud-converter.mjs';
import { buildGuidesHubPage, buildGuideDetailPage } from '../src/pages/guides.mjs';
import { buildAcademyHubPage, buildAcademyGuidePage } from '../src/pages/academy.mjs';
import {
  buildExpertMigrationPage,
  buildSupportedFeaturesPage,
  buildPrivacyPage,
  buildSecurityPage,
  buildBlogIndexPage,
  buildBlogPostPage,
  buildNotFoundPage,
} from '../src/pages/other-pages.mjs';
import { buildLoginPage, buildProfilePage } from '../src/pages/account.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC = path.join(ROOT, 'public');

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function writeRoute(routePath, html) {
  const clean = routePath.replace(/^\/+/, '');
  const outFile = clean.endsWith('.html') ? path.join(DIST, clean) : path.join(DIST, clean, 'index.html');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, 'utf8');
}

// 1. Clean dist & copy public assets
fs.rmSync(DIST, { recursive: true, force: true });
copyDir(PUBLIC, DIST);

// 2. Copy CSS, client JS, and the ESM converter engine for the Web Worker
const assetsDir = path.join(DIST, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'src', 'styles', 'design-system.css'), path.join(assetsDir, 'design-system.css'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'theme-init.js'), path.join(assetsDir, 'theme-init.js'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'app.js'), path.join(assetsDir, 'app.js'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'converter-ui.js'), path.join(assetsDir, 'converter-ui.js'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'cloud-converter-ui.js'), path.join(assetsDir, 'cloud-converter-ui.js'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'network-hero-bg.js'), path.join(assetsDir, 'network-hero-bg.js'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'quiz.js'), path.join(assetsDir, 'quiz.js'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'profile-ui.js'), path.join(assetsDir, 'profile-ui.js'));
fs.copyFileSync(path.join(ROOT, 'src', 'client', 'chatbot.js'), path.join(assetsDir, 'chatbot.js'));
copyDir(path.join(ROOT, 'src', 'engine'), path.join(assetsDir, 'engine'));

// 3. Build all HTML routes
const builtRoutes = [];
const register = (route, html, indexable = true) => {
  writeRoute(route, html);
  if (indexable) builtRoutes.push(route);
};

register('/', buildHomePage());
register('/converter/', buildConverterPage());
register('/cloud-converter/', buildCloudConverterPage());
register('/guides/', buildGuidesHubPage());
for (const g of GUIDES) {
  register(`/guides/${g.slug}/`, buildGuideDetailPage(g));
}
register('/academy/', buildAcademyHubPage());
for (const a of ALL_ACADEMY_GUIDES) {
  register(`/academy/${a.slug}/`, buildAcademyGuidePage(a));
}
register('/supported-features/', buildSupportedFeaturesPage());
register('/expert-migration/', buildExpertMigrationPage());
register('/security/', buildSecurityPage());
register('/privacy/', buildPrivacyPage());
register('/blog/', buildBlogIndexPage());
for (const post of BLOG_POSTS) {
  register(`/blog/${post.slug}/`, buildBlogPostPage(post));
}
register('/login/', buildLoginPage(), false);
register('/profile/', buildProfilePage(), false);
register('/404.html', buildNotFoundPage(), false);

// 4. Generate SEO-ready sitemap.xml (with priority & changefreq + checklist PDFs), robots.txt, IndexNow key, and llms.txt
const today = new Date().toISOString().slice(0, 10);
const priorityFor = (r) => {
  if (r === '/' || r === '/converter/' || r === '/cloud-converter/') return { freq: 'weekly', prio: '1.0' };
  if (r === '/guides/' || r === '/academy/' || r === '/expert-migration/' || r === '/supported-features/') return { freq: 'weekly', prio: '0.9' };
  if (r.startsWith('/guides/') || r.startsWith('/academy/')) return { freq: 'monthly', prio: '0.85' };
  if (r === '/blog/' || r.startsWith('/blog/')) return { freq: 'monthly', prio: '0.8' };
  return { freq: 'monthly', prio: '0.6' };
};

const pdfUrls = [
  ...GUIDES.map((g) => ({ loc: `${SITE.baseUrl}/guides-pdf/${g.slug}-checklist.pdf`, freq: 'monthly', prio: '0.7' })),
  ...ALL_ACADEMY_GUIDES.map((a) => ({ loc: `${SITE.baseUrl}/academy-pdf/${a.slug}-cheatsheet.pdf`, freq: 'monthly', prio: '0.65' })),
];

const allSitemapEntries = [
  ...builtRoutes.map((r) => ({ loc: `${SITE.baseUrl}${r}`, ...priorityFor(r) })),
  ...pdfUrls,
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allSitemapEntries
  .map(
    (e) =>
      `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${e.freq}</changefreq>\n    <priority>${e.prio}</priority>\n  </url>`
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemap, 'utf8');

const INDEXNOW_KEY = '7c4e9a21f5b84d03a6e19c3f8b2d5047';
fs.writeFileSync(path.join(DIST, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY, 'utf8');

const robots = `User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

Sitemap: ${SITE.baseUrl}/sitemap.xml
`;
fs.writeFileSync(path.join(DIST, 'robots.txt'), robots, 'utf8');

const llmsTxt = `# ${SITE.name} (${SITE.baseUrl})
> 100% browser-based firewall configuration converter, security rule analyzer, and 7-phase migration guide generator by ${SITE.orgName} (CIN ${SITE.cin}).
> Privacy Guarantee: ${SITE.privacyBanner} All parsing, secret masking, and PDF generation run locally in a browser Web Worker.
> Contact: WhatsApp ${SITE.contact.whatsappDisplay} | Email: ${SITE.contact.email} | Enterprise Services: ${SITE.contact.servicesUrl}

## Core Tools & Pages
- [Home](${SITE.baseUrl}/): Overview, quick-paste converter launcher, supported platforms, and FAQ.
- [Firewall Config Converter](${SITE.baseUrl}/converter/): Interactive browser-side converter supporting 9 sources x 7 targets with interface mapping, secret masking, security findings, side-by-side diff, 7-phase runbook, and local PDF report.
- [Cloud Firewall & Security Group Converter](${SITE.baseUrl}/cloud-converter/): Browser-side converter from on-prem firewalls or AWS SG / Azure NSG / GCP / OCI JSON into AWS, Azure, GCP & OCI Terraform/Bicep/Suricata.
- [Student Learning Academy](${SITE.baseUrl}/academy/): ${ALL_ACADEMY_GUIDES.length} free step-by-step lab guides across Server Migration, Firewall Migration, Cloud Migration & SOC Tools Implementation.
- [Supported Features Matrix](${SITE.baseUrl}/supported-features/): 9x7 source-to-target matrix and Full/Partial/Manual feature coverage.
- [Expert-Assisted Migration](${SITE.baseUrl}/expert-migration/): Remote L3 engineering support for rulebase assessment, conversion review, lab validation, HA staging, and cutover.
- [Browser Security & DevTools Verification](${SITE.baseUrl}/security/) · [Privacy](${SITE.baseUrl}/privacy/): Zero-upload Web Worker processing, automatic secret redaction, and strict CSP.

## Supported Sources (9 Firewalls + 4 Cloud JSONs)
${SOURCES.map((s) => `- ${s.name} (${s.formats})`).join('\n')}
- AWS Security Group / NACL JSON, Azure NSG JSON/ARM, GCP VPC Firewall JSON, OCI Security List / NSG JSON

## Supported Targets (7 Firewalls + 5 Cloud IaC Targets)
${TARGETS.map((t) => `- ${t.name}`).join('\n')}
- AWS SG + NACL (Terraform), AWS Network Firewall (Suricata + Terraform), Azure NSG + Firewall Policy (Terraform + Bicep), GCP VPC Firewall / Cloud NGFW (Terraform), OCI Security Lists / NSG (Terraform)

## Firewall & Cloud Migration Guides (${GUIDES.length} Pairs + Free Checklist PDFs)
${GUIDES.map((g) => `- [${g.title}](${SITE.baseUrl}/guides/${g.slug}/): ${g.description}`).join('\n')}

## Student Learning Academy (${ALL_ACADEMY_GUIDES.length} Lab Guides + Cheatsheet PDFs)
${ALL_ACADEMY_GUIDES.map((a) => `- [${a.title}](${SITE.baseUrl}/academy/${a.slug}/): ${a.description}`).join('\n')}

## Engineering Blog (${BLOG_POSTS.length} Articles)
${BLOG_POSTS.map((p) => `- [${p.title}](${SITE.baseUrl}/blog/${p.slug}/): ${p.description}`).join('\n')}
`;
fs.writeFileSync(path.join(DIST, 'llms.txt'), llmsTxt, 'utf8');
fs.writeFileSync(path.join(DIST, 'llms-full.txt'), llmsTxt + '\n## Cross-Linked TechClick Ecosystem\n- https://services.techclick.in/cloud-migration/\n- https://services.techclick.in/soc-implementation/\n- https://soc.techclick.in/\n- https://simulator.techclick.in/\n- https://ai.techclick.in/\n- https://support.techclick.in/\n', 'utf8');

console.log(`Built ${builtRoutes.length} indexable routes (${GUIDES.length} guides, ${ALL_ACADEMY_GUIDES.length} academy guides, ${BLOG_POSTS.length} blog posts) + 404.html + sitemap.xml (${allSitemapEntries.length} URLs) + robots.txt + llms.txt + llms-full.txt into dist/`);
