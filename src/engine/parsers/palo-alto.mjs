// Palo Alto PAN-OS Parser (XML <config> AND set CLI format)
import { createEmptyModel, cidrToMask } from '../model.mjs';

function extractBlocks(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
}

function extractEntries(xml) {
  const re = /<entry\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/entry>/gi;
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push({ name: m[1], body: m[2] });
  return out;
}

function tagVal(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? m[1].trim() : '';
}

function membersOf(xml, parentTag) {
  const block = parentTag ? tagVal(xml, parentTag) : xml;
  const out = [];
  const re = /<member>([^<]+)<\/member>/gi;
  let m;
  while ((m = re.exec(block))) out.push(m[1].trim());
  return out;
}

export function parsePaloAlto(rawText) {
  const model = createEmptyModel('palo-alto');
  const text = String(rawText || '').trim();

  // XML mode
  if (text.startsWith('<')) {
    model.meta.detectedFormat = 'xml';
    const vm = text.match(/version="([^"]+)"/i);
    if (vm) model.meta.version = `PAN-OS ${vm[1]}`;
    const hn = tagVal(text, 'hostname');
    if (hn) model.meta.hostname = hn;

    // Zones
    for (const zBlock of extractBlocks(text, 'zone')) {
      for (const e of extractEntries(zBlock)) {
        const ifaces = membersOf(e.body, 'layer3');
        model.zones.push({ name: e.name, interfaces: ifaces, description: '' });
      }
    }

    // Interfaces (layer3 ethernet)
    for (const ethBlock of extractBlocks(text, 'ethernet')) {
      for (const e of extractEntries(ethBlock)) {
        const ipEntry = extractEntries(tagVal(e.body, 'ip'))[0];
        const cidr = ipEntry ? ipEntry.name : '';
        const [ip, bits] = cidr.split('/');
        const zone = model.zones.find((z) => z.interfaces.includes(e.name))?.name || e.name;
        model.interfaces.push({
          name: e.name, zone, ip: ip || '', mask: bits ? cidrToMask(bits) : '', cidr,
          vlan: '', description: tagVal(e.body, 'comment'), enabled: true,
        });
      }
    }

    // Addresses
    for (const addrBlock of extractBlocks(text, 'address')) {
      for (const e of extractEntries(addrBlock)) {
        const netmask = tagVal(e.body, 'ip-netmask');
        const range = tagVal(e.body, 'ip-range');
        const fqdn = tagVal(e.body, 'fqdn');
        const desc = tagVal(e.body, 'description');
        if (fqdn) {
          model.fqdnObjects.push({ name: e.name, fqdn, description: desc });
        } else if (range) {
          model.addressObjects.push({ name: e.name, type: 'range', value: range, mask: '', cidr: range, description: desc });
        } else if (netmask) {
          const [ip, bits = '32'] = netmask.split('/');
          model.addressObjects.push({
            name: e.name, type: Number(bits) === 32 ? 'host' : 'subnet',
            value: ip, mask: cidrToMask(bits), cidr: `${ip}/${bits}`, description: desc,
          });
        }
      }
    }

    // Address groups
    for (const grpBlock of extractBlocks(text, 'address-group')) {
      for (const e of extractEntries(grpBlock)) {
        model.addressGroups.push({ name: e.name, members: membersOf(e.body, 'static'), description: tagVal(e.body, 'description') });
      }
    }

    // Services
    for (const svcBlock of extractBlocks(text, 'service')) {
      if (/<rules>|<security>/.test(svcBlock)) continue;
      for (const e of extractEntries(svcBlock)) {
        const isTcp = /<tcp>/i.test(e.body);
        const isUdp = /<udp>/i.test(e.body);
        const port = tagVal(e.body, 'port') || 'any';
        if (isTcp || isUdp) {
          model.serviceObjects.push({ name: e.name, protocol: isTcp ? 'tcp' : 'udp', port, srcPort: '', description: tagVal(e.body, 'description') });
        }
      }
    }

    // Service groups
    for (const sgBlock of extractBlocks(text, 'service-group')) {
      for (const e of extractEntries(sgBlock)) {
        model.serviceGroups.push({ name: e.name, members: membersOf(e.body, 'members'), description: '' });
      }
    }

    // Security Rules
    let rid = 1;
    for (const secBlock of extractBlocks(text, 'security')) {
      const rulesXml = tagVal(secBlock, 'rules');
      for (const e of extractEntries(rulesXml)) {
        const from = membersOf(e.body, 'from')[0] || 'any';
        const to = membersOf(e.body, 'to')[0] || 'any';
        const src = membersOf(e.body, 'source');
        const dst = membersOf(e.body, 'destination');
        const svc = membersOf(e.body, 'service');
        const app = membersOf(e.body, 'application').filter((a) => a !== 'any');
        const action = tagVal(e.body, 'action') === 'allow' ? 'allow' : 'deny';
        const disabled = tagVal(e.body, 'disabled') === 'yes';
        model.policies.push({
          id: rid++,
          name: e.name,
          srcZone: from,
          dstZone: to,
          srcAddr: src.length ? src : ['any'],
          dstAddr: dst.length ? dst : ['any'],
          service: svc.length ? svc : ['any'],
          app,
          action,
          enabled: !disabled,
          log: tagVal(e.body, 'log-end') !== 'no',
          schedule: tagVal(e.body, 'schedule'),
          comment: tagVal(e.body, 'description'),
          raw: `PAN-OS rule ${e.name}: ${from}->${to} ${action}`,
        });
      }
    }

    // NAT Rules
    let nid = 1;
    for (const natBlock of extractBlocks(text, 'nat')) {
      const rulesXml = tagVal(natBlock, 'rules');
      for (const e of extractEntries(rulesXml)) {
        const hasSrcTrans = /<source-translation>/i.test(e.body);
        const hasDstTrans = /<destination-translation>/i.test(e.body);
        const isStatic = /<static-ip>/i.test(e.body);
        const type = hasSrcTrans && hasDstTrans ? 'twice' : hasDstTrans ? 'destination' : isStatic ? 'static' : 'pat';
        model.natRules.push({
          id: nid++,
          name: e.name,
          type,
          srcZone: membersOf(e.body, 'from')[0] || 'any',
          dstZone: membersOf(e.body, 'to')[0] || 'any',
          origSrc: membersOf(e.body, 'source').join(',') || 'any',
          origDst: membersOf(e.body, 'destination').join(',') || 'any',
          origSvc: tagVal(e.body, 'service') || 'any',
          transSrc: tagVal(e.body, 'translated-address') || tagVal(e.body, 'interface') || '',
          transDst: hasDstTrans ? tagVal(tagVal(e.body, 'destination-translation'), 'translated-address') : '',
          transSvc: hasDstTrans ? tagVal(tagVal(e.body, 'destination-translation'), 'translated-port') : '',
          enabled: tagVal(e.body, 'disabled') !== 'yes',
          comment: tagVal(e.body, 'description'),
          raw: `PAN-OS NAT ${e.name}`,
        });
      }
    }

    // Static routes
    for (const srBlock of extractBlocks(text, 'static-route')) {
      for (const e of extractEntries(srBlock)) {
        const dest = tagVal(e.body, 'destination');
        const [ip, bits = '0'] = dest.split('/');
        const gw = tagVal(tagVal(e.body, 'nexthop'), 'ip-address');
        if (dest) {
          model.staticRoutes.push({
            destination: ip, mask: cidrToMask(bits), cidr: dest, gateway: gw,
            interface: tagVal(e.body, 'interface'), distance: Number(tagVal(e.body, 'metric') || 10), comment: e.name,
          });
        }
      }
    }

    // Syslog
    for (const sysBlock of extractBlocks(text, 'syslog')) {
      for (const e of extractEntries(sysBlock)) {
        const srv = tagVal(e.body, 'server');
        if (srv) model.logging.syslogServers.push({ ip: srv, port: tagVal(e.body, 'port') || '514', protocol: (tagVal(e.body, 'transport') || 'UDP').toLowerCase(), facility: 'LOG_USER' });
      }
    }

    // IKE gateways
    for (const ikeBlock of extractBlocks(text, 'gateway')) {
      for (const e of extractEntries(ikeBlock)) {
        const peer = tagVal(tagVal(e.body, 'peer-address'), 'ip');
        if (peer) {
          model.vpn.siteToSite.push({
            name: e.name, peerIp: peer, localSubnet: 'See IPSec proxy-id', remoteSubnet: 'See IPSec proxy-id',
            ikeVersion: 'IKEv2', encryption: 'AES-256', dhGroup: 'Group 14', interface: tagVal(e.body, 'interface'), pskMasked: '[REDACTED-PSK]',
          });
        }
      }
    }
    return model;
  }

  // set CLI format
  model.meta.detectedFormat = 'set-cli';
  model.meta.version = 'PAN-OS set CLI';
  const rulesMap = new Map();
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let rid = 1;

  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    let m;
    if ((m = t.match(/^set\s+deviceconfig\s+system\s+hostname\s+(\S+)/i))) {
      model.meta.hostname = m[1];
    } else if ((m = t.match(/^set\s+address\s+(\S+)\s+ip-netmask\s+(\S+)/i))) {
      const [ip, bits = '32'] = m[2].split('/');
      model.addressObjects.push({ name: m[1], type: Number(bits) === 32 ? 'host' : 'subnet', value: ip, mask: cidrToMask(bits), cidr: `${ip}/${bits}`, description: '' });
    } else if ((m = t.match(/^set\s+address\s+(\S+)\s+fqdn\s+(\S+)/i))) {
      model.fqdnObjects.push({ name: m[1], fqdn: m[2], description: '' });
    } else if ((m = t.match(/^set\s+service\s+(\S+)\s+protocol\s+(tcp|udp)\s+port\s+(\S+)/i))) {
      model.serviceObjects.push({ name: m[1], protocol: m[2].toLowerCase(), port: m[3], srcPort: '', description: '' });
    } else if ((m = t.match(/^set\s+zone\s+(\S+)\s+network\s+layer3\s+(\S+)/i))) {
      let z = model.zones.find((x) => x.name === m[1]);
      if (!z) { z = { name: m[1], interfaces: [], description: '' }; model.zones.push(z); }
      z.interfaces.push(m[2]);
    } else if ((m = t.match(/^set\s+network\s+interface\s+ethernet\s+(\S+)\s+layer3\s+ip\s+(\S+)/i))) {
      const [ip, bits = '24'] = m[2].split('/');
      model.interfaces.push({ name: m[1], zone: m[1], ip, mask: cidrToMask(bits), cidr: m[2], vlan: '', description: '', enabled: true });
    } else if ((m = t.match(/^set\s+rulebase\s+security\s+rules\s+(\S+)\s+(from|to|source|destination|service|application|action|disabled)\s+(.+)$/i))) {
      const rName = m[1];
      if (!rulesMap.has(rName)) {
        rulesMap.set(rName, {
          id: rid++, name: rName, srcZone: 'any', dstZone: 'any', srcAddr: [], dstAddr: [],
          service: [], app: [], action: 'deny', enabled: true, log: true, schedule: '', comment: '', raw: t,
        });
      }
      const r = rulesMap.get(rName);
      const val = m[3].replace(/^\[|\]$/g, '').trim().split(/\s+/);
      const k = m[2].toLowerCase();
      if (k === 'from') r.srcZone = val[0];
      else if (k === 'to') r.dstZone = val[0];
      else if (k === 'source') r.srcAddr.push(...val);
      else if (k === 'destination') r.dstAddr.push(...val);
      else if (k === 'service') r.service.push(...val);
      else if (k === 'application') r.app.push(...val.filter((a) => a !== 'any'));
      else if (k === 'action') r.action = val[0] === 'allow' ? 'allow' : 'deny';
      else if (k === 'disabled') r.enabled = val[0] !== 'yes';
    }
  }
  for (const r of rulesMap.values()) {
    if (!r.srcAddr.length) r.srcAddr = ['any'];
    if (!r.dstAddr.length) r.dstAddr = ['any'];
    if (!r.service.length) r.service = ['any'];
    model.policies.push(r);
  }
  return model;
}
