// Cloudflare Worker entry for migrate.techclick.in
// Handles TechClick SSO (/api/me), Opt-in History & Data Deletion (/api/history*, /api/me/data),
// AI Chatbot grounded in TechClick Knowledge Base (/api/chat), and Daily Crawler (/api/admin/crawl + cron).

import { crawlAllTechclickKnowledge, searchKnowledgeBase } from './crawler.js';

const COOKIE_NAME = 'tc_sso';
const SITE_TAG = 'migrate';
const WHATSAPP_NUMBER = '919277229456';
const SUPPORT_EMAIL = 'support@techclick.in';
const OPS_BCC_EMAIL = 'ramdixit20@gmail.com';
const ADMIN_EMAILS = new Set(['ramdixit20@gmail.com', 'dixitra20@gmail.com', 'techclick.techclick@gmail.com', 'support@techclick.in']);

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Send email strictly via TechClick company identity (Brevo) — never personal From
async function sendBrevoEmail(env, { to, bcc, subject, html, text, tags }) {
  if (!env.BREVO_API_KEY) return { sent: false, reason: 'brevo_key_missing' };
  const payload = {
    sender: { name: 'Techclick', email: 'noreply@techclick.in' },
    replyTo: { name: 'Techclick Support', email: SUPPORT_EMAIL },
    to: Array.isArray(to) ? to : [{ email: to }],
    subject,
    htmlContent: html,
    textContent: text,
    tags: tags || ['migrate-support'],
  };
  if (bcc && bcc.length) payload.bcc = bcc;

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { sent: false, reason: `brevo_${res.status}` };
    }
    return { sent: true };
  } catch (e) {
    return { sent: false, reason: e?.message || 'brevo_network_error' };
  }
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

function readCookie(request, name) {
  const cookie = request.headers.get('cookie') || '';
  for (const part of cookie.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return part.slice(i + 1).trim();
      }
    }
  }
  return null;
}

async function getUser(env, request) {
  const token = readCookie(request, COOKIE_NAME);
  if (!token || !env.AUTH_SESSIONS || !env.DB) return null;
  let session;
  try {
    session = JSON.parse((await env.AUTH_SESSIONS.get('session:' + token)) || 'null');
  } catch {
    return null;
  }
  if (!session || !Number.isInteger(session.userId) || session.expiresAt < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return env.DB.prepare('SELECT id, email, display_name AS name FROM users WHERE id = ?').bind(session.userId).first();
}

async function touchActivity(env, user) {
  if (!env.DB || !user) return;
  try {
    await env.DB.prepare(
      `INSERT INTO user_site_activity (user_id, site, email) VALUES (?, ?, ?)
       ON CONFLICT(user_id, site) DO UPDATE SET
         visits = visits + CASE WHEN date(last_seen) < date('now') THEN 1 ELSE 0 END,
         last_seen = datetime('now'), email = excluded.email`
    )
      .bind(user.id, SITE_TAG, user.email)
      .run();
  } catch {
    // Non-critical telemetry
  }
}

async function getPrefs(env, userId) {
  const row = await env.DB.prepare('SELECT save_history, default_source, default_target FROM migrate_user_prefs WHERE user_id = ?')
    .bind(userId)
    .first();
  if (!row) return { save_history: true, default_source: 'auto', default_target: 'fortigate' };
  return {
    save_history: Boolean(row.save_history),
    default_source: row.default_source || 'auto',
    default_target: row.default_target || 'fortigate',
  };
}

// Defense-in-depth server-side secret redaction (browser already redacts before sending)
function redactSecrets(text) {
  let out = String(text || '');
  out = out.replace(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?-----END [A-Z0-9 ]+-----/g, '[REDACTED_PEM_BLOCK]');
  out = out.replace(/((?:pre-shared-key|psksecret|preshared-key|secret|password|passwd|auth-password|priv-password|snmp-server community|tacacs-server key|radius-server key|shared-secret|api[-_]?key|token)\s*[:=]?\s*)("[^"]+"|\S+)/gi, '$1[REDACTED_SECRET]');
  return out;
}

function buildWhatsAppLink(question, pagePath) {
  const msg = [
    'Hi TechClick Firewall Migration Expert Desk,',
    'I need help with firewall/cloud configuration from migrate.techclick.in.',
    pagePath ? `Page: https://migrate.techclick.in${pagePath}` : '',
    question ? `Question: ${String(question).slice(0, 350)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
}

function detectExpertIntent(text) {
  const s = String(text || '').toLowerCase();
  return /\b(whatsapp|expert|engineer|consultant|call|hire|quote|price|pricing|cutover|production|downtime|ha failover|bgp|ospf|twice[- ]?nat|support|human|talk to|live help|enroll|course fee|batch)\b/.test(s);
}

async function handleApi(request, env, url, ctx) {
  const path = url.pathname;
  const method = request.method.toUpperCase();

  // 1. Health check
  if (path === '/api/health') {
    let kbCount = 0;
    try {
      const r = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM migrate_kb_chunks').first();
      kbCount = r?.cnt || 0;
    } catch {}
    return json({
      ok: true,
      service: 'migrate-techclick',
      sso: Boolean(env.AUTH_SESSIONS && env.DB),
      ai: Boolean(env.AI),
      mail: Boolean(env.BREVO_API_KEY),
      kbChunks: kbCount,
    });
  }

  // 2. Current user + prefs + counts
  if (path === '/api/me' && method === 'GET') {
    const user = await getUser(env, request);
    if (!user) {
      return json({ authenticated: false, user: null });
    }
    await touchActivity(env, user);
    const prefs = await getPrefs(env, user.id);
    const convCnt = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM migrate_conversions WHERE user_id = ?').bind(user.id).first();
    const chatCnt = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM migrate_chat_logs WHERE user_id = ?').bind(user.id).first();
    return json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name || user.email.split('@')[0],
        isAdmin: ADMIN_EMAILS.has(String(user.email || '').toLowerCase()),
      },
      prefs,
      counts: {
        conversions: convCnt?.cnt || 0,
        chats: chatCnt?.cnt || 0,
      },
    });
  }

  // 3. Update user preferences
  if (path === '/api/prefs' && method === 'POST') {
    const user = await getUser(env, request);
    if (!user) return json({ error: 'Login required' }, 401);
    const body = await request.json().catch(() => ({}));
    const saveHistory = body.save_history === false ? 0 : 1;
    const defaultSource = String(body.default_source || 'auto').slice(0, 32);
    const defaultTarget = String(body.default_target || 'fortigate').slice(0, 32);
    await env.DB.prepare(
      `INSERT INTO migrate_user_prefs (user_id, save_history, default_source, default_target, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         save_history = excluded.save_history,
         default_source = excluded.default_source,
         default_target = excluded.default_target,
         updated_at = datetime('now')`
    )
      .bind(user.id, saveHistory, defaultSource, defaultTarget)
      .run();
    return json({ ok: true, prefs: { save_history: Boolean(saveHistory), default_source: defaultSource, default_target: defaultTarget } });
  }

  // 4. Get user conversion + chat history
  if (path === '/api/history' && method === 'GET') {
    const user = await getUser(env, request);
    if (!user) return json({ error: 'Login required' }, 401);
    const convs = await env.DB.prepare(
      `SELECT id, kind, source_vendor, target_vendor, title, stats_json, substr(masked_output, 1, 20000) AS masked_output, created_at
       FROM migrate_conversions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
    )
      .bind(user.id)
      .all();
    const chats = await env.DB.prepare(
      `SELECT id, role, message, citations_json, created_at
       FROM migrate_chat_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 60`
    )
      .bind(user.id)
      .all();
    let tickets = [];
    try {
      const tRes = await env.DB.prepare(
        `SELECT id, topic, source_vendor, target_vendor, message, status, created_at
         FROM migrate_support_requests WHERE user_id = ? OR LOWER(email) = LOWER(?) ORDER BY created_at DESC LIMIT 25`
      )
        .bind(user.id, user.email)
        .all();
      tickets = tRes.results || [];
    } catch {}
    return json({
      ok: true,
      conversions: (convs.results || []).map((r) => ({
        ...r,
        stats: (() => { try { return JSON.parse(r.stats_json || '{}'); } catch { return {}; } })(),
      })),
      chats: (chats.results || []).map((r) => ({
        ...r,
        citations: (() => { try { return JSON.parse(r.citations_json || '[]'); } catch { return []; } })(),
      })),
      tickets,
    });
  }

  // 5. Save opt-in masked conversion to history
  if (path === '/api/history/conversion' && method === 'POST') {
    const user = await getUser(env, request);
    if (!user) return json({ saved: false, reason: 'not_logged_in' }, 200);
    const prefs = await getPrefs(env, user.id);
    if (!prefs.save_history) return json({ saved: false, reason: 'history_disabled' }, 200);

    const body = await request.json().catch(() => ({}));
    const id = crypto.randomUUID();
    const kind = body.kind === 'cloud' ? 'cloud' : 'firewall';
    const sourceVendor = String(body.source_vendor || 'unknown').slice(0, 40);
    const targetVendor = String(body.target_vendor || 'unknown').slice(0, 40);
    const title = String(body.title || `${sourceVendor} → ${targetVendor}`).slice(0, 120);
    const statsJson = JSON.stringify(body.stats || {}).slice(0, 4000);
    const maskedOutput = redactSecrets(String(body.masked_output || '').slice(0, 80000));

    await env.DB.prepare(
      `INSERT INTO migrate_conversions (id, user_id, kind, source_vendor, target_vendor, title, stats_json, masked_output)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, user.id, kind, sourceVendor, targetVendor, title, statsJson, maskedOutput)
      .run();

    return json({ ok: true, saved: true, id });
  }

  // 6. Delete single conversion
  if (path.startsWith('/api/history/conversion/') && method === 'DELETE') {
    const user = await getUser(env, request);
    if (!user) return json({ error: 'Login required' }, 401);
    const id = path.replace('/api/history/conversion/', '').trim();
    const res = await env.DB.prepare('DELETE FROM migrate_conversions WHERE id = ? AND user_id = ?').bind(id, user.id).run();
    return json({ ok: true, deleted: res.meta?.changes || 0 });
  }

  // 7. Delete single chat log
  if (path.startsWith('/api/history/chat/') && method === 'DELETE') {
    const user = await getUser(env, request);
    if (!user) return json({ error: 'Login required' }, 401);
    const id = path.replace('/api/history/chat/', '').trim();
    const res = await env.DB.prepare('DELETE FROM migrate_chat_logs WHERE id = ? AND user_id = ?').bind(id, user.id).run();
    return json({ ok: true, deleted: res.meta?.changes || 0 });
  }

  // 8. Delete ALL user data (hard wipe)
  if (path === '/api/me/data' && method === 'DELETE') {
    const user = await getUser(env, request);
    if (!user) return json({ error: 'Login required' }, 401);
    const c1 = await env.DB.prepare('DELETE FROM migrate_conversions WHERE user_id = ?').bind(user.id).run();
    const c2 = await env.DB.prepare('DELETE FROM migrate_chat_logs WHERE user_id = ?').bind(user.id).run();
    const c3 = await env.DB.prepare('DELETE FROM migrate_user_prefs WHERE user_id = ?').bind(user.id).run();
    return json({
      ok: true,
      deleted: {
        conversions: c1.meta?.changes || 0,
        chats: c2.meta?.changes || 0,
        prefs: c3.meta?.changes || 0,
      },
    });
  }

  // 9. AI Chatbot endpoint grounded on migrate.techclick.in + TechClick ecosystem
  if (path === '/api/chat' && method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const rawMsg = String(body.message || '').trim().slice(0, 1500);
    if (!rawMsg) return json({ error: 'Message is required' }, 400);

    const safeMsg = redactSecrets(rawMsg);
    const pagePath = String(body.page || '/').slice(0, 120);
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    const chunks = await searchKnowledgeBase(env, safeMsg, 6);
    // If KB only has the initial 5 seed chunks, trigger a full cross-TechClick crawl in the background
    if (ctx && env.DB) {
      try {
        const cnt = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM migrate_kb_chunks').first();
        if (!cnt || cnt.cnt <= 5) {
          ctx.waitUntil(crawlAllTechclickKnowledge(env));
        }
      } catch {}
    }
    const contextBlock = chunks
      .map((c, i) => `[${i + 1}] (${c.source_site}) ${c.title}\nURL: ${c.url}\n${c.content.slice(0, 900)}`)
      .join('\n\n');

    const citations = [];
    const seenUrls = new Set();
    for (const c of chunks) {
      if (c.url && !seenUrls.has(c.url)) {
        seenUrls.add(c.url);
        citations.push({ title: c.title, url: c.url, site: c.source_site });
      }
      if (citations.length >= 4) break;
    }

    const systemPrompt = [
      'You are the TechClick Migration & Cybersecurity Assistant on migrate.techclick.in.',
      'Help students and network security engineers with firewall configurations (Cisco ASA/FTD, FortiGate, Palo Alto PAN-OS, Check Point, Juniper SRX, Sophos, pfSense, IOS, iptables), cloud security groups (AWS SG/NACL, Azure NSG, GCP, OCI), NAT/VIP, VPNs, routing, and TechClick courses/labs/blogs.',
      'Rules:',
      '1. Ground your answers in the TechClick Knowledge Context provided below. Cite real TechClick URLs when helpful.',
      '2. Be concise, practical, and provide real CLI/config examples when asked.',
      '3. Remind users never to paste raw passwords/PSKs and that converted drafts should be lab-tested before production cutover.',
      '4. If the user needs live expert help, production cutover support, complex Twice-NAT/BGP/HA staging, or course enrollment guidance, recommend clicking the "Talk to Expert on WhatsApp" button (+91 92772 29456).',
      '',
      'TechClick Knowledge Context:',
      contextBlock,
    ].join('\n');

    const messages = [{ role: 'system', content: systemPrompt }];
    for (const h of history) {
      if ((h.role === 'user' || h.role === 'assistant') && h.content) {
        messages.push({ role: h.role, content: redactSecrets(String(h.content).slice(0, 800)) });
      }
    }
    messages.push({ role: 'user', content: safeMsg });

    let reply = '';
    if (env.AI) {
      for (const model of ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct-fast']) {
        try {
          const aiResp = await env.AI.run(model, {
            messages,
            max_tokens: 650,
            temperature: 0.3,
          });
          const txt = (aiResp?.response || aiResp?.result?.response || aiResp?.choices?.[0]?.message?.content || '').trim();
          if (txt) {
            reply = txt;
            break;
          }
        } catch {}
      }
    }

    if (!reply) {
      // Graceful grounded fallback if AI binding is temporarily unavailable
      const top = chunks[0];
      reply = top
        ? `Here is the most relevant TechClick resource for your question:\n\n**${top.title}**\n${top.content.slice(0, 450)}...\n\nFor hands-on firewall configuration help or live cutover support, click **Talk to Expert on WhatsApp** below.`
        : 'I can help with firewall migrations (ASA, FortiGate, Palo Alto, Check Point, Juniper, Sophos, pfSense, AWS/Azure/GCP/OCI) and TechClick resources. Click **Talk to Expert on WhatsApp** below for live L3 engineer support.';
    }

    const whatsappUrl = buildWhatsAppLink(safeMsg, pagePath);
    const needsExpert = detectExpertIntent(safeMsg);

    // Save to chat history if logged in & opt-in enabled
    const user = await getUser(env, request);
    if (user && env.DB) {
      try {
        const prefs = await getPrefs(env, user.id);
        if (prefs.save_history) {
          await env.DB.prepare(
            `INSERT INTO migrate_chat_logs (id, user_id, role, message, citations_json) VALUES (?, ?, 'user', ?, '[]')`
          )
            .bind(crypto.randomUUID(), user.id, safeMsg)
            .run();
          await env.DB.prepare(
            `INSERT INTO migrate_chat_logs (id, user_id, role, message, citations_json) VALUES (?, ?, 'assistant', ?, ?)`
          )
            .bind(crypto.randomUUID(), user.id, reply.slice(0, 4000), JSON.stringify(citations))
            .run();
        }
      } catch {}
    }

    return json({
      ok: true,
      reply,
      citations,
      whatsappUrl,
      needsExpert,
    });
  }

  // 10. Public Customer Support Request Submission (D1 + Brevo Email + Admin Dashboard)
  if (path === '/api/support' && method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim().slice(0, 100);
    const email = String(body.email || '').trim().slice(0, 160);
    const phone = String(body.phone || '').trim().slice(0, 40);
    const org = String(body.org || '').trim().slice(0, 120);
    const sourceVendor = String(body.source_vendor || '').trim().slice(0, 60);
    const targetVendor = String(body.target_vendor || '').trim().slice(0, 60);
    const topic = String(body.topic || 'Firewall Migration Support').trim().slice(0, 100);
    const message = redactSecrets(String(body.message || '').trim().slice(0, 4000));
    const pageUrl = String(body.page || '/').trim().slice(0, 200);

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
      return json({ ok: false, error: 'Please provide your name, a valid email address, and details of your request.' }, 400);
    }

    const user = await getUser(env, request);
    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const ticketId = `MIG-${dateTag}-${rand}`;

    await env.DB.prepare(
      `INSERT INTO migrate_support_requests
       (id, user_id, name, email, phone, org, source_vendor, target_vendor, topic, message, page_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`
    )
      .bind(ticketId, user ? user.id : null, name, email, phone, org, sourceVendor, targetVendor, topic, message, pageUrl)
      .run();

    // 1) Alert TechClick Support Team (+ ops BCC mirror)
    const adminHtml = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;color:#0f172a;">
        <div style="background:#0a1630;color:#f8fafc;padding:18px 22px;border-radius:10px 10px 0 0;">
          <h2 style="margin:0;font-size:18px;">New Support Request · ${escHtml(ticketId)}</h2>
          <p style="margin:4px 0 0;font-size:13px;color:#93c5fd;">TechClick Firewall Migration Studio (migrate.techclick.in)</p>
        </div>
        <div style="border:1px solid #e2e8f0;border-top:none;padding:20px 22px;border-radius:0 0 10px 10px;">
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:6px 0;color:#64748b;width:140px;">Ticket ID</td><td><strong>${escHtml(ticketId)}</strong></td></tr>
            <tr><td style="padding:6px 0;color:#64748b;">Customer</td><td>${escHtml(name)} (${escHtml(email)})</td></tr>
            ${phone ? `<tr><td style="padding:6px 0;color:#64748b;">Phone / WhatsApp</td><td>${escHtml(phone)}</td></tr>` : ''}
            ${org ? `<tr><td style="padding:6px 0;color:#64748b;">Organisation</td><td>${escHtml(org)}</td></tr>` : ''}
            <tr><td style="padding:6px 0;color:#64748b;">Topic</td><td>${escHtml(topic)}</td></tr>
            ${(sourceVendor || targetVendor) ? `<tr><td style="padding:6px 0;color:#64748b;">Platforms</td><td>${escHtml(sourceVendor || '-')} &rarr; ${escHtml(targetVendor || '-')}</td></tr>` : ''}
            <tr><td style="padding:6px 0;color:#64748b;">Submitted From</td><td>https://migrate.techclick.in${escHtml(pageUrl)}</td></tr>
          </table>
          <div style="margin-top:14px;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;white-space:pre-wrap;font-size:14px;">${escHtml(message)}</div>
          <p style="margin-top:16px;font-size:13px;">
            <a href="https://migrate.techclick.in/profile/#admin-support" style="background:#1a56db;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:600;">Open Admin Dashboard &rarr;</a>
          </p>
        </div>
      </div>`;

    const adminText = [
      `New Support Request: ${ticketId}`,
      `Customer: ${name} <${email}>`,
      phone ? `Phone/WhatsApp: ${phone}` : '',
      org ? `Organisation: ${org}` : '',
      `Topic: ${topic}`,
      (sourceVendor || targetVendor) ? `Platforms: ${sourceVendor || '-'} -> ${targetVendor || '-'}` : '',
      `Page: https://migrate.techclick.in${pageUrl}`,
      '',
      message,
      '',
      'Admin Dashboard: https://migrate.techclick.in/profile/#admin-support',
    ].filter(Boolean).join('\n');

    const adminMail = await sendBrevoEmail(env, {
      to: [{ email: SUPPORT_EMAIL, name: 'TechClick Support Desk' }],
      bcc: [{ email: OPS_BCC_EMAIL }],
      subject: `[Migrate Support ${ticketId}] ${topic} — ${name}`,
      html: adminHtml,
      text: adminText,
      tags: ['migrate-support-admin'],
    });

    // 2) Confirmation email to customer from TechClick company identity
    const custHtml = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;">
        <div style="background:#0a1630;color:#f8fafc;padding:18px 22px;border-radius:10px 10px 0 0;">
          <h2 style="margin:0;font-size:18px;">We received your support request (${escHtml(ticketId)})</h2>
          <p style="margin:4px 0 0;font-size:13px;color:#93c5fd;">TechClick Firewall Migration Studio</p>
        </div>
        <div style="border:1px solid #e2e8f0;border-top:none;padding:20px 22px;border-radius:0 0 10px 10px;font-size:14px;line-height:1.6;">
          <p>Hi ${escHtml(name)},</p>
          <p>Thank you for contacting <strong>TechClick Team</strong>. Your request has been logged under ticket <strong>${escHtml(ticketId)}</strong> and routed to our network security engineers.</p>
          <p><strong>Topic:</strong> ${escHtml(topic)}<br>${(sourceVendor || targetVendor) ? `<strong>Platforms:</strong> ${escHtml(sourceVendor || '-')} &rarr; ${escHtml(targetVendor || '-')}<br>` : ''}</p>
          <p>For urgent production cutovers or live assistance, reply to this email or message us directly on WhatsApp at <a href="https://wa.me/${WHATSAPP_NUMBER}">+91 92772 29456</a> with your ticket ID <strong>${escHtml(ticketId)}</strong>.</p>
          <p style="margin-top:18px;color:#64748b;font-size:12.5px;">— TechClick Team · support@techclick.in · https://migrate.techclick.in</p>
        </div>
      </div>`;

    await sendBrevoEmail(env, {
      to: [{ email, name }],
      subject: `TechClick Support Ticket Received (${ticketId})`,
      html: custHtml,
      text: `Hi ${name},\n\nWe received your support request (${ticketId}) for ${topic}. Our network security engineers will get back to you shortly.\n\nFor urgent help, WhatsApp +91 92772 29456 with Ticket ID ${ticketId}.\n\n— TechClick Team (support@techclick.in)`,
      tags: ['migrate-support-customer'],
    });

    if (adminMail.sent) {
      await env.DB.prepare('UPDATE migrate_support_requests SET email_sent = 1 WHERE id = ?').bind(ticketId).run();
    }

    return json({
      ok: true,
      ticketId,
      emailSent: adminMail.sent,
      whatsappUrl: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi TechClick Support, following up on Ticket ${ticketId} (${topic}).`)}`,
    });
  }

  // 11. Admin Support Dashboard APIs (list, update status/notes, delete)
  if (path === '/api/admin/support' && method === 'GET') {
    const user = await getUser(env, request);
    if (!user || !ADMIN_EMAILS.has(String(user.email || '').toLowerCase())) {
      return json({ error: 'Admin authorization required' }, 403);
    }
    const statusFilter = url.searchParams.get('status') || '';
    const rows = statusFilter && ['new', 'in_progress', 'resolved'].includes(statusFilter)
      ? await env.DB.prepare('SELECT * FROM migrate_support_requests WHERE status = ? ORDER BY created_at DESC LIMIT 100').bind(statusFilter).all()
      : await env.DB.prepare('SELECT * FROM migrate_support_requests ORDER BY created_at DESC LIMIT 100').all();
    const countsRes = await env.DB.prepare('SELECT status, COUNT(*) AS cnt FROM migrate_support_requests GROUP BY status').all();
    const counts = { new: 0, in_progress: 0, resolved: 0, total: 0 };
    for (const c of countsRes.results || []) {
      counts[c.status] = c.cnt;
      counts.total += c.cnt;
    }
    return json({ ok: true, requests: rows.results || [], counts });
  }

  if (path.startsWith('/api/admin/support/') && method === 'PATCH') {
    const user = await getUser(env, request);
    if (!user || !ADMIN_EMAILS.has(String(user.email || '').toLowerCase())) {
      return json({ error: 'Admin authorization required' }, 403);
    }
    const id = path.replace('/api/admin/support/', '').trim();
    const body = await request.json().catch(() => ({}));
    const status = ['new', 'in_progress', 'resolved'].includes(body.status) ? body.status : 'new';
    const notes = String(body.admin_notes || '').slice(0, 2000);
    await env.DB.prepare(
      `UPDATE migrate_support_requests SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?`
    )
      .bind(status, notes, id)
      .run();
    return json({ ok: true, id, status });
  }

  if (path.startsWith('/api/admin/support/') && method === 'DELETE') {
    const user = await getUser(env, request);
    if (!user || !ADMIN_EMAILS.has(String(user.email || '').toLowerCase())) {
      return json({ error: 'Admin authorization required' }, 403);
    }
    const id = path.replace('/api/admin/support/', '').trim();
    const res = await env.DB.prepare('DELETE FROM migrate_support_requests WHERE id = ?').bind(id).run();
    return json({ ok: true, deleted: res.meta?.changes || 0 });
  }

  // 12. Manual crawl trigger (admin SSO or crawl secret)
  if (path === '/api/admin/crawl' && method === 'POST') {
    const user = await getUser(env, request);
    const isAdmin = user && ADMIN_EMAILS.has(String(user.email || '').toLowerCase());
    const authHdr = request.headers.get('x-crawl-token') || '';
    const tokenOk = env.CRAWL_TOKEN && authHdr === env.CRAWL_TOKEN;
    if (!isAdmin && !tokenOk) {
      return json({ error: 'Admin authorization required' }, 403);
    }
    const report = await crawlAllTechclickKnowledge(env);
    return json(report);
  }

  return json({ error: 'Not found' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApi(request, env, url, ctx);
    }
    return env.ASSETS.fetch(request);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(crawlAllTechclickKnowledge(env));
  },
};
