// Generates clean OG / Twitter social card SVG for migrate.techclick.in
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', 'public', 'img', 'og-default.svg');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0a1630"/>
      <stop offset="100%" stop-color="#112247"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="48" y="48" width="1104" height="534" rx="18" fill="none" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="2"/>
  <rect x="84" y="92" width="320" height="36" rx="18" fill="#38bdf8" fill-opacity="0.18"/>
  <text x="104" y="116" font-family="Inter,Arial,sans-serif" font-size="16" font-weight="700" fill="#38bdf8">100% BROWSER-SIDE • ZERO UPLOAD</text>
  <text x="84" y="210" font-family="Inter,Arial,sans-serif" font-size="54" font-weight="700" fill="#f8fafc">TechClick Firewall</text>
  <text x="84" y="276" font-family="Inter,Arial,sans-serif" font-size="54" font-weight="700" fill="#38bdf8">Migration Studio</text>
  <text x="84" y="344" font-family="Inter,Arial,sans-serif" font-size="25" fill="#cbd5e1">Convert Cisco ASA, Check Point, FortiGate, Palo Alto, Juniper SRX,</text>
  <text x="84" y="380" font-family="Inter,Arial,sans-serif" font-size="25" fill="#cbd5e1">Sophos XG, pfSense, Cisco IOS &amp; iptables — privately in your browser.</text>
  <rect x="84" y="438" width="1032" height="1" fill="#38bdf8" fill-opacity="0.25"/>
  <text x="84" y="492" font-family="Inter,Arial,sans-serif" font-size="22" font-weight="600" fill="#86efac">Auto Secret Masking • Security Findings • 7-Phase Runbook • PDF Report</text>
  <text x="84" y="544" font-family="Inter,Arial,sans-serif" font-size="20" fill="#93c5fd">migrate.techclick.in  |  TechClick Infosec Private Limited</text>
</svg>
`;

fs.writeFileSync(OUT, svg, 'utf8');
console.log('Generated public/img/og-default.svg');
