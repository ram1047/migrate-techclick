// Juniper SRX (Junos) Parser — supports both `set` format and hierarchical `{}` format
import { createEmptyModel, cidrToMask } from '../model.mjs';

function flattenHierarchical(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const path = [];
  const setLines = [];
  for (const raw of lines) {
    const t = raw.trim().replace(/#.*$/, '').trim();
    if (!t || t.startsWith('/*')) continue;
    if (t.endsWith('{')) {
      path.push(t.slice(0, -1).trim());
    } else if (t === '}') {
      path.pop();
    } else if (t.endsWith(';')) {
      setLines.push(`set ${[...path, t.slice(0, -1).trim()].join(' ')}`);
    }
  }
  return setLines;
}

export function parseJuniperSrx(rawText) {
  const model = createEmptyModel('juniper-srx');
  const text = String(rawText || '');
  const isSet = /^\s*set\s+/m.test(text);
  model.meta.detectedFormat = isSet ? 'set-cli' : 'hierarchical';
  const lines = isSet ? text.replace(/\r\n/g, '\n').split('\n') : flattenHierarchical(text);

  const policyMap = new Map();
  let rid = 1;
  let nid = 1;

  for (const line of lines) {
    const t = line.trim();
    if (!t.startsWith('set ')) continue;
    let m;

    if ((m = t.match(/^set\s+version\s+(\S+)/i))) {
      model.meta.version = `Junos ${m[1]}`;
    } else if ((m = t.match(/^set\s+system\s+host-name\s+(\S+)/i))) {
      model.meta.hostname = m[1];
    } else if ((m = t.match(/^set\s+interfaces\s+(\S+)\s+unit\s+(\d+)\s+family\s+inet\s+address\s+(\d+\.\d+\.\d+\.\d+)\/(\d+)/i))) {
      const ifName = `${m[1]}.${m[2]}`;
      model.interfaces.push({
        name: ifName, zone: ifName, ip: m[3], mask: cidrToMask(m[4]), cidr: `${m[3]}/${m[4]}`, vlan: '', description: '', enabled: true,
      });
    } else if ((m = t.match(/^set\s+security\s+zones\s+security-zone\s+(\S+)\s+interfaces\s+(\S+)/i))) {
      let z = model.zones.find((x) => x.name === m[1]);
      if (!z) { z = { name: m[1], interfaces: [], description: '' }; model.zones.push(z); }
      if (!z.interfaces.includes(m[2])) z.interfaces.push(m[2]);
      const iface = model.interfaces.find((x) => x.name === m[2]);
      if (iface) iface.zone = m[1];
    } else if ((m = t.match(/^set\s+security\s+address-book\s+\S+\s+address\s+(\S+)\s+(\d+\.\d+\.\d+\.\d+)\/(\d+)/i)) ||
               (m = t.match(/^set\s+security\s+zones\s+security-zone\s+\S+\s+address-book\s+address\s+(\S+)\s+(\d+\.\d+\.\d+\.\d+)\/(\d+)/i))) {
      model.addressObjects.push({
        name: m[1], type: Number(m[3]) === 32 ? 'host' : 'subnet',
        value: m[2], mask: cidrToMask(m[3]), cidr: `${m[2]}/${m[3]}`, description: '',
      });
    } else if ((m = t.match(/^set\s+security\s+address-book\s+\S+\s+address\s+(\S+)\s+dns-name\s+(\S+)/i))) {
      model.fqdnObjects.push({ name: m[1], fqdn: m[2], description: '' });
    } else if ((m = t.match(/^set\s+security\s+address-book\s+\S+\s+address-set\s+(\S+)\s+address\s+(\S+)/i))) {
      let g = model.addressGroups.find((x) => x.name === m[1]);
      if (!g) { g = { name: m[1], members: [], description: '' }; model.addressGroups.push(g); }
      g.members.push(m[2]);
    } else if ((m = t.match(/^set\s+applications\s+application\s+(\S+)\s+protocol\s+(tcp|udp)\s+destination-port\s+(\S+)/i))) {
      model.serviceObjects.push({ name: m[1], protocol: m[2].toLowerCase(), port: m[3], srcPort: '', description: '' });
    } else if ((m = t.match(/^set\s+security\s+policies\s+from-zone\s+(\S+)\s+to-zone\s+(\S+)\s+policy\s+(\S+)\s+(match|then)\s+(.+)$/i))) {
      const key = `${m[1]}->${m[2]}::${m[3]}`;
      if (!policyMap.has(key)) {
        policyMap.set(key, {
          id: rid++, name: m[3], srcZone: m[1], dstZone: m[2], srcAddr: [], dstAddr: [], service: [], app: [],
          action: 'deny', enabled: true, log: false, schedule: '', comment: '', raw: t,
        });
      }
      const p = policyMap.get(key);
      const rest = m[5];
      if (m[4] === 'match') {
        let mm;
        if ((mm = rest.match(/^source-address\s+(\S+)/))) p.srcAddr.push(mm[1]);
        else if ((mm = rest.match(/^destination-address\s+(\S+)/))) p.dstAddr.push(mm[1]);
        else if ((mm = rest.match(/^application\s+(\S+)/))) p.service.push(mm[1]);
      } else {
        if (/^permit\b/.test(rest)) p.action = 'allow';
        else if (/^(deny|reject)\b/.test(rest)) p.action = 'deny';
        else if (/^log\b/.test(rest)) p.log = true;
      }
    } else if ((m = t.match(/^set\s+security\s+nat\s+(source|destination|static)\s+rule-set\s+(\S+)\s+rule\s+(\S+)\s+(.+)$/i))) {
      const kind = m[1].toLowerCase();
      let n = model.natRules.find((x) => x.name === `${m[2]}_${m[3]}`);
      if (!n) {
        n = {
          id: nid++, name: `${m[2]}_${m[3]}`, type: kind === 'source' ? 'pat' : kind,
          srcZone: 'any', dstZone: 'any', origSrc: 'any', origDst: 'any', origSvc: 'any',
          transSrc: '', transDst: '', transSvc: '', enabled: true, comment: '', raw: t,
        };
        model.natRules.push(n);
      }
      let mm;
      if ((mm = m[4].match(/match\s+source-address\s+(\S+)/))) n.origSrc = mm[1];
      if ((mm = m[4].match(/match\s+destination-address\s+(\S+)/))) n.origDst = mm[1];
      if (/then\s+source-nat\s+interface/.test(m[4])) n.transSrc = 'interface';
      if ((mm = m[4].match(/then\s+destination-nat\s+pool\s+(\S+)/))) n.transDst = mm[1];
      if ((mm = m[4].match(/then\s+static-nat\s+prefix\s+(\S+)/))) n.transDst = mm[1];
    } else if ((m = t.match(/^set\s+routing-options\s+static\s+route\s+(\d+\.\d+\.\d+\.\d+)\/(\d+)\s+next-hop\s+(\d+\.\d+\.\d+\.\d+)/i))) {
      model.staticRoutes.push({ destination: m[1], mask: cidrToMask(m[2]), cidr: `${m[1]}/${m[2]}`, gateway: m[3], interface: '', distance: 5, comment: '' });
    } else if ((m = t.match(/^set\s+security\s+ike\s+gateway\s+(\S+)\s+address\s+(\d+\.\d+\.\d+\.\d+)/i))) {
      model.vpn.siteToSite.push({
        name: m[1], peerIp: m[2], localSubnet: 'See st0/proxy-id', remoteSubnet: 'See st0/proxy-id',
        ikeVersion: 'IKEv2', encryption: 'AES-256', dhGroup: 'Group 14', interface: 'st0.0', pskMasked: '[REDACTED-PSK]',
      });
    } else if ((m = t.match(/^set\s+system\s+syslog\s+host\s+(\d+\.\d+\.\d+\.\d+)/i))) {
      model.logging.syslogServers.push({ ip: m[1], port: '514', protocol: 'udp', facility: 'any' });
    }
  }

  for (const p of policyMap.values()) {
    if (!p.srcAddr.length) p.srcAddr = ['any'];
    if (!p.dstAddr.length) p.dstAddr = ['any'];
    if (!p.service.length) p.service = ['any'];
    model.policies.push(p);
  }
  return model;
}
