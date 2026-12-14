// Generates all 12 free downloadable Migration Checklist PDFs in public/guides-pdf/
// Uses official TechClick logo top-right + TechClick contact footer on every page.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from '../src/data/guides.mjs';
import { ALL_ACADEMY_GUIDES } from '../src/data/academy-track-4-soc.mjs';
import { buildPdfUint8Array, wrapLines } from '../src/engine/pdf-builder.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'guides-pdf');
const ACAD_DIR = path.join(ROOT, 'public', 'academy-pdf');
const LOGO_JPG = path.join(ROOT, 'public', 'img', 'techclick_logo.jpg');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(ACAD_DIR, { recursive: true });
const logoBytes = fs.existsSync(LOGO_JPG) ? new Uint8Array(fs.readFileSync(LOGO_JPG)) : null;

for (const g of GUIDES) {
  const lines = [];
  const heading = (t) => {
    lines.push({ text: '', gap: 8 });
    lines.push({ text: t, bold: true, size: 11.5, color: '0.10 0.34 0.86', gap: 16 });
  };
  const bullet = (t, prefix = '[ ] ') => {
    wrapLines(prefix + t, 86).forEach((l) => lines.push({ text: l, size: 9.3, gap: 12.5 }));
  };

  heading('Migration Overview');
  bullet(g.summary, '');

  heading('Terminology Mapping');
  for (const [src, tgt, note] of g.terminology) {
    bullet(`${src}  -->  ${tgt}  (${note})`, '• ');
  }

  heading('7-Phase Migration Checklist');
  const checklist = [
    'Phase 1 (Pre-Migration): Export running config, routing table, ARP table, and active VPN SA summary.',
    'Phase 1 (Sizing & Firmware): Confirm target throughput with IPS/SSL inspection + recommended stable firmware.',
    'Phase 1 (Change Window): Freeze rule changes 48h prior; notify Network, Security, App Owners & ISP.',
    'Phase 2 (Design): Complete interface/zone mapping table, OOB management IPs, HA heartbeat, and VPN peer list.',
    'Phase 3 (Build Order): Load Interfaces -> Zones -> Objects -> Groups -> Services -> Policies -> NAT -> Routes -> VPN -> Syslog.',
    'Phase 4 (Lab Validation): Validate critical allow/deny rules, inbound VIP/DNAT, outbound PAT, VPN SAs, and SIEM logging.',
    'Phase 5 (Cutover): Execute cable/VLAN swap at T-00, clear core switch & ISP ARP/MAC tables at T+05, run smoke tests.',
    'Phase 6 (Rollback): Keep legacy firewall powered on and unchanged; pre-agree 20-minute P1 rollback trigger.',
    'Phase 7 (Post-Migration): Review hit-counts at Day 7 & Day 30, remove temporary rules, update HLD/LLD & CMDB.',
  ];
  for (const c of checklist) bullet(c, '[ ] ');

  heading('Common Pitfalls to Verify');
  for (const p of g.pitfalls) bullet(p, '[!] ');

  heading('Step-by-Step Workflow');
  g.steps.forEach((s, i) => bullet(s, `${i + 1}. `));

  const pdfBytes = buildPdfUint8Array({
    title: `${g.srcName} -> ${g.tgtName} Migration Checklist`,
    subtitle: 'TechClick Firewall Migration Studio | Free Printable Checklist (migrate.techclick.in)',
    lines,
    logoJpegBytes: logoBytes,
  });

  fs.writeFileSync(path.join(OUT_DIR, `${g.slug}-checklist.pdf`), pdfBytes);
}

console.log(`Generated ${GUIDES.length} checklist PDFs in public/guides-pdf/`);

// Also generate all 33 Academy Cheatsheet PDFs in public/academy-pdf/
for (const a of ALL_ACADEMY_GUIDES) {
  const lines = [];
  const heading = (t) => {
    lines.push({ text: '', gap: 7 });
    lines.push({ text: t, bold: true, size: 11.2, color: '0.10 0.34 0.86', gap: 15 });
  };
  const bullet = (t, prefix = '• ', mono = false) => {
    wrapLines(prefix + t, mono ? 78 : 86).forEach((l) => lines.push({ text: l, mono, size: mono ? 8.3 : 9.2, gap: 12 }));
  };

  heading('Learning Goal & Theory');
  bullet(a.goal, '');
  bullet(a.theory, '');

  if (a.sizing) {
    heading('Home-Lab VM Sizing');
    bullet(`CPU: ${a.sizing.cpu} | RAM: ${a.sizing.ram} | Disk: ${a.sizing.disk} | OS: ${a.sizing.os}`, '');
  }

  heading('Lab Commands Cheatsheet');
  a.steps.forEach((st, i) => {
    bullet(`${i + 1}. ${st.title}`, '');
    st.cmd.split('\n').forEach((cl) => bullet(cl, '   ', true));
  });

  heading('Verification & Common Fixes');
  a.verify.forEach((v) => bullet(v, '[ ] '));
  a.errors.forEach(([e, f]) => bullet(`${e} -> ${f}`, '[!] '));

  const pdfBytes = buildPdfUint8Array({
    title: `${a.title} — Cheatsheet`,
    subtitle: 'TechClick Learning Academy | Free Student Cheatsheet (migrate.techclick.in/academy)',
    lines,
    logoJpegBytes: logoBytes,
  });
  fs.writeFileSync(path.join(ACAD_DIR, `${a.slug}-cheatsheet.pdf`), pdfBytes);
}
console.log(`Generated ${ALL_ACADEMY_GUIDES.length} academy cheatsheet PDFs in public/academy-pdf/`);
