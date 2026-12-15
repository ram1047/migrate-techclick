// Lightweight UI chrome: theme toggle, mobile menu, home quick-paste transfer
(function () {
  var themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('tc_migrate_theme', next); } catch (_) {}
    });
  }

  var menuBtn = document.getElementById('mobile-menu-btn');
  var drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function () {
      var open = drawer.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Home quick-paste box -> passes config in-memory via window.name (never persisted to disk/localStorage)
  var homeForm = document.getElementById('home-quick-convert');
  if (homeForm) {
    homeForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = (document.getElementById('home-paste-input') || {}).value || '';
      var src = (document.getElementById('home-src-select') || {}).value || 'auto';
      var tgt = (document.getElementById('home-tgt-select') || {}).value || 'fortigate';
      if (text.trim()) {
        try {
          window.name = JSON.stringify({ tcMigrateDraft: true, text: text, source: src, target: tgt });
        } catch (_) {}
      }
      window.location.href = '/converter/?source=' + encodeURIComponent(src) + '&target=' + encodeURIComponent(tgt);
    });
  }

  // Support & Migration Request Form -> saves to D1 Admin Dashboard + sends Brevo email notification
  var enquiryForm = document.getElementById('expert-enquiry-form');
  if (enquiryForm) {
    enquiryForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = document.getElementById('ex-submit-btn');
      var statusEl = document.getElementById('support-form-status');
      var fd = new FormData(enquiryForm);
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Submitting ticket…';
      }
      if (statusEl) {
        statusEl.className = 'callout';
        statusEl.textContent = 'Submitting your support ticket…';
        statusEl.style.display = 'block';
      }
      fetch('/api/support', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: fd.get('name') || '',
          email: fd.get('email') || '',
          phone: fd.get('phone') || '',
          org: fd.get('org') || '',
          source_vendor: fd.get('source') || '',
          target_vendor: fd.get('target') || '',
          topic: fd.get('topic') || 'Firewall Migration Support',
          message: fd.get('notes') || '',
          page: window.location.pathname,
        }),
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (!res.ok || !res.data.ok) {
            if (statusEl) {
              statusEl.className = 'callout callout-err';
              statusEl.textContent = (res.data && res.data.error) || 'Could not submit ticket. Please try again.';
            }
            return;
          }
          enquiryForm.reset();
          if (statusEl) {
            statusEl.className = 'callout callout-ok';
            statusEl.innerHTML =
              '<strong>Ticket ' + String(res.data.ticketId || '') + ' submitted!</strong> ' +
              (res.data.emailSent ? 'Confirmation email sent &amp; TechClick L3 team notified. ' : 'Logged on TechClick Admin Dashboard. ') +
              '<a href="' + String(res.data.whatsappUrl || 'https://wa.me/919277229456') + '" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:600;">Fast-track on WhatsApp ↗</a>';
          }
        })
        .catch(function () {
          if (statusEl) {
            statusEl.className = 'callout callout-err';
            statusEl.textContent = 'Network error submitting ticket. Please try again or contact WhatsApp +91 92772 29456.';
          }
        })
        .finally(function () {
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'Submit Support Ticket';
          }
        });
    });
  }

  // Hydrate header Login / Profile button from TechClick SSO session
  var authSlot = document.getElementById('tc-auth-slot');
  if (authSlot) {
    fetch('/api/me', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.authenticated && data.user) {
          var label = String(data.user.name || 'Profile').split(' ')[0].slice(0, 14);
          authSlot.innerHTML = '';
          var a = document.createElement('a');
          a.className = 'btn btn-primary btn-sm';
          a.href = '/profile/';
          a.textContent = label + ' · Profile';
          authSlot.appendChild(a);
        }
      })
      .catch(function () {});
  }
})();
