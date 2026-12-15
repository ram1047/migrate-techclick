// Profile, History & Data Deletion UI for /profile/ and /login/
(function () {
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showStatus(msg, kind) {
    var box = $('profile-status');
    if (!box) return;
    box.className = 'callout ' + (kind === 'err' ? 'callout-err' : kind === 'ok' ? 'callout-ok' : '');
    box.textContent = msg;
    box.style.display = 'block';
  }

  function downloadText(filename, content) {
    var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // Handle /login/ page auto-detect
  var loginAlready = $('login-already-box');
  if (loginAlready) {
    fetch('/api/me', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.authenticated && d.user) {
          loginAlready.innerHTML =
            '<strong>Already signed in as ' + esc(d.user.name) + ' (' + esc(d.user.email) + ').</strong> ' +
            '<a href="/profile/" style="text-decoration:underline;margin-left:6px;">Open My Profile &amp; History &rarr;</a>';
          loginAlready.style.display = 'block';
        }
      })
      .catch(function () {});
    return;
  }

  // Handle /profile/ page
  var loadingEl = $('profile-loading');
  var guestEl = $('profile-guest');
  var appEl = $('profile-app');
  if (!appEl) return;

  var currentConversions = [];

  // Tabs
  document.querySelectorAll('[data-pf-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-pf-tab');
      document.querySelectorAll('[data-pf-tab]').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
      btn.classList.add('active');
      var panel = $('pf-tab-' + target);
      if (panel) panel.classList.add('active');
    });
  });

  function renderConversions(list) {
    currentConversions = list || [];
    var host = $('pf-conv-list');
    if (!host) return;
    if (!currentConversions.length) {
      host.innerHTML =
        '<div class="card"><p class="muted" style="margin:0;">No saved conversions yet. Run a conversion in the <a href="/converter/">Firewall Converter</a> or <a href="/cloud-converter/">Cloud Converter</a> while signed in to track it here.</p></div>';
      return;
    }
    host.innerHTML = currentConversions
      .map(function (c, idx) {
        var kindLabel = c.kind === 'cloud' ? 'Cloud IaC' : 'Firewall CLI';
        return (
          '<div class="card" style="margin-bottom:14px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">' +
          '<div>' +
          '<span class="chip chip-accent" style="margin-right:6px;">' + esc(kindLabel) + '</span>' +
          '<strong>' + esc(c.title) + '</strong>' +
          '<div class="small muted" style="margin-top:4px;">' + esc(c.source_vendor) + ' &rarr; ' + esc(c.target_vendor) + ' · ' + esc(c.created_at) + ' UTC</div>' +
          '</div>' +
          '<div class="btn-row">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-dl-conv="' + idx + '">Download Masked Draft</button>' +
          '<button type="button" class="btn btn-danger btn-sm" data-del-conv="' + esc(c.id) + '">Delete</button>' +
          '</div>' +
          '</div>' +
          (c.masked_output
            ? '<details style="margin-top:10px;"><summary class="small" style="cursor:pointer;color:var(--accent);font-weight:600;">Preview masked output</summary><pre class="code-viewer" style="margin-top:8px;max-height:240px;">' +
              esc(c.masked_output.slice(0, 4000)) +
              '</pre></details>'
            : '') +
          '</div>'
        );
      })
      .join('');

    host.querySelectorAll('[data-dl-conv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var c = currentConversions[Number(btn.getAttribute('data-dl-conv'))];
        if (!c) return;
        var ext = c.kind === 'cloud' ? 'tf' : 'txt';
        downloadText('techclick-' + c.source_vendor + '-to-' + c.target_vendor + '.' + ext, c.masked_output || '# Empty');
      });
    });

    host.querySelectorAll('[data-del-conv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-del-conv');
        fetch('/api/history/conversion/' + encodeURIComponent(id), { method: 'DELETE', credentials: 'include' })
          .then(function (r) { return r.json(); })
          .then(function () {
            showStatus('Conversion record deleted.', 'ok');
            loadAll();
          })
          .catch(function () { showStatus('Failed to delete record.', 'err'); });
      });
    });
  }

  function renderChats(list) {
    var host = $('pf-chat-list');
    if (!host) return;
    if (!list || !list.length) {
      host.innerHTML = '<div class="card"><p class="muted" style="margin:0;">No saved chatbot conversations yet. Click <strong>Ask TechClick AI</strong> in the bottom-right corner to ask a firewall or cloud question.</p></div>';
      return;
    }
    host.innerHTML = list
      .map(function (m) {
        var isUser = m.role === 'user';
        return (
          '<div class="card" style="margin-bottom:10px;padding:14px 16px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
          '<div><span class="chip ' + (isUser ? 'chip-accent' : 'chip-ok') + '">' + (isUser ? 'You' : 'TechClick AI') + '</span> <span class="small muted">' + esc(m.created_at) + ' UTC</span></div>' +
          '<button type="button" class="btn btn-danger btn-sm" data-del-chat="' + esc(m.id) + '">Delete</button>' +
          '</div>' +
          '<div class="small" style="white-space:pre-wrap;">' + esc(m.message) + '</div>' +
          '</div>'
        );
      })
      .join('');

    host.querySelectorAll('[data-del-chat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-del-chat');
        fetch('/api/history/chat/' + encodeURIComponent(id), { method: 'DELETE', credentials: 'include' })
          .then(function (r) { return r.json(); })
          .then(function () {
            showStatus('Chat entry deleted.', 'ok');
            loadAll();
          })
          .catch(function () { showStatus('Failed to delete chat entry.', 'err'); });
      });
    });
  }

  function loadAll() {
    fetch('/api/me', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (me) {
        if (loadingEl) loadingEl.style.display = 'none';
        if (!me || !me.authenticated) {
          if (guestEl) guestEl.style.display = 'block';
          appEl.style.display = 'none';
          return;
        }
        if (guestEl) guestEl.style.display = 'none';
        appEl.style.display = 'block';
        $('pf-name').textContent = me.user.name || 'TechClick User';
        $('pf-email').textContent = me.user.email || '';
        $('pf-conv-count').textContent = String(me.counts?.conversions || 0);
        $('pf-chat-count').textContent = String(me.counts?.chats || 0);
        $('pf-save-toggle').checked = Boolean(me.prefs?.save_history);
        if (me.user.isAdmin && $('pf-admin-card')) {
          $('pf-admin-card').style.display = 'block';
        }
        return fetch('/api/history', { credentials: 'include' })
          .then(function (r) { return r.json(); })
          .then(function (h) {
            renderConversions(h.conversions || []);
            renderChats(h.chats || []);
          });
      })
      .catch(function () {
        if (loadingEl) loadingEl.textContent = 'Could not load session. Please refresh.';
      });
  }

  var toggle = $('pf-save-toggle');
  if (toggle) {
    toggle.addEventListener('change', function () {
      fetch('/api/prefs', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ save_history: toggle.checked }),
      })
        .then(function (r) { return r.json(); })
        .then(function () {
          showStatus(toggle.checked ? 'History saving enabled (masked drafts only).' : 'History saving paused.', 'ok');
        })
        .catch(function () { showStatus('Failed to update preference.', 'err'); });
    });
  }

  var delAllBtn = $('pf-delete-all-btn');
  if (delAllBtn) {
    delAllBtn.addEventListener('click', function () {
      if (!window.confirm('Permanently delete ALL your saved conversions, chatbot history, and preferences on migrate.techclick.in? This cannot be undone.')) {
        return;
      }
      fetch('/api/me/data', { method: 'DELETE', credentials: 'include' })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          var d = res.deleted || {};
          showStatus(
            'All your data was permanently deleted (' + (d.conversions || 0) + ' conversions, ' + (d.chats || 0) + ' chat messages).',
            'ok'
          );
          loadAll();
        })
        .catch(function () { showStatus('Delete failed. Please try again.', 'err'); });
    });
  }

  var crawlBtn = $('pf-crawl-btn');
  if (crawlBtn) {
    crawlBtn.addEventListener('click', function () {
      var out = $('pf-crawl-out');
      crawlBtn.disabled = true;
      crawlBtn.textContent = 'Crawling TechClick sites…';
      fetch('/api/admin/crawl', { method: 'POST', credentials: 'include' })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (out) {
            out.style.display = 'block';
            out.textContent = JSON.stringify(res, null, 2);
          }
          showStatus('Knowledge crawl finished: ' + (res.totalChunks || 0) + ' chunks indexed.', 'ok');
        })
        .catch(function (e) { showStatus('Crawl failed: ' + e.message, 'err'); })
        .finally(function () {
          crawlBtn.disabled = false;
          crawlBtn.textContent = 'Run Knowledge Crawl Now';
        });
    });
  }

  loadAll();
})();
