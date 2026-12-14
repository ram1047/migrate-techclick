// Vendor-neutral intermediate firewall configuration model & helpers

export function createEmptyModel(sourceVendor = 'unknown') {
  return {
    meta: {
      sourceVendor,
      version: 'Unknown',
      hostname: 'firewall',
      detectedFormat: 'cli',
    },
    interfaces: [],      // { name, zone, ip, mask, cidr, vlan, description, enabled }
    zones: [],           // { name, interfaces: [], description }
    addressObjects: [],  // { name, type: 'host'|'subnet'|'range', value, mask, cidr, description }
    addressGroups: [],   // { name, members: [], description }
    fqdnObjects: [],     // { name, fqdn, description }
    serviceObjects: [],  // { name, protocol: 'tcp'|'udp'|'icmp'|'ip'|'other', port, srcPort, description }
    serviceGroups: [],   // { name, members: [], description }
    applications: [],    // { name, category, mappedEquivalents: {} }
    schedules: [],       // { name, type, days, startTime, endTime, raw }
    policies: [],        // { id, name, srcZone, dstZone, srcAddr: [], dstAddr: [], service: [], app: [], action: 'allow'|'deny', enabled, log, schedule, comment, raw }
    natRules: [],        // { id, name, type: 'source'|'destination'|'static'|'pat'|'twice', srcZone, dstZone, origSrc, origDst, origSvc, transSrc, transDst, transSvc, enabled, comment, raw }
    staticRoutes: [],    // { destination, mask, cidr, gateway, interface, distance, comment }
    dynamicRouting: [],  // { protocol: 'bgp'|'ospf'|'eigrp'|'rip', summary }
    vpn: {
      siteToSite: [],    // { name, peerIp, localSubnet, remoteSubnet, ikeVersion, encryption, dhGroup, interface, pskMasked }
      remoteAccess: [],  // { name, type, portalInterface, pool, auth, splitTunnel }
    },
    users: [],           // { username, role, authType }
    userGroups: [],      // { name, members: [] }
    logging: {
      syslogServers: [], // { ip, port, protocol, facility }
      logAllTraffic: false,
    },
    manualItems: [],     // { category, item, reason, suggestedFix }
    warnings: [],        // string[]
  };
}

export function maskToCidr(mask) {
  if (!mask) return 32;
  if (/^\d{1,2}$/.test(String(mask))) return Number(mask);
  const parts = String(mask).trim().split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return 32;
  return parts.reduce((acc, octet) => {
    let b = octet;
    let count = 0;
    while (b & 128) {
      count++;
      b = (b << 1) & 255;
    }
    return acc + count;
  }, 0);
}

export function cidrToMask(cidr) {
  const n = Math.max(0, Math.min(32, Number(cidr) || 0));
  const mask = [];
  let rem = n;
  for (let i = 0; i < 4; i++) {
    const bits = Math.min(8, rem);
    mask.push(bits === 0 ? 0 : (256 - Math.pow(2, 8 - bits)));
    rem -= bits;
  }
  return mask.join('.');
}

export function wildcardToMask(wildcard) {
  const parts = String(wildcard).trim().split('.').map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return '255.255.255.255';
  return parts.map((o) => 255 - o).join('.');
}

export function isPrivateOrDocIp(ip) {
  const m = String(ip).match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return true;
  const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 127 || a === 0 || a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  // RFC 5737 documentation ranges
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

export const WELL_KNOWN_PORTS = {
  http: { protocol: 'tcp', port: '80' },
  www: { protocol: 'tcp', port: '80' },
  https: { protocol: 'tcp', port: '443' },
  ssh: { protocol: 'tcp', port: '22' },
  telnet: { protocol: 'tcp', port: '23' },
  smtp: { protocol: 'tcp', port: '25' },
  dns: { protocol: 'udp', port: '53' },
  domain: { protocol: 'udp', port: '53' },
  ntp: { protocol: 'udp', port: '123' },
  snmp: { protocol: 'udp', port: '161' },
  ldap: { protocol: 'tcp', port: '389' },
  ldaps: { protocol: 'tcp', port: '636' },
  smb: { protocol: 'tcp', port: '445' },
  rdp: { protocol: 'tcp', port: '3389' },
  'ms-rdp': { protocol: 'tcp', port: '3389' },
  mysql: { protocol: 'tcp', port: '3306' },
  postgres: { protocol: 'tcp', port: '5432' },
  ftp: { protocol: 'tcp', port: '21' },
  syslog: { protocol: 'udp', port: '514' },
  bgp: { protocol: 'tcp', port: '179' },
  icmp: { protocol: 'icmp', port: 'any' },
  ping: { protocol: 'icmp', port: 'any' },
};

// Known cross-vendor application equivalents
export const APP_EQUIVALENTS = {
  'web-browsing': { fortigate: 'HTTP', 'palo-alto': 'web-browsing', checkpoint: 'http', 'juniper-srx': 'junos-http' },
  'ssl': { fortigate: 'SSL', 'palo-alto': 'ssl', checkpoint: 'https', 'juniper-srx': 'junos-https' },
  'dns': { fortigate: 'DNS', 'palo-alto': 'dns', checkpoint: 'dns', 'juniper-srx': 'junos-dns-udp' },
  'ssh': { fortigate: 'SSH', 'palo-alto': 'ssh', checkpoint: 'ssh', 'juniper-srx': 'junos-ssh' },
  'ms-rdp': { fortigate: 'RDP', 'palo-alto': 'ms-rdp', checkpoint: 'RDP', 'juniper-srx': 'junos-ms-rdp' },
  'ntp': { fortigate: 'NTP', 'palo-alto': 'ntp', checkpoint: 'ntp', 'juniper-srx': 'junos-ntp' },
  'smtp': { fortigate: 'SMTP', 'palo-alto': 'smtp', checkpoint: 'smtp', 'juniper-srx': 'junos-smtp' },
  'ping': { fortigate: 'PING', 'palo-alto': 'ping', checkpoint: 'icmp-proto', 'juniper-srx': 'junos-ping' },
  'office365': { fortigate: 'Microsoft.Office.365', 'palo-alto': 'office365-base', checkpoint: 'Office365', 'juniper-srx': 'junos:OFFICE365' },
};

// Target naming limits & sanitization with full rename log
const TARGET_NAME_RULES = {
  fortigate: { maxLen: 63, pattern: /[^A-Za-z0-9._-]/g },
  'palo-alto': { maxLen: 63, pattern: /[^A-Za-z0-9._-]/g },
  'cisco-asa': { maxLen: 64, pattern: /[^A-Za-z0-9._-]/g },
  checkpoint: { maxLen: 64, pattern: /[^A-Za-z0-9._-]/g },
  'juniper-srx': { maxLen: 63, pattern: /[^A-Za-z0-9_-]/g },
  pfsense: { maxLen: 31, pattern: /[^A-Za-z0-9_]/g },
  sophos: { maxLen: 50, pattern: /[^A-Za-z0-9._ -]/g },
};

export function createNameSanitizer(targetVendor) {
  const rule = TARGET_NAME_RULES[targetVendor] || { maxLen: 63, pattern: /[^A-Za-z0-9._-]/g };
  const renameMap = new Map();
  const renameLog = [];
  const used = new Set();

  function sanitize(original, category = 'object') {
    const raw = String(original || '').trim();
    if (!raw) return 'unnamed';
    if (['any', 'all', 'ANY', 'ALL'].includes(raw)) return raw;
    if (renameMap.has(raw)) return renameMap.get(raw);

    let clean = raw.replace(rule.pattern, '_').replace(/^[^A-Za-z0-9]+/, '');
    if (!clean) clean = `${category}_obj`;
    if (clean.length > rule.maxLen) {
      clean = clean.slice(0, rule.maxLen - 4) + '_' + String(used.size + 1).padStart(3, '0');
    }
    let candidate = clean;
    let suffix = 1;
    while (used.has(candidate.toLowerCase())) {
      const tag = `_${suffix++}`;
      candidate = clean.slice(0, rule.maxLen - tag.length) + tag;
    }
    used.add(candidate.toLowerCase());
    renameMap.set(raw, candidate);
    if (candidate !== raw) {
      renameLog.push({ category, original: raw, renamed: candidate, reason: `Sanitised for ${targetVendor} naming rules (max ${rule.maxLen} chars)` });
    }
    return candidate;
  }

  return { sanitize, renameLog };
}

export function detectVendor(text) {
  const sample = String(text || '').slice(0, 40000);
  const trimmed = sample.trim();
  if (!trimmed) return { vendor: 'unknown', version: 'Unknown', format: 'empty', confidence: 'low' };

  // Palo Alto XML
  if (/<config[\s>]/i.test(sample) && (/<devices>/i.test(sample) || /<rulebase>/i.test(sample) || /<vsys>/i.test(sample))) {
    const vm = sample.match(/version="([^"]+)"/i);
    return { vendor: 'palo-alto', version: vm ? `PAN-OS ${vm[1]}` : 'PAN-OS XML', format: 'xml', confidence: 'high' };
  }
  // pfSense / OPNsense XML
  if (/<pfsense[\s>]/i.test(sample) || /<opnsense[\s>]/i.test(sample)) {
    const isOpn = /<opnsense/i.test(sample);
    const vm = sample.match(/<version>([^<]+)<\/version>/i);
    return { vendor: 'pfsense', version: `${isOpn ? 'OPNsense' : 'pfSense'} ${vm ? vm[1] : ''}`.trim(), format: 'xml', confidence: 'high' };
  }
  // Sophos XG/SFOS XML
  if (/<Configuration[\s>]/i.test(sample) && (/<FirewallRule>/i.test(sample) || /<IPHost>/i.test(sample) || /APIVersion=/i.test(sample))) {
    const vm = sample.match(/APIVersion="([^"]+)"/i);
    return { vendor: 'sophos', version: vm ? `SFOS API ${vm[1]}` : 'Sophos XG/SFOS XML', format: 'xml', confidence: 'high' };
  }
  // Cloud JSON formats (AWS SG, Azure NSG, GCP Firewall, OCI Security List)
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    if (/"SecurityGroups"|"IpPermissions"/i.test(sample)) {
      return { vendor: 'aws-sg', version: 'AWS Security Group / NACL JSON', format: 'json', confidence: 'high' };
    }
    if (/"securityRules"|"destinationPortRange"|"sourceAddressPrefix"/i.test(sample)) {
      return { vendor: 'azure-nsg', version: 'Azure NSG JSON / ARM', format: 'json', confidence: 'high' };
    }
    if (/"sourceRanges"|"IPProtocol"|"direction"\s*:\s*"INGRESS"/i.test(sample)) {
      return { vendor: 'gcp-firewall', version: 'GCP VPC Firewall JSON', format: 'json', confidence: 'high' };
    }
    if (/"ingress-security-rules"|"ingressSecurityRules"/i.test(sample)) {
      return { vendor: 'oci-seclist', version: 'OCI Security List / NSG JSON', format: 'json', confidence: 'high' };
    }
    if (/"access-rules"|"rulebase"|"objects"|"uid"|"layer"/i.test(sample)) {
      return { vendor: 'checkpoint', version: 'Check Point R8x JSON', format: 'json', confidence: 'high' };
    }
  }
  // FortiGate CLI
  if (/config\s+(system\s+interface|firewall\s+policy|firewall\s+address|router\s+static)/i.test(sample)) {
    const vm = sample.match(/#config-version=([^\n:]+)/i);
    return { vendor: 'fortigate', version: vm ? vm[1].trim() : 'FortiOS CLI', format: 'cli', confidence: 'high' };
  }
  // Palo Alto set CLI
  if (/^set\s+(rulebase|address|service|network\s+interface|zone|vsys)/im.test(sample)) {
    return { vendor: 'palo-alto', version: 'PAN-OS set CLI', format: 'set-cli', confidence: 'high' };
  }
  // Juniper SRX (set or hierarchical)
  if (/^set\s+security\s+(zones|policies|nat|address-book|ike|ipsec)/im.test(sample) || (/security\s*\{/i.test(sample) && /zones\s*\{/i.test(sample))) {
    const vm = sample.match(/version\s+([0-9A-Za-z.\-]+);/i);
    return { vendor: 'juniper-srx', version: vm ? `Junos ${vm[1]}` : 'Junos SRX', format: /^set\s+/m.test(sample) ? 'set-cli' : 'hierarchical', confidence: 'high' };
  }
  // Check Point Gaia CLI / mgmt_cli / CSV
  if (/^(set\s+interface\s+\S+\s+ipv4-address|add\s+(host|network|access-rule|nat-rule)|set\s+static-route)/im.test(sample) || (/^"No\.","Name","Source","Destination"/im.test(sample))) {
    return { vendor: 'checkpoint', version: 'Check Point Gaia / R8x', format: /^"No\."/m.test(sample) ? 'csv' : 'cli', confidence: 'high' };
  }
  // Cisco ASA / FTD
  if (/^ASA Version/im.test(sample) || (/\bnameif\s+\S+/i.test(sample) && /\bsecurity-level\s+\d+/i.test(sample)) || /^object\s+(network|service)\s+/im.test(sample)) {
    const vm = sample.match(/ASA Version\s+([^\r\n]+)/i);
    return { vendor: 'cisco-asa', version: vm ? `ASA ${vm[1].trim()}` : 'Cisco ASA / FTD', format: 'cli', confidence: 'high' };
  }
  // iptables / nftables
  if (/^\*(filter|nat|mangle)/m.test(sample) || /^-A\s+(INPUT|FORWARD|OUTPUT|PREROUTING|POSTROUTING)/m.test(sample) || /table\s+(inet|ip|ip6)\s+\S+\s*\{/i.test(sample)) {
    const isNft = /table\s+(inet|ip|ip6)\s+\S+\s*\{/i.test(sample);
    return { vendor: 'iptables', version: isNft ? 'nftables ruleset' : 'iptables-save', format: isNft ? 'nft' : 'iptables-save', confidence: 'high' };
  }
  // Cisco IOS / IOS-XE
  if (/^ip\s+access-list\s+(extended|standard)/im.test(sample) || /^access-list\s+\d+\s+(permit|deny)/im.test(sample) || /^ip\s+nat\s+inside\s+source/im.test(sample)) {
    const vm = sample.match(/^version\s+([0-9.]+)/im);
    return { vendor: 'cisco-ios', version: vm ? `IOS ${vm[1]}` : 'Cisco IOS / IOS-XE', format: 'cli', confidence: 'medium' };
  }

  return { vendor: 'unknown', version: 'Unrecognised', format: 'text', confidence: 'low' };
}
