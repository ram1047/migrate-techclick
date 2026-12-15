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

  // Handle /login/ page: safe ?next= propagation + auto-detect active session
  var loginAlready = $('login-already-box');
  if (loginAlready) {
    var defaultNext = window.location.origin + '/profile/';
    var safeNext = defaultNext;
    try {
      var qs = new URLSearchParams(window.location.search);
      var rawNext = (qs.get('next') || '').trim();
      if (rawNext) {
        if (rawNext.startsWith('/') && !rawNext.startsWith('//')) {
          safeNext = window.location.origin + rawNext;
        } else {
          var parsed = new URL(rawNext);
          if (parsed.origin === window.location.origin) {
            safeNext = parsed.href;
          }
        }
      }
    } catch (_) {}

    var encNext = encodeURIComponent(safeNext);
    var ssoBtn = $('sso-login-btn');
    var signupBtn = $('sso-signup-btn');
    var googleBtn = $('sso-google-btn');
    var msBtn = $('sso-microsoft-btn');
    if (ssoBtn) ssoBtn.href = 'https://auth.techclick.in/login?next=' + encNext;
    if (signupBtn) signupBtn.href = 'https://auth.techclick.in/login?next=' + encNext;
    if (googleBtn) googleBtn.href = 'https://auth.techclick.in/api/login/google/start?next=' + encNext;
    if (msBtn) msBtn.href = 'https://auth.techclick.in/api/login/microsoft/start?next=' + encNext;

    fetch('/api/me', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.authenticated && d.user) {
          var guestPanel = $('login-guest-panel');
          if (guestPanel) guestPanel.style.display = 'none';
          var logoutUrl = 'https://auth.techclick.in/logout?next=' + encodeURIComponent(window.location.origin + '/login/');
          loginAlready.innerHTML =
            '<span class="chip chip-ok" style="margin-bottom:10px;">Active TechClick Session</span>' +
            '<h2 class="auth-card-title" style="margin-bottom:4px;">Welcome back, ' + esc(d.user.name) + '</h2>' +
            '<p class="auth-card-sub" style="margin-bottom:18px;">Signed in as <strong>' + esc(d.user.email) + '</strong></p>' +
            '<div class="auth-oauth-stack">' +
            '<a class="auth-btn auth-btn-primary" href="/profile/">Open My Profile &amp; History &rarr;</a>' +
            '<a class="auth-btn auth-btn-secondary" href="/converter/">Open Firewall Converter</a>' +
            '<a class="auth-btn auth-btn-ghost" href="' + esc(logoutUrl) + '">Sign out of TechClick</a>' +
            '</div>';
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

  function renderTickets(list) {
    var host = $('pf-ticket-list');
    if (!host) return;
    if (!list || !list.length) {
      host.innerHTML = '<div class="card"><p class="muted" style="margin:0;">No support tickets submitted yet. Need help? <a href="/expert-migration/#support-form">Submit a Support Ticket &rarr;</a></p></div>';
      return;
    }
    host.innerHTML = list
      .map(function (t) {
        var chipCls = t.status === 'resolved' ? 'chip-ok' : t.status === 'in_progress' ? 'chip-warn' : 'chip-accent';
        return (
          '<div class="card" style="margin-bottom:12px;padding:14px 16px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;">' +
          '<div><strong>' + esc(t.id) + '</strong> · ' + esc(t.topic) + ' <span class="chip ' + chipCls + '" style="margin-left:6px;">' + esc(t.status) + '</span></div>' +
          '<span class="small muted">' + esc(t.created_at) + ' UTC</span>' +
          '</div>' +
          '<div class="small muted" style="margin-bottom:6px;">' + esc(t.source_vendor || '-') + ' &rarr; ' + esc(t.target_vendor || '-') + '</div>' +
          '<div class="small" style="white-space:pre-wrap;">' + esc(t.message) + '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  var activeAdminFilter = '';
  function loadAdminSupport(statusFilter) {
    activeAdminFilter = statusFilter || '';
    var listHost = $('pf-admin-support-list');
    var statsHost = $('pf-admin-support-stats');
    if (!listHost) return;
    listHost.innerHTML = '<p class="small muted">Loading support tickets…</p>';
    var qs = activeAdminFilter ? '?status=' + encodeURIComponent(activeAdminFilter) : '';
    fetch('/api/admin/support' + qs, { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) {
          listHost.innerHTML = '<p class="small muted">Could not load admin tickets.</p>';
          return;
        }
        var c = data.counts || {};
        if (statsHost) {
          statsHost.innerHTML =
            '<div class="stat-box"><div class="stat-val">' + (c.total || 0) + '</div><div class="stat-lbl">Total Tickets</div></div>' +
            '<div class="stat-box"><div class="stat-val">' + (c.new || 0) + '</div><div class="stat-lbl">New</div></div>' +
            '<div class="stat-box"><div class="stat-val">' + (c.in_progress || 0) + '</div><div class="stat-lbl">In Progress</div></div>' +
            '<div class="stat-box"><div class="stat-val">' + (c.resolved || 0) + '</div><div class="stat-lbl">Resolved</div></div>';
        }
        var reqs = data.requests || [];
        if (!reqs.length) {
          listHost.innerHTML = '<p class="small muted">No support tickets in this view.</p>';
          return;
        }
        listHost.innerHTML = reqs
          .map(function (r) {
            var chipCls = r.status === 'resolved' ? 'chip-ok' : r.status === 'in_progress' ? 'chip-warn' : 'chip-accent';
            var waNum = String(r.phone || '').replace(/[^0-9]/g, '');
            return (
              '<div class="card" style="margin-bottom:12px;padding:14px 16px;background:var(--bg-tint);">' +
              '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:6px;">' +
              '<div><strong>' + esc(r.id) + '</strong> · ' + esc(r.topic) + ' ' +
              '<span class="chip ' + chipCls + '">' + esc(r.status) + '</span> ' +
              (r.email_sent ? '<span class="chip chip-ok">Email Sent</span>' : '<span class="chip chip-warn">Email Pending</span>') +
              '</div><span class="small muted">' + esc(r.created_at) + ' UTC</span></div>' +
              '<div class="small" style="margin-bottom:6px;"><strong>' + esc(r.name) + '</strong> &lt;<a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a>&gt;' +
              (r.phone ? ' · ' + esc(r.phone) : '') + (r.org ? ' · ' + esc(r.org) : '') + '</div>' +
              '<div class="small muted" style="margin-bottom:8px;">Platforms: ' + esc(r.source_vendor || '-') + ' &rarr; ' + esc(r.target_vendor || '-') + ' · Page: ' + esc(r.page_url || '/') + '</div>' +
              '<div class="small" style="white-space:pre-wrap;padding:10px;border-radius:6px;background:var(--surface);border:1px solid var(--border);margin-bottom:10px;">' + esc(r.message) + '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
              '<select data-sup-status="' + esc(r.id) + '" style="width:auto;padding:6px 10px;">' +
              '<option value="new"' + (r.status === 'new' ? ' selected' : '') + '>New</option>' +
              '<option value="in_progress"' + (r.status === 'in_progress' ? ' selected' : '') + '>In Progress</option>' +
              '<option value="resolved"' + (r.status === 'resolved' ? ' selected' : '') + '>Resolved</option>' +
              '</select>' +
              '<input data-sup-notes="' + esc(r.id) + '" type="text" placeholder="Admin notes…" value="' + esc(r.admin_notes || '') + '" style="flex:1;min-width:160px;padding:6px 10px;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-sup-save="' + esc(r.id) + '">Save</button>' +
              (waNum ? '<a class="btn btn-secondary btn-sm" href="https://wa.me/' + esc(waNum) + '" target="_blank" rel="noopener">WhatsApp ↗</a>' : '') +
              '<button type="button" class="btn btn-danger btn-sm" data-sup-del="' + esc(r.id) + '">Delete</button>' +
              '</div></div>'
            );
          })
          .join('');

        listHost.querySelectorAll('[data-sup-save]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-sup-save');
            var st = listHost.querySelector('[data-sup-status="' + id + '"]');
            var nt = listHost.querySelector('[data-sup-notes="' + id + '"]');
            fetch('/api/admin/support/' + encodeURIComponent(id), {
              method: 'PATCH',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ status: st ? st.value : 'new', admin_notes: nt ? nt.value : '' }),
            })
              .then(function (r) { return r.json(); })
              .then(function () {
                showStatus('Ticket ' + id + ' updated.', 'ok');
                loadAdminSupport(activeAdminFilter);
              })
              .catch(function () { showStatus('Failed to update ticket.', 'err'); });
          });
        });

        listHost.querySelectorAll('[data-sup-del]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-sup-del');
            if (!window.confirm('Delete ticket ' + id + '?')) return;
            fetch('/api/admin/support/' + encodeURIComponent(id), { method: 'DELETE', credentials: 'include' })
              .then(function () {
                showStatus('Ticket ' + id + ' deleted.', 'ok');
                loadAdminSupport(activeAdminFilter);
              })
              .catch(function () { showStatus('Failed to delete ticket.', 'err'); });
          });
        });
      })
      .catch(function () { listHost.innerHTML = '<p class="small muted">Error loading support tickets.</p>'; });
  }

  document.querySelectorAll('[data-sup-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      loadAdminSupport(btn.getAttribute('data-sup-filter'));
    });
  });

  var refreshSupBtn = $('pf-refresh-support-btn');
  if (refreshSupBtn) {
    refreshSupBtn.addEventListener('click', function () { loadAdminSupport(activeAdminFilter); });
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
          loadAdminSupport(activeAdminFilter);
        }
        return fetch('/api/history', { credentials: 'include' })
          .then(function (r) { return r.json(); })
          .then(function (h) {
            renderConversions(h.conversions || []);
            renderChats(h.chats || []);
            renderTickets(h.tickets || []);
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
