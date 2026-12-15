// Static Site QA tests: validates HTML routes, JSON-LD, SEO title/meta lengths, internal links, CSP & PDFs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '..', 'dist');

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

test('All built HTML pages have valid JSON-LD, <=60 char title, <=160 char meta description, official logo & footer', () => {
  const htmlFiles = walkHtml(DIST);
  assert.ok(htmlFiles.length >= 25, `Expected >=25 HTML pages, found ${htmlFiles.length}`);

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(DIST, file);

    // Title check
    const tm = html.match(/<title>([^<]+)<\/title>/i);
    assert.ok(tm, `${rel}: missing <title>`);
    assert.ok(tm[1].length <= 60, `${rel}: title too long (${tm[1].length} chars): ${tm[1]}`);

    // Meta description check
    const dm = html.match(/<meta name="description" content="([^"]+)"/i);
    assert.ok(dm, `${rel}: missing meta description`);
    assert.ok(dm[1].length <= 155, `${rel}: meta description too long (${dm[1].length} chars)`);

    // Official logo + TechClick footer
    assert.ok(html.includes('/img/techclick_logo.png'), `${rel}: missing official techclick_logo.png`);
    assert.ok(html.includes('TechClick Infosec Private Limited'), `${rel}: missing TechClick footer`);
    assert.ok(html.includes('+91 92772 29456'), `${rel}: missing TechClick contact phone`);

    // JSON-LD validity
    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
    assert.ok(ldMatches.length >= 1, `${rel}: missing JSON-LD`);
    for (const m of ldMatches) {
      assert.doesNotThrow(() => JSON.parse(m[1]), `${rel}: invalid JSON-LD`);
    }

    // Internal link check
    const hrefs = [...html.matchAll(/href="(\/[^"#?]*)"/g)].map((m) => m[1]);
    for (const h of hrefs) {
      if (h === '/') continue;
      const candidate = h.endsWith('/') ? path.join(DIST, h, 'index.html') : path.join(DIST, h);
      assert.ok(fs.existsSync(candidate), `${rel}: broken internal link "${h}" -> ${candidate}`);
    }
  }
});

test('Converter page has ZERO third-party script tags and strict CSP in _headers', () => {
  const convHtml = fs.readFileSync(path.join(DIST, 'converter', 'index.html'), 'utf8');
  const scriptSrcs = [...convHtml.matchAll(/<script[^>]+src="([^"]+)"/gi)].map((m) => m[1]);
  for (const s of scriptSrcs) {
    assert.ok(s.startsWith('/'), `Third-party script forbidden on /converter/: ${s}`);
  }
  const headers = fs.readFileSync(path.join(DIST, '_headers'), 'utf8');
  assert.ok(headers.includes("/converter/*"), '_headers must have /converter/* CSP block');
  assert.ok(headers.includes("script-src 'self'"), '_headers must restrict script-src to self');
});

test('sitemap.xml, robots.txt, llms.txt, llms-full.txt, 18 guide PDFs & 33 academy PDFs exist in dist/', () => {
  for (const f of ['sitemap.xml', 'robots.txt', 'llms.txt', 'llms-full.txt']) {
    assert.ok(fs.existsSync(path.join(DIST, f)), `Missing ${f} in dist/`);
  }
  const guidePdfs = fs.readdirSync(path.join(DIST, 'guides-pdf')).filter((f) => f.endsWith('.pdf'));
  assert.equal(guidePdfs.length, 18, `Expected 18 guide checklist PDFs, found ${guidePdfs.length}`);
  const acadPdfs = fs.readdirSync(path.join(DIST, 'academy-pdf')).filter((f) => f.endsWith('.pdf'));
  assert.equal(acadPdfs.length, 33, `Expected 33 academy cheatsheet PDFs, found ${acadPdfs.length}`);
});

test('Login & Profile pages use valid auth.techclick.in SSO/OAuth endpoints with zero /signup 404 links', () => {
  const loginHtml = fs.readFileSync(path.join(DIST, 'login', 'index.html'), 'utf8');
  const profileHtml = fs.readFileSync(path.join(DIST, 'profile', 'index.html'), 'utf8');
  assert.ok(!loginHtml.includes('auth.techclick.in/signup'), '/login/ must not link to 404 auth.techclick.in/signup');
  assert.ok(!profileHtml.includes('auth.techclick.in/signup'), '/profile/ must not link to 404 auth.techclick.in/signup');
  assert.ok(loginHtml.includes('https://auth.techclick.in/login?next='), '/login/ missing TechClick SSO link');
  assert.ok(loginHtml.includes('https://auth.techclick.in/api/login/google/start?next='), '/login/ missing Google OAuth link');
  assert.ok(loginHtml.includes('https://auth.techclick.in/api/login/microsoft/start?next='), '/login/ missing Microsoft OAuth link');
});
