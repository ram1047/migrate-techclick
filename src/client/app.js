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

  // Expert migration enquiry form -> composes WhatsApp message client-side (zero server storage)
  var enquiryForm = document.getElementById('expert-enquiry-form');
  if (enquiryForm) {
    enquiryForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(enquiryForm);
      var msg = [
        'Hi TechClick Firewall Migration Desk,',
        'Organisation: ' + (fd.get('org') || '-'),
        'Source Firewall: ' + (fd.get('source') || '-'),
        'Target Firewall: ' + (fd.get('target') || '-'),
        'Rule / Object Scale: ' + (fd.get('scale') || '-'),
        'Timeline: ' + (fd.get('timeline') || '-'),
        'Notes: ' + (fd.get('notes') || '-'),
      ].join('\n');
      window.open('https://wa.me/919277229456?text=' + encodeURIComponent(msg), '_blank', 'noopener');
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
