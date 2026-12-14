// Automatic secret detection & redaction + optional public IP / hostname masking
// Runs 100% locally in-memory BEFORE any output is displayed, copied, or exported.
import { isPrivateOrDocIp } from './model.mjs';

const SECRET_PATTERNS = [
  // PEM Private Keys & Certificates
  {
    name: 'Private Key / Certificate Block',
    regex: /-----BEGIN [A-Z0-9 ]*(PRIVATE KEY|CERTIFICATE)-----[\s\S]*?-----END [A-Z0-9 ]*(PRIVATE KEY|CERTIFICATE)-----/g,
    replace: '-----REDACTED-KEY-OR-CERTIFICATE-----',
  },
  // Cisco ASA / IOS / FortiGate / Juniper / Gaia passwords, PSKs, SNMP, RADIUS/TACACS
  {
    name: 'Pre-Shared Key',
    regex: /(\b(?:pre-shared-key|psksecret|preshared-key|shared-secret|ipsec-pre-shared-key)\s+(?:encrypted\s+)?)([^\s;"'<>\r\n]+)/gi,
    replace: '$1[REDACTED-PSK]',
  },
  {
    name: 'Encrypted / Plaintext Password',
    regex: /(\b(?:enable\s+password|enable\s+secret|passwd|password|enc-passwd|secret-key|auth-password|priv-password)\s+(?:\d+\s+|ENC\s+)?)([^\s;"'<>\r\n]+)/gi,
    replace: '$1[REDACTED-SECRET]',
  },
  {
    name: 'SNMP Community',
    regex: /(\b(?:snmp-server\s+community|set\s+community|community)\s+)([^\s;"'<>\r\n]+)/gi,
    replace: '$1[REDACTED-SNMP]',
  },
  {
    name: 'RADIUS / TACACS Key',
    regex: /(\b(?:tacacs-server\s+key|radius-server\s+key|server-key|key)\s+(?:\d+\s+)?)([^\s;"'<>\r\n]{4,})/gi,
    replace: '$1[REDACTED-KEY]',
  },
  {
    name: 'XML Secret / Password / Key Tag',
    regex: /(<(?:phash|password|pre-shared-key|psk|secret|shared-secret|bcrypt-hash|community|private-key|api-key|token)[^>]*>)([^<]+)(<\/(?:phash|password|pre-shared-key|psk|secret|shared-secret|bcrypt-hash|community|private-key|api-key|token)>)/gi,
    replace: '$1[REDACTED-SECRET]$3',
  },
  {
    name: 'JSON Secret / Password / API Key Field',
    regex: /("(?:password|secret|psk|pre_shared_key|api_key|apiKey|token|community|private_key)"\s*:\s*")([^"]+)(")/gi,
    replace: '$1[REDACTED-SECRET]$3',
  },
  {
    name: 'FortiGate ENC Hash',
    regex: /\bENC\s+[A-Za-z0-9+/=]{16,}/g,
    replace: 'ENC [REDACTED-HASH]',
  },
  {
    name: 'Unix / Cisco Crypt Hash',
    regex: /\$(?:1|5|6|9|2a|2b|2y)\$[A-Za-z0-9./$+=]{12,}/g,
    replace: '[REDACTED-HASH]',
  },
  {
    name: 'API Key / Bearer Token',
    regex: /\b(?:AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._\-]{16,})\b/g,
    replace: '[REDACTED-API-KEY]',
  },
];

export function maskSecrets(text, options = {}) {
  const { maskPublicIps = false, maskHostnames = false } = options;
  let output = String(text || '');
  const summary = { totalMasked: 0, byType: {}, publicIpsMasked: 0, hostnamesMasked: 0 };

  for (const rule of SECRET_PATTERNS) {
    let count = 0;
    output = output.replace(rule.regex, (...args) => {
      const match = args[0];
      if (match.includes('[REDACTED-')) return match;
      count++;
      if (typeof rule.replace === 'string') {
        return match.replace(new RegExp(rule.regex.source, rule.regex.flags.replace('g', '')), rule.replace);
      }
      return rule.replace(...args);
    });
    if (count > 0) {
      summary.byType[rule.name] = (summary.byType[rule.name] || 0) + count;
      summary.totalMasked += count;
    }
  }

  if (maskPublicIps) {
    const ipMap = new Map();
    let idx = 1;
    output = output.replace(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/g, (ip) => {
      // Skip subnet masks
      if (/^(?:255|254|252|248|240|224|192|128|0)\.(?:255|254|252|248|240|224|192|128|0)\.(?:255|254|252|248|240|224|192|128|0)\.(?:255|254|252|248|240|224|192|128|0)$/.test(ip)) {
        return ip;
      }
      if (isPrivateOrDocIp(ip)) return ip;
      if (!ipMap.has(ip)) {
        const oct3 = Math.floor(idx / 250) % 250;
        const oct4 = (idx % 250) + 1;
        ipMap.set(ip, `198.51.${100 + oct3}.${oct4}`);
        idx++;
      }
      summary.publicIpsMasked++;
      return ipMap.get(ip);
    });
  }

  if (maskHostnames) {
    let hCount = 0;
    output = output.replace(/(\b(?:hostname|set\s+hostname|host-name)\s+["']?)([A-Za-z0-9._-]+)(["']?)/gi, (_, p1, _h, p3) => {
      hCount++;
      return `${p1}fw-redacted-host${p3}`;
    });
    output = output.replace(/(<hostname>)([^<]+)(<\/hostname>)/gi, (_, p1, _h, p3) => {
      hCount++;
      return `${p1}fw-redacted-host${p3}`;
    });
    summary.hostnamesMasked = hCount;
  }

  return { text: output, summary };
}

export function maskModelStrings(model, options = {}) {
  const json = JSON.stringify(model);
  const res = maskSecrets(json, options);
  return { model: JSON.parse(res.text), summary: res.summary };
}
