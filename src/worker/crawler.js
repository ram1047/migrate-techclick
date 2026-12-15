// Cross-TechClick Knowledge Base Crawler for migrate.techclick.in Chatbot
// Crawls migrate.techclick.in + all TechClick ecosystem llms.txt / public pages into D1 migrate_kb_chunks.

export const TECHCLICK_CRAWL_TARGETS = [
  { site: 'migrate.techclick.in', url: 'https://migrate.techclick.in/llms-full.txt', category: 'firewall-migration', type: 'llms' },
  { site: 'migrate.techclick.in', url: 'https://migrate.techclick.in/llms.txt', category: 'firewall-migration', type: 'llms' },
  { site: 'techclick.in', url: 'https://techclick.in/llms.txt', category: 'techclick-main', type: 'llms' },
  { site: 'ai.techclick.in', url: 'https://ai.techclick.in/llms.txt', category: 'courses-blogs', type: 'llms' },
  { site: 'services.techclick.in', url: 'https://services.techclick.in/llms.txt', category: 'enterprise-services', type: 'llms' },
  { site: 'simulator.techclick.in', url: 'https://simulator.techclick.in/llms.txt', category: 'hands-on-labs', type: 'llms' },
  { site: 'soc.techclick.in', url: 'https://soc.techclick.in/llms.txt', category: 'soc-training', type: 'llms' },
  { site: 'exam.techclick.in', url: 'https://exam.techclick.in/llms.txt', category: 'certification-exams', type: 'llms' },
  { site: 'cissp.techclick.in', url: 'https://cissp.techclick.in/llms.txt', category: 'cissp-prep', type: 'llms' },
  { site: 'lab.techclick.in', url: 'https://lab.techclick.in/llms.txt', category: 'cyber-labs', type: 'llms' },
  { site: 'support.techclick.in', url: 'https://support.techclick.in/llms.txt', category: 'support', type: 'llms' },
  { site: 'techclick.in', url: 'https://techclick.in/', category: 'techclick-main', type: 'html' },
  { site: 'services.techclick.in', url: 'https://services.techclick.in/', category: 'enterprise-services', type: 'html' },
  { site: 'ai.techclick.in', url: 'https://ai.techclick.in/', category: 'courses-blogs', type: 'html' },
];

export const BUILTIN_SEED_CHUNKS = [
  {
    id: 'seed:migrate:overview',
    source_site: 'migrate.techclick.in',
    url: 'https://migrate.techclick.in/converter/',
    title: 'TechClick Firewall Config Converter (9 Sources x 7 Targets)',
    category: 'firewall-migration',
    content:
      'TechClick Firewall Migration Studio (migrate.techclick.in/converter/) converts firewall configurations 100% locally in a browser Web Worker. Supported 9 sources: Cisco ASA/FTD, Check Point Gaia/JSON/CSV, FortiGate CLI, Palo Alto PAN-OS XML/set, Juniper SRX, Sophos XG XML, pfSense/OPNsense XML, Cisco IOS ACLs, and iptables/nftables. Supported 7 targets: FortiGate FortiOS 7.x CLI, Palo Alto PAN-OS set+XML, Cisco ASA, Check Point mgmt_cli, Juniper SRX set, pfSense XML, and Sophos CSV. Auto-masks PSKs, passwords, SNMP communities, RADIUS/TACACS keys, and PEM private keys before output.',
  },
  {
    id: 'seed:migrate:cloud',
    source_site: 'migrate.techclick.in',
    url: 'https://migrate.techclick.in/cloud-converter/',
    title: 'TechClick Cloud Firewall & Security Group Converter',
    category: 'cloud-migration',
    content:
      'The Cloud Converter (migrate.techclick.in/cloud-converter/) converts on-prem firewalls or AWS Security Groups, Azure NSG JSON, GCP VPC Firewall JSON, and OCI Security Lists into AWS SG/NACL Terraform, AWS Network Firewall Suricata + Terraform, Azure NSG + Azure Firewall Bicep/Terraform, GCP VPC Firewall Terraform, and OCI NSG Terraform.',
  },
  {
    id: 'seed:migrate:academy',
    source_site: 'migrate.techclick.in',
    url: 'https://migrate.techclick.in/academy/',
    title: 'TechClick Free Migration & SOC Learning Academy (33 Guides)',
    category: 'academy',
    content:
      'Free 33-guide learning academy at migrate.techclick.in/academy/ covering 4 tracks: Track 1 Server & Infrastructure Migration (AD, Windows, Linux, DB, P2V/V2V), Track 2 Firewall Migration (Lifecycle, Rule Cleanup, NAT/VIP, IPSec VPN, HA Cutover, Rollback), Track 3 Cloud Migration (7 Rs, Landing Zone, SG/NSG, Hybrid VPN/DirectConnect, FinOps), and Track 4 SOC Tools (Wazuh, Splunk, Sentinel, ELK, QRadar, Security Onion, TheHive, Shuffle SOAR, MISP, OpenCTI, Velociraptor).',
  },
  {
    id: 'seed:migrate:expert',
    source_site: 'migrate.techclick.in',
    url: 'https://migrate.techclick.in/expert-migration/',
    title: 'TechClick L3 Expert-Assisted Firewall Migration & WhatsApp Desk',
    category: 'enterprise-services',
    content:
      'For production firewall cutovers, complex Twice-NAT, BGP/OSPF routing, HA failover staging, IPSec/IKEv2 VPN migration, or lab validation, TechClick practising L3 network security engineers offer remote expert-assisted migration. Contact directly on WhatsApp +91 92772 29456 (https://wa.me/919277229456) or email support@techclick.in or visit https://services.techclick.in.',
  },
  {
    id: 'seed:techclick:ecosystem',
    source_site: 'techclick.in',
    url: 'https://techclick.in/',
    title: 'TechClick Ecosystem — Courses, Labs, Blogs, Exams & Enterprise Services',
    category: 'techclick-main',
    content:
      'TechClick Infosec Private Limited offers: Live instructor-led cybersecurity & firewall training and 550+ interactive technical blogs at https://ai.techclick.in (Palo Alto, FortiGate, Check Point, Zscaler ZIA/ZPA, F5 LTM/ASM, Cisco ISE/ASA/FTD, SOC Analyst, Cloud Security); Enterprise consulting & firewall/cloud migration services at https://services.techclick.in; Interactive network/firewall simulator at https://simulator.techclick.in; Hands-on SOC platform at https://soc.techclick.in; Certification mock exams at https://exam.techclick.in and CISSP CAT prep at https://cissp.techclick.in; Support at https://support.techclick.in.',
  },
];

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitle(html, fallback) {
  const m = String(html || '').match(/<title[^>]*>([^<]+)<\/title>/i);
  return m ? m[1].replace(/\s+/g, ' ').trim().slice(0, 140) : fallback;
}

function chunkMarkdown(text, target) {
  const sections = String(text || '').split(/\n(?=#{1,3}\s+)/g);
  const chunks = [];
  let idx = 0;
  for (const raw of sections) {
    const clean = raw.trim();
    if (clean.length < 40) continue;
    const firstLine = clean.split('\n')[0].replace(/^#+\s*/, '').trim();
    const title = (firstLine || target.site).slice(0, 140);
    // Split oversized sections into ~1400 char windows
    for (let pos = 0; pos < clean.length; pos += 1400) {
      const slice = clean.slice(pos, pos + 1500).trim();
      if (slice.length < 40) continue;
      // Extract first URL inside chunk if present
      const urlMatch = slice.match(/https?:\/\/[a-zA-Z0-9._~:/?#[\]@!$&'()*+,;=%-]+/);
      const chunkUrl = urlMatch ? urlMatch[0].replace(/[).,;]+$/, '') : target.url;
      chunks.push({
        id: `crawl:${target.site}:${idx++}`,
        source_site: target.site,
        url: chunkUrl,
        title,
        category: target.category,
        content: slice,
      });
      if (chunks.length >= 45) return chunks;
    }
  }
  return chunks;
}

export async function seedBuiltinChunks(env) {
  if (!env.DB) return 0;
  let count = 0;
  for (const c of BUILTIN_SEED_CHUNKS) {
    await env.DB.prepare(
      `INSERT INTO migrate_kb_chunks (id, source_site, url, title, category, content, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         url = excluded.url, title = excluded.title, category = excluded.category,
         content = excluded.content, updated_at = datetime('now')`
    )
      .bind(c.id, c.source_site, c.url, c.title, c.category, c.content)
      .run();
    count++;
  }
  return count;
}

export async function crawlAllTechclickKnowledge(env) {
  if (!env.DB) return { ok: false, error: 'DB binding missing' };
  const seeded = await seedBuiltinChunks(env);
  const results = [];
  let totalChunks = seeded;

  for (const target of TECHCLICK_CRAWL_TARGETS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const resp = await fetch(target.url, {
        headers: { 'User-Agent': 'TechClick-Migrate-KnowledgeBot/1.0 (+https://migrate.techclick.in)' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!resp.ok) {
        results.push({ url: target.url, status: resp.status, chunks: 0 });
        continue;
      }
      const text = await resp.text();
      let chunks = [];
      if (target.type === 'llms') {
        chunks = chunkMarkdown(text, target);
      } else {
        const title = extractTitle(text, target.site);
        const plain = stripHtml(text).slice(0, 3200);
        if (plain.length > 80) {
          chunks = [
            {
              id: `html:${target.site}:home`,
              source_site: target.site,
              url: target.url,
              title,
              category: target.category,
              content: plain.slice(0, 1600),
            },
          ];
        }
      }

      for (const c of chunks) {
        await env.DB.prepare(
          `INSERT INTO migrate_kb_chunks (id, source_site, url, title, category, content, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(id) DO UPDATE SET
             url = excluded.url, title = excluded.title, category = excluded.category,
             content = excluded.content, updated_at = datetime('now')`
        )
          .bind(c.id, c.source_site, c.url, c.title, c.category, c.content)
          .run();
      }
      totalChunks += chunks.length;
      results.push({ url: target.url, status: 200, chunks: chunks.length });
    } catch (e) {
      results.push({ url: target.url, status: 'error', error: e?.message || String(e), chunks: 0 });
    }
  }

  return { ok: true, totalChunks, sources: results };
}

export async function searchKnowledgeBase(env, query, limit = 6) {
  if (!env.DB) return BUILTIN_SEED_CHUNKS.slice(0, limit);
  const terms = String(query || '')
    .toLowerCase()
    .replace(/[^a-z0-9.\-_/ ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !['the', 'and', 'for', 'with', 'how', 'can', 'what', 'this', 'that', 'from', 'into', 'are', 'you', 'our'].includes(w))
    .slice(0, 8);

  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM migrate_kb_chunks').first();
  if (!countRow || countRow.cnt === 0) {
    await seedBuiltinChunks(env);
  }

  let rows = [];
  if (terms.length > 0) {
    const likes = terms.slice(0, 5).map(() => '(LOWER(title) LIKE ? OR LOWER(content) LIKE ?)');
    const binds = [];
    for (const t of terms.slice(0, 5)) {
      const p = `%${t}%`;
      binds.push(p, p);
    }
    const sql = `SELECT id, source_site, url, title, category, content FROM migrate_kb_chunks WHERE ${likes.join(' OR ')} LIMIT 40`;
    const res = await env.DB.prepare(sql).bind(...binds).all();
    rows = res.results || [];
  }

  if (rows.length === 0) {
    const res = await env.DB.prepare('SELECT id, source_site, url, title, category, content FROM migrate_kb_chunks LIMIT 12').all();
    rows = res.results || [];
  }

  // Score by term hits (title weighted 3x, migrate.techclick.in slight boost)
  const scored = rows.map((r) => {
    const hayTitle = (r.title || '').toLowerCase();
    const hayBody = (r.content || '').toLowerCase();
    let score = r.source_site === 'migrate.techclick.in' ? 1.5 : 0;
    for (const t of terms) {
      if (hayTitle.includes(t)) score += 3;
      if (hayBody.includes(t)) score += 1;
    }
    return { ...r, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}
