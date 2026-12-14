// Unit tests for all 9 parsers, 7 generators, 9x7 round-trip matrix, secret masking, security analyzer & PDF output
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, TARGETS } from '../src/data/site.mjs';
import { detectVendor } from '../src/engine/model.mjs';
import { maskSecrets } from '../src/engine/sanitizer.mjs';
import { parseOnly, runConversion, runCloudConversion } from '../src/engine/pipeline.mjs';
import { buildConversionReportPdf } from '../src/engine/pdf-builder.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadSample(src) {
  return fs.readFileSync(path.join(ROOT, 'public', src.sampleFile.replace(/^\/+/, '')), 'utf8');
}

const TARGET_SYNTAX_CHECKS = {
  fortigate: (out) => out.includes('config firewall policy') && out.includes('end'),
  'palo-alto': (out) => out.includes('set rulebase security rules') && out.includes('<config version='),
  'cisco-asa': (out) => out.includes('access-list ') && out.includes('hostname '),
  checkpoint: (out) => out.includes('mgmt_cli add access-rule') && out.includes('mgmt_cli publish'),
  'juniper-srx': (out) => out.includes('set security policies from-zone') && out.includes('commit check'),
  pfsense: (out) => out.includes('<pfsense>') && out.includes('<filter>') && out.includes('</pfsense>'),
  sophos: (out) => out.includes('## SECTION 3: FIREWALL RULES') && out.includes('Position,Name,Status'),
};

test('Auto-detect identifies all 9 source vendor sample configs', () => {
  for (const src of SOURCES) {
    const raw = loadSample(src);
    const det = detectVendor(raw);
    assert.equal(det.vendor, src.id, `Expected auto-detect "${src.id}" for ${src.sampleFile}, got "${det.vendor}"`);
  }
});

test('Secret masking redacts PSKs, passwords, hashes, SNMP, TACACS, PEM keys, and optional public IPs', () => {
  const dirty = [
    'enable password SuperSecretPass99',
    'snmp-server community CorpSecretRo',
    'tacacs-server key MyTacacsSecretKey',
    'set psksecret ENC AABBCCDDEEFFGGHH1122334455667788',
    'ikev2 remote-authentication pre-shared-key UltraSecretPsk2026!',
    '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA123456\n-----END RSA PRIVATE KEY-----',
    'route outside 0.0.0.0 0.0.0.0 8.8.8.8 1',
    'hostname prod-hq-fw01',
  ].join('\n');

  const masked = maskSecrets(dirty, { maskPublicIps: true, maskHostnames: true });
  assert.ok(!masked.text.includes('SuperSecretPass99'), 'Password leaked');
  assert.ok(!masked.text.includes('CorpSecretRo'), 'SNMP community leaked');
  assert.ok(!masked.text.includes('MyTacacsSecretKey'), 'TACACS key leaked');
  assert.ok(!masked.text.includes('UltraSecretPsk2026!'), 'PSK leaked');
  assert.ok(!masked.text.includes('MIIEowIBAAKCAQEA123456'), 'PEM private key leaked');
  assert.ok(!masked.text.includes('8.8.8.8'), 'Public IP not masked when toggled on');
  assert.ok(!masked.text.includes('prod-hq-fw01'), 'Hostname not masked when toggled on');
  assert.ok(masked.summary.totalMasked >= 5, 'Expected >= 5 masked secrets');
});

test('Security analyzer flags any-any, disabled, duplicate, and unused objects on Cisco ASA sample', () => {
  const asaRaw = loadSample(SOURCES[0]);
  const parsed = parseOnly(asaRaw, 'cisco-asa');
  const cats = new Set(parsed.security.findings.map((f) => f.category));
  assert.ok(cats.has('Any-Any-Any Rule'), 'Should detect Any-Any-Any rule');
  assert.ok(cats.has('Disabled Rule'), 'Should detect inactive/disabled rule');
  assert.ok(cats.has('Duplicate Address Objects'), 'Should detect duplicate address objects');
  assert.ok(cats.has('Unused Address Objects'), 'Should detect unused address objects');
});

test('Full 9x7 = 63 round-trip matrix conversion + syntax validation + zero secret leakage', () => {
  const forbiddenSecrets = [
    'ExampleLabPass123!',
    'LabReadOnlyStr2026',
    'FakeTacacsSecret77',
    'LabVpnPskSecret2026!',
    'FakeCpVpnPsk2026!',
    'FakePaloPsk2026!',
    'FakeJuniperPsk2026!',
    'FakeSophosPsk2026!',
    'FakePfSensePsk2026!',
    'FakeIosPass2026!',
  ];

  for (const src of SOURCES) {
    const raw = loadSample(src);
    for (const tgt of TARGETS) {
      const res = runConversion(raw, src.id, tgt.id, {});
      assert.ok(res.stats.rules > 0, `${src.id} -> ${tgt.id}: expected >0 rules converted`);
      assert.ok(
        res.output.includes('Automated draft. Review and test in a lab before production.'),
        `${src.id} -> ${tgt.id}: missing mandatory draft disclaimer`
      );
      assert.ok(
        TARGET_SYNTAX_CHECKS[tgt.id](res.output),
        `${src.id} -> ${tgt.id}: generated output failed target syntax check`
      );
      for (const sec of forbiddenSecrets) {
        assert.ok(!res.output.includes(sec), `${src.id} -> ${tgt.id}: SECRET LEAKED (${sec})`);
      }
      assert.equal(res.guide.phases.length, 7, `${src.id} -> ${tgt.id}: expected 7 migration phases`);
    }
  }
});

test('Cloud converter parses AWS SG, Azure NSG, GCP FW & OCI SecList JSON and generates all 5 cloud IaC targets', () => {
  const cloudSamples = [
    ['aws-sg', 'samples/aws-sg.json'],
    ['azure-nsg', 'samples/azure-nsg.json'],
    ['gcp-firewall', 'samples/gcp-firewall.json'],
    ['oci-seclist', 'samples/oci-seclist.json'],
  ];
  const cloudTargets = ['aws-sg-nacl', 'aws-network-firewall', 'azure-nsg-fw', 'gcp-vpc-ngfw', 'oci-seclist-nsg'];

  for (const [vendor, rel] of cloudSamples) {
    const raw = fs.readFileSync(path.join(ROOT, 'public', rel), 'utf8');
    assert.equal(detectVendor(raw).vendor, vendor, `Expected auto-detect ${vendor}`);
    for (const ct of cloudTargets) {
      const res = runCloudConversion(raw, 'auto', ct);
      assert.ok(res.stats.convertedRules > 0, `${vendor} -> ${ct}: expected >0 cloud rules`);
      assert.ok(res.output.includes('Automated draft.'), `${vendor} -> ${ct}: missing draft disclaimer`);
      assert.ok(res.landingZoneAdvice.length > 20, `${vendor} -> ${ct}: missing landing zone advice`);
    }
  }
});

test('Local PDF generator produces valid %PDF-1.4 binary with TechClick logo & footer', () => {
  const raw = loadSample(SOURCES[0]);
  const res = runConversion(raw, 'cisco-asa', 'fortigate', {});
  const logoBytes = new Uint8Array(fs.readFileSync(path.join(ROOT, 'public', 'img', 'techclick_logo.jpg')));
  const pdf = buildConversionReportPdf(res, logoBytes);
  const head = Buffer.from(pdf.slice(0, 8)).toString('ascii');
  const tail = Buffer.from(pdf.slice(-16)).toString('ascii');
  assert.ok(head.startsWith('%PDF-1.4'), 'PDF must start with %PDF-1.4');
  assert.ok(tail.includes('%%EOF'), 'PDF must end with %%EOF');
  assert.ok(pdf.length > 5000, 'PDF with embedded logo should be >5KB');
});
