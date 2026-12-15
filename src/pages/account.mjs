// Login (/login/) and User Profile & History (/profile/) Pages for migrate.techclick.in
import { SITE } from '../data/site.mjs';
import { renderPage, esc } from '../components/layout.mjs';

const DEFAULT_NEXT = `${SITE.baseUrl}/profile/`;
const LOGIN_SSO_URL = `https://auth.techclick.in/login?next=${encodeURIComponent(DEFAULT_NEXT)}`;
const GOOGLE_SSO_URL = `https://auth.techclick.in/api/login/google/start?next=${encodeURIComponent(DEFAULT_NEXT)}`;
const MICROSOFT_SSO_URL = `https://auth.techclick.in/api/login/microsoft/start?next=${encodeURIComponent(DEFAULT_NEXT)}`;
const LOGOUT_SSO_URL = `https://auth.techclick.in/logout?next=${encodeURIComponent(SITE.baseUrl + '/')}`;

export function buildLoginPage() {
  const bodyHtml = `
  <section class="auth-section">
    <div class="wrap auth-shell">
      <div class="auth-info">
        <span class="eyebrow">TechClick Single Sign-On · Optional</span>
        <h1 class="auth-heading">One TechClick account.<br><span>Zero raw config uploads.</span></h1>
        <p class="auth-sub">Login is 100% optional. Use the Firewall &amp; Cloud converters anonymously anytime, or sign in to sync <strong>secret-masked</strong> drafts, AI chat history, and L3 migration tickets across devices.</p>

        <ul class="auth-benefits">
          <li>
            <span class="auth-benefit-ico" aria-hidden="true">
              <svg class="ico" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </span>
            <div>
              <strong>100% Browser-Side Parsing</strong>
              <span>Unmasked source configs stay inside your browser Web Worker and never touch our servers.</span>
            </div>
          </li>
          <li>
            <span class="auth-benefit-ico" aria-hidden="true">
              <svg class="ico" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <div>
              <strong>Automatic Secret Redaction</strong>
              <span>PSKs, passwords, SNMP communities, RADIUS/TACACS keys &amp; PEM blocks are stripped before saving.</span>
            </div>
          </li>
          <li>
            <span class="auth-benefit-ico" aria-hidden="true">
              <svg class="ico" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            </span>
            <div>
              <strong>Cross-Device History &amp; Support</strong>
              <span>Resume saved masked drafts, view AI chatbot Q&amp;As, and track your support tickets in <a href="/profile/">My Profile</a>.</span>
            </div>
          </li>
          <li>
            <span class="auth-benefit-ico" aria-hidden="true">
              <svg class="ico" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
            </span>
            <div>
              <strong>Opt-In Toggle &amp; 1-Click Wipe</strong>
              <span>Pause history saving anytime or permanently erase 100% of your records with one click.</span>
            </div>
          </li>
        </ul>

        <div class="auth-ecosystem">
          <span class="small muted">Works across TechClick:</span>
          <div class="auth-eco-chips">
            <span class="chip">ai.techclick.in</span>
            <span class="chip">simulator.techclick.in</span>
            <span class="chip">exam.techclick.in</span>
            <span class="chip">soc.techclick.in</span>
          </div>
        </div>
      </div>

      <div class="auth-card">
        <div class="auth-card-brand">
          <span class="brand-logo-wrap"><img src="${SITE.logoPath}" alt="${esc(SITE.logoAlt)}" width="110" height="36"></span>
          <span class="chip chip-accent">Single Sign-On</span>
        </div>

        <div id="login-already-box" class="auth-signed-in" style="display:none;" role="status"></div>

        <div id="login-guest-panel">
          <h2 class="auth-card-title">Sign in to Migration Studio</h2>
          <p class="auth-card-sub">Sign in with Email OTP, 2FA, Google, or Microsoft using your TechClick account.</p>

          <a id="sso-login-btn" class="auth-btn auth-btn-primary" href="${esc(LOGIN_SSO_URL)}">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            <span>Continue with TechClick SSO</span>
          </a>

          <div class="auth-divider" role="separator"><span>or continue with</span></div>

          <div class="auth-oauth-stack">
            <a id="sso-google-btn" class="auth-btn auth-btn-google" href="${esc(GOOGLE_SSO_URL)}">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.17-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.61z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.91-2.26c-.8.54-1.83.86-3.05.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.97 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.29-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/></svg>
              <span>Sign in with Google</span>
            </a>

            <a id="sso-microsoft-btn" class="auth-btn auth-btn-microsoft" href="${esc(MICROSOFT_SSO_URL)}">
              <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true"><rect x="1" y="1" width="9" height="9" fill="#f25022"/><rect x="11" y="1" width="9" height="9" fill="#7fba00"/><rect x="1" y="11" width="9" height="9" fill="#00a4ef"/><rect x="11" y="11" width="9" height="9" fill="#ffb900"/></svg>
              <span>Sign in with Microsoft</span>
            </a>
          </div>

          <p class="auth-signup-note">
            New to TechClick? <a id="sso-signup-btn" href="${esc(LOGIN_SSO_URL)}">Create a free account &rarr;</a>
          </p>
        </div>

        <div class="auth-card-foot">
          <span>Prefer anonymous mode?</span>
          <a href="/converter/">Open Converter without login &rarr;</a>
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Login | TechClick Firewall Migration Studio',
    description: 'Sign in with TechClick SSO, Google, or Microsoft to manage secret-masked firewall conversions, AI Q&As, and data deletion controls.',
    canonicalPath: '/login/',
    activeNav: '/login/',
    bodyHtml,
    noindex: true,
    extraScripts: ['/assets/profile-ui.js?v=20261215e'],
  });
}

export function buildProfilePage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:32px 0;">
    <div class="wrap">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>My Profile &amp; History</span></nav>
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;">
        <div>
          <span class="eyebrow">TechClick SSO Profile · Data Control</span>
          <h1>My Profile, History &amp; Privacy Controls</h1>
          <p class="lead" style="margin-bottom:0;">View your saved masked firewall/cloud conversions and chatbot Q&amp;A history, toggle history tracking, or permanently delete your data anytime.</p>
        </div>
        <div class="btn-row" id="profile-top-actions">
          <a class="btn btn-primary" href="/converter/">Open Converter</a>
          <a class="btn btn-secondary" href="https://auth.techclick.in/account" target="_blank" rel="noopener">TechClick Account ↗</a>
          <a class="btn btn-secondary" href="https://auth.techclick.in/logout?next=${encodeURIComponent(SITE.baseUrl + '/')}">Logout</a>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div id="profile-loading" class="callout">Loading your TechClick session…</div>

      <div id="profile-guest" class="card" style="display:none;max-width:680px;">
        <h2>You are not signed in</h2>
        <p class="muted">Sign in with your TechClick account to view your conversion history, chatbot history, and data deletion controls.</p>
        <div class="btn-row">
          <a class="btn btn-primary" href="${esc(LOGIN_SSO_URL)}">Sign In with TechClick SSO</a>
          <a class="btn btn-secondary" href="${esc(GOOGLE_SSO_URL)}">Sign In with Google</a>
          <a class="btn btn-secondary" href="/converter/">Use Converter Anonymously</a>
        </div>
      </div>

      <div id="profile-app" style="display:none;">
        <div id="profile-status" class="callout" style="display:none;" role="status"></div>

        <div class="grid-2" style="margin-bottom:20px;">
          <div class="card">
            <span class="chip chip-ok" style="margin-bottom:8px;">Signed In via TechClick SSO</span>
            <h2 id="pf-name" style="margin-bottom:4px;">—</h2>
            <p id="pf-email" class="small muted" style="margin:0 0 14px;">—</p>
            <label class="small" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input id="pf-save-toggle" type="checkbox" style="width:16px;height:16px;">
              <span>Auto-save secret-masked conversions &amp; chatbot Q&amp;As to my history</span>
            </label>
          </div>

          <div class="card">
            <h3 style="margin-bottom:10px;">Account Summary</h3>
            <div class="stat-grid" style="margin-bottom:0;">
              <div class="stat-box">
                <div class="stat-val" id="pf-conv-count">0</div>
                <div class="stat-lbl">Saved Conversions</div>
              </div>
              <div class="stat-box">
                <div class="stat-val" id="pf-chat-count">0</div>
                <div class="stat-lbl">Saved Chat Messages</div>
              </div>
            </div>
          </div>
        </div>

        <div id="pf-admin-card" class="card" style="display:none;margin-bottom:20px;border-color:var(--accent-border);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
            <div>
              <span class="chip chip-accent">Admin Dashboard</span>
              <strong style="margin-left:8px;">Support Tickets &amp; Knowledge Base</strong>
              <p class="small muted" style="margin:4px 0 0;">Manage customer support submissions from <code>/expert-migration/#support-form</code> and refresh the TechClick AI knowledge crawler.</p>
            </div>
            <div class="btn-row">
              <button id="pf-refresh-support-btn" type="button" class="btn btn-secondary btn-sm">Refresh Tickets</button>
              <button id="pf-crawl-btn" type="button" class="btn btn-primary btn-sm">Run Knowledge Crawl</button>
            </div>
          </div>
          <pre id="pf-crawl-out" class="code-viewer" style="display:none;margin-bottom:14px;max-height:200px;"></pre>

          <div id="admin-support">
            <div id="pf-admin-support-stats" class="stat-grid" style="margin-bottom:12px;"></div>
            <div class="btn-row" style="margin-bottom:12px;">
              <button type="button" class="btn btn-secondary btn-sm" data-sup-filter="">All</button>
              <button type="button" class="btn btn-secondary btn-sm" data-sup-filter="new">New</button>
              <button type="button" class="btn btn-secondary btn-sm" data-sup-filter="in_progress">In Progress</button>
              <button type="button" class="btn btn-secondary btn-sm" data-sup-filter="resolved">Resolved</button>
            </div>
            <div id="pf-admin-support-list"></div>
          </div>
        </div>

        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn active" data-pf-tab="conversions">Conversion History</button>
          <button type="button" class="tab-btn" data-pf-tab="chats">Chatbot History</button>
          <button type="button" class="tab-btn" data-pf-tab="tickets">My Support Tickets</button>
          <button type="button" class="tab-btn" data-pf-tab="privacy">Delete My Data</button>
        </div>

        <div id="pf-tab-conversions" class="tab-panel active">
          <div id="pf-conv-list"></div>
        </div>

        <div id="pf-tab-chats" class="tab-panel">
          <div id="pf-chat-list"></div>
        </div>

        <div id="pf-tab-tickets" class="tab-panel">
          <div id="pf-ticket-list"></div>
        </div>

        <div id="pf-tab-privacy" class="tab-panel">
          <div class="card" style="border-color:var(--err-border);">
            <h3 style="color:var(--err-text);">Permanent Data Deletion</h3>
            <p class="small muted">Clicking the button below permanently deletes <strong>all</strong> your saved firewall/cloud conversion drafts, chatbot Q&amp;A history, and preferences from <code>migrate.techclick.in</code> immediately. Your core TechClick SSO login account remains active.</p>
            <button id="pf-delete-all-btn" type="button" class="btn btn-danger">Delete All My Data Permanently</button>
          </div>
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'My Profile & Migration History | TechClick',
    description: 'Manage your secret-masked firewall conversion history, chatbot Q&As, and permanent data deletion controls on migrate.techclick.in.',
    canonicalPath: '/profile/',
    activeNav: '/profile/',
    bodyHtml,
    noindex: true,
    extraScripts: ['/assets/profile-ui.js?v=20261215e'],
  });
}
