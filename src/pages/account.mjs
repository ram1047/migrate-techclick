// Login (/login/) and User Profile & History (/profile/) Pages for migrate.techclick.in
import { SITE } from '../data/site.mjs';
import { renderPage, esc } from '../components/layout.mjs';

const LOGIN_SSO_URL = `https://auth.techclick.in/login?next=${encodeURIComponent(SITE.baseUrl + '/profile/')}`;
const SIGNUP_SSO_URL = `https://auth.techclick.in/signup?next=${encodeURIComponent(SITE.baseUrl + '/profile/')}`;

export function buildLoginPage() {
  const bodyHtml = `
  <section class="section inner-hero-bg" style="padding:36px 0;">
    <div class="wrap" style="max-width:860px;">
      <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>Login</span></nav>
      <span class="eyebrow">TechClick Single Sign-On (SSO) · Optional</span>
      <h1>Sign In to Track &amp; Manage Your Migration History</h1>
      <div class="answer-first" style="margin-bottom:0;">
        <strong>Privacy First:</strong> Login is completely optional. You can use the Firewall &amp; Cloud converters anonymously with zero uploads. Sign in only if you want to save <strong>secret-masked</strong> conversion drafts, review chatbot Q&amp;A history across devices, or manage and delete your saved data anytime.
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap" style="max-width:860px;">
      <div id="login-already-box" class="callout callout-ok" style="display:none;margin-bottom:18px;"></div>

      <div class="grid-2" style="gap:20px;">
        <div class="card">
          <span class="chip chip-accent" style="margin-bottom:10px;">One TechClick Account</span>
          <h2>Sign In with TechClick SSO</h2>
          <p class="small muted">Use your existing TechClick account (Google or Email OTP) — the same login used on <code>ai.techclick.in</code>, <code>simulator.techclick.in</code>, and <code>exam.techclick.in</code>.</p>
          <div class="btn-row" style="margin-top:16px;">
            <a id="sso-login-btn" class="btn btn-primary" href="${esc(LOGIN_SSO_URL)}">Continue to TechClick Login &rarr;</a>
            <a class="btn btn-secondary" href="${esc(SIGNUP_SSO_URL)}">Create Free Account</a>
          </div>
          <hr class="section-divider">
          <p class="small muted" style="margin:0;">Prefer 100% offline/anonymous mode? <a href="/converter/">Open Firewall Converter without login &rarr;</a></p>
        </div>

        <div class="card">
          <span class="chip chip-ok" style="margin-bottom:10px;">Full Data Control</span>
          <h2>What Gets Saved &amp; How You Delete It</h2>
          <ul class="small muted" style="padding-left:18px;margin:0;line-height:1.7;">
            <li><strong>Automatic Secret Redaction:</strong> PSKs, passwords, SNMP communities, RADIUS/TACACS keys, and PEM keys are stripped in your browser <em>before</em> anything is saved.</li>
            <li><strong>Opt-In History Toggle:</strong> Pause or resume saving conversion &amp; chatbot history anytime from your <a href="/profile/">Profile</a>.</li>
            <li><strong>1-Click Delete:</strong> Delete individual conversions/chats or wipe 100% of your stored records immediately via <strong>Delete All My Data</strong>.</li>
            <li><strong>Zero Raw Config Storage:</strong> Unmasked source configs never leave your browser Web Worker.</li>
          </ul>
        </div>
      </div>
    </div>
  </section>`;

  return renderPage({
    title: 'Login | TechClick Firewall Migration Studio',
    description: 'Sign in with TechClick SSO to track secret-masked firewall conversion history, chatbot Q&As, and manage or delete your data anytime.',
    canonicalPath: '/login/',
    activeNav: '/login/',
    bodyHtml,
    noindex: true,
    extraScripts: ['/assets/profile-ui.js?v=20261215c'],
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
          <a class="btn btn-secondary" href="${esc(SIGNUP_SSO_URL)}">Create Free Account</a>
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
    extraScripts: ['/assets/profile-ui.js?v=20261215c'],
  });
}
