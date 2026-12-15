// Site-wide TechClick AI Configuration & Migration Chatbot + WhatsApp Expert Routing
// 100% same-origin (/api/chat) so strict CSP (script-src 'self', connect-src 'self') remains intact.
(function () {
  var WHATSAPP_BASE = 'https://wa.me/919277229456?text=';
  var history = [];
  var isOpen = false;
  var isBusy = false;

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Client-side secret redaction before sending any message
  function redactClientSecrets(text) {
    var out = String(text || '');
    out = out.replace(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?-----END [A-Z0-9 ]+-----/g, '[REDACTED_PEM_BLOCK]');
    out = out.replace(/((?:pre-shared-key|psksecret|preshared-key|secret|password|passwd|snmp-server community|tacacs-server key|radius-server key|shared-secret|api[-_]?key|token)\s*[:=]?\s*)("[^"]+"|\S+)/gi, '$1[REDACTED_SECRET]');
    return out;
  }

  function formatReply(text) {
    var safe = esc(text);
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    safe = safe.replace(/`([^`]+)`/g, '<code>$1</code>');
    safe = safe.replace(/(https:\/\/[a-zA-Z0-9._~:/?#[\]@!$&'()*+,;=%-]+)/g, function (url) {
      var clean = url.replace(/[).,;]+$/, '');
      var trail = url.slice(clean.length);
      return '<a href="' + clean + '" target="_blank" rel="noopener">' + clean + '</a>' + trail;
    });
    return safe.replace(/\n/g, '<br>');
  }

  function buildWaHref(q) {
    var msg =
      'Hi TechClick Firewall Migration Expert Desk,\n' +
      'I need help from migrate.techclick.in (' + window.location.pathname + ').\n' +
      (q ? 'Question: ' + q.slice(0, 300) : 'Please connect me with an L3 firewall/cloud migration engineer.');
    return WHATSAPP_BASE + encodeURIComponent(msg);
  }

  // Crisp AI Robot + Sparkle SVG icon
  var AI_BOT_ICON =
    '<svg class="ico" style="width:20px;height:20px;" viewBox="0 0 24 24" aria-hidden="true">' +
    '<rect x="4" y="8" width="16" height="11" rx="3.5" stroke="currentColor" stroke-width="1.8" fill="none"/>' +
    '<path d="M12 8V5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="12" cy="4" r="1.2" fill="currentColor" stroke="none"/>' +
    '<circle cx="9.2" cy="13.5" r="1.3" fill="currentColor" stroke="none"/>' +
    '<circle cx="14.8" cy="13.5" r="1.3" fill="currentColor" stroke="none"/>' +
    '<path d="M9.5 16.5h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M2 12v3M22 12v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M19.5 2.5l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="currentColor" stroke="none"/>' +
    '</svg>';

  // Inject floating launcher & panel
  var root = document.createElement('div');
  root.id = 'tc-chatbot-root';
  root.className = 'no-print';
  root.innerHTML =
    '<button id="tc-chat-fab" class="tc-chat-fab" type="button" aria-label="Open TechClick AI Assistant" aria-expanded="false">' +
    AI_BOT_ICON +
    '<span>Ask TechClick AI</span>' +
    '</button>' +
    '<aside id="tc-chat-panel" class="tc-chat-panel" aria-label="TechClick AI Configuration Assistant" hidden>' +
    '<div class="tc-chat-head">' +
    '<div style="display:flex;align-items:center;gap:9px;">' +
    '<span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:10px;background:var(--accent-tint);color:var(--accent);border:1px solid var(--accent-border);">' + AI_BOT_ICON + '</span>' +
    '<div><strong>TechClick Migration AI</strong><div class="small" style="opacity:0.8;font-size:11.5px;">Firewall · Cloud · Courses · WhatsApp Expert</div></div>' +
    '</div>' +
    '<button id="tc-chat-close" class="icon-btn" type="button" aria-label="Close chat" style="width:30px;height:30px;">&times;</button>' +
    '</div>' +
    '<div class="tc-chat-notice">Auto-masks passwords/PSKs before sending. For live cutover help, submit a support ticket or WhatsApp our L3 desk.</div>' +
    '<div id="tc-chat-msgs" class="tc-chat-msgs"></div>' +
    '<div class="tc-chat-chips">' +
    '<button type="button" class="tc-chip-btn" data-q="How do I map Cisco ASA static NAT to FortiGate VIP?">ASA &rarr; FortiGate NAT</button>' +
    '<button type="button" class="tc-chip-btn" data-q="How do I convert firewall rules to AWS Security Groups and Azure NSG?">Cloud SG / NSG</button>' +
    '<button type="button" class="tc-chip-btn" data-q="Which TechClick courses and labs help learn Palo Alto, FortiGate and SOC?">TechClick Courses</button>' +
    '<a class="tc-chip-btn" href="/expert-migration/#support-form">Support Form</a>' +
    '<a class="tc-chip-btn tc-chip-wa" href="' + buildWaHref('') + '" target="_blank" rel="noopener">WhatsApp Expert ↗</a>' +
    '</div>' +
    '<form id="tc-chat-form" class="tc-chat-form">' +
    '<input id="tc-chat-input" type="text" placeholder="Ask about firewall CLI, NAT, VPN, cloud or TechClick…" autocomplete="off" maxlength="1200">' +
    '<button id="tc-chat-send" type="submit" class="btn btn-primary btn-sm">Send</button>' +
    '</form>' +
    '</aside>';
  document.body.appendChild(root);

  var fab = document.getElementById('tc-chat-fab');
  var panel = document.getElementById('tc-chat-panel');
  var closeBtn = document.getElementById('tc-chat-close');
  var msgsEl = document.getElementById('tc-chat-msgs');
  var form = document.getElementById('tc-chat-form');
  var input = document.getElementById('tc-chat-input');
  var sendBtn = document.getElementById('tc-chat-send');

  function appendMsg(role, html, extras) {
    var div = document.createElement('div');
    div.className = 'tc-chat-msg ' + (role === 'user' ? 'tc-chat-user' : 'tc-chat-bot');
    div.innerHTML = html;
    if (extras && extras.citations && extras.citations.length) {
      var citeHtml = '<div class="tc-chat-cites"><span>Sources:</span> ' +
        extras.citations.map(function (c) {
          return '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.title.slice(0, 42)) + '</a>';
        }).join(' · ') +
        '</div>';
      div.innerHTML += citeHtml;
    }
    if (extras && extras.whatsappUrl) {
      div.innerHTML +=
        '<div style="margin-top:8px;"><a class="btn btn-sm tc-wa-btn" href="' + esc(extras.whatsappUrl) + '" target="_blank" rel="noopener">' +
        'Talk to Expert on WhatsApp (+91 92772 29456) ↗</a></div>';
    }
    msgsEl.appendChild(div);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return div;
  }

  appendMsg(
    'assistant',
    'Hi! I\'m the <strong>TechClick Migration AI</strong>. Ask me anything about Cisco ASA, FortiGate, Palo Alto, Check Point, Juniper, AWS/Azure/GCP security rules, or TechClick courses &amp; labs — or jump straight to our L3 engineers on WhatsApp.',
    { whatsappUrl: buildWaHref('') }
  );

  function setOpen(next) {
    isOpen = next;
    panel.hidden = !next;
    fab.setAttribute('aria-expanded', next ? 'true' : 'false');
    if (next) setTimeout(function () { input.focus(); }, 60);
  }

  fab.addEventListener('click', function () { setOpen(!isOpen); });
  closeBtn.addEventListener('click', function () { setOpen(false); });

  async function sendMessage(rawText) {
    var clean = redactClientSecrets(String(rawText || '').trim());
    if (!clean || isBusy) return;
    isBusy = true;
    sendBtn.disabled = true;
    input.value = '';

    appendMsg('user', esc(clean));
    var typing = appendMsg('assistant', '<em>Searching TechClick docs &amp; drafting answer…</em>');

    try {
      var resp = await fetch('/api/chat', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          page: window.location.pathname,
          history: history.slice(-6),
        }),
      });
      var data = await resp.json();
      typing.remove();
      if (!resp.ok || !data.ok) {
        appendMsg('assistant', 'Sorry, I could not reach the AI assistant right now. You can message our engineers directly on WhatsApp.', {
          whatsappUrl: buildWaHref(clean),
        });
      } else {
        history.push({ role: 'user', content: clean });
        history.push({ role: 'assistant', content: data.reply || '' });
        appendMsg('assistant', formatReply(data.reply || ''), {
          citations: data.citations || [],
          whatsappUrl: data.whatsappUrl || buildWaHref(clean),
        });
      }
    } catch (_) {
      typing.remove();
      appendMsg('assistant', 'Network error while contacting TechClick AI. Please try again or reach our experts on WhatsApp.', {
        whatsappUrl: buildWaHref(clean),
      });
    } finally {
      isBusy = false;
      sendBtn.disabled = false;
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    sendMessage(input.value);
  });

  root.querySelectorAll('[data-q]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      sendMessage(btn.getAttribute('data-q'));
    });
  });
})();
