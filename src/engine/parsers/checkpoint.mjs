// Check Point Parser (R8x JSON export, CSV export, and Gaia CLI / mgmt_cli)
import { createEmptyModel, maskToCidr, cidrToMask } from '../model.mjs';

export function parseCheckPoint(rawText) {
  const model = createEmptyModel('checkpoint');
  const trimmed = String(rawText || '').trim();

  // 1. JSON export (Check Point Management API / SmartConsole export)
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const data = JSON.parse(trimmed);
      model.meta.detectedFormat = 'json';
      model.meta.version = data.version || 'Check Point R8x JSON';
      if (data.hostname) model.meta.hostname = data.hostname;

      for (const iface of data.interfaces || []) {
        const cidrNum = iface.maskLength || maskToCidr(iface.mask);
        model.interfaces.push({
          name: iface.name,
          zone: iface.zone || iface.name,
          ip: iface.ip || iface.ipv4 || '',
          mask: iface.mask || cidrToMask(cidrNum),
          cidr: iface.ip ? `${iface.ip}/${cidrNum}` : '',
          vlan: iface.vlan || '',
          description: iface.comments || '',
          enabled: iface.enabled !== false,
        });
        if (!model.zones.find((z) => z.name === (iface.zone || iface.name))) {
          model.zones.push({ name: iface.zone || iface.name, interfaces: [iface.name], description: '' });
        }
      }

      for (const obj of data.objects || []) {
        const t = (obj.type || '').toLowerCase();
        if (t === 'host') {
          const ip = obj['ipv4-address'] || obj.ip || '';
          model.addressObjects.push({ name: obj.name, type: 'host', value: ip, mask: '255.255.255.255', cidr: `${ip}/32`, description: obj.comments || '' });
        } else if (t === 'network') {
          const sub = obj.subnet4 || obj.subnet || '';
          const mLen = obj['mask-length4'] || maskToCidr(obj['subnet-mask']);
          model.addressObjects.push({ name: obj.name, type: 'subnet', value: sub, mask: cidrToMask(mLen), cidr: `${sub}/${mLen}`, description: obj.comments || '' });
        } else if (t === 'dns-domain' || t === 'fqdn') {
          model.fqdnObjects.push({ name: obj.name, fqdn: obj.name.replace(/^\./, ''), description: obj.comments || '' });
        } else if (t === 'group') {
          model.addressGroups.push({ name: obj.name, members: obj.members || [], description: obj.comments || '' });
        } else if (t === 'service-tcp' || t === 'service-udp') {
          model.serviceObjects.push({ name: obj.name, protocol: t === 'service-tcp' ? 'tcp' : 'udp', port: String(obj.port || 'any'), srcPort: '', description: obj.comments || '' });
        } else if (t === 'service-group') {
          model.serviceGroups.push({ name: obj.name, members: obj.members || [], description: obj.comments || '' });
        }
      }

      const rules = data.rulebase || data['access-rules'] || [];
      let rid = 1;
      for (const r of rules) {
        model.policies.push({
          id: rid++,
          name: r.name || `CP_Rule_${rid - 1}`,
          srcZone: r.srcZone || 'any',
          dstZone: r.dstZone || 'any',
          srcAddr: Array.isArray(r.source) ? r.source : [r.source || 'any'],
          dstAddr: Array.isArray(r.destination) ? r.destination : [r.destination || 'any'],
          service: Array.isArray(r.service) ? r.service : [r.service || 'any'],
          app: Array.isArray(r.applications) ? r.applications : [],
          action: /accept|allow/i.test(String(r.action || 'drop')) ? 'allow' : 'deny',
          enabled: r.enabled !== false,
          log: !/none/i.test(String(r.track || 'log')),
          schedule: r.time || '',
          comment: r.comments || '',
          raw: JSON.stringify(r),
        });
      }

      let nid = 1;
      for (const n of data.natRules || data['nat-rules'] || []) {
        model.natRules.push({
          id: nid++,
          name: n.name || `CP_NAT_${nid - 1}`,
          type: (n.method || 'hide').toLowerCase() === 'static' ? 'static' : 'source',
          srcZone: 'any',
          dstZone: 'any',
          origSrc: n['original-source'] || 'any',
          origDst: n['original-destination'] || 'any',
          origSvc: n['original-service'] || 'any',
          transSrc: n['translated-source'] || 'Original',
          transDst: n['translated-destination'] || 'Original',
          transSvc: n['translated-service'] || 'Original',
          enabled: n.enabled !== false,
          comment: n.comments || '',
          raw: JSON.stringify(n),
        });
      }

      for (const rt of data.staticRoutes || []) {
        const mLen = rt.maskLength || maskToCidr(rt.mask);
        model.staticRoutes.push({
          destination: rt.destination,
          mask: rt.mask || cidrToMask(mLen),
          cidr: `${rt.destination}/${mLen}`,
          gateway: rt.gateway,
          interface: rt.interface || '',
          distance: rt.distance || 1,
          comment: rt.comment || '',
        });
      }

      for (const v of data.vpn || []) {
        model.vpn.siteToSite.push({
          name: v.name || 'CP_VPN',
          peerIp: v.peerIp || '',
          localSubnet: v.localSubnet || '',
          remoteSubnet: v.remoteSubnet || '',
          ikeVersion: v.ikeVersion || 'IKEv2',
          encryption: v.encryption || 'AES-256',
          dhGroup: v.dhGroup || 'Group 14',
          interface: v.interface || 'eth0',
          pskMasked: '[REDACTED-PSK]',
        });
      }

      for (const s of data.syslog || []) {
        model.logging.syslogServers.push({ ip: s.ip, port: String(s.port || 514), protocol: s.protocol || 'udp', facility: 'local0' });
      }
      return model;
    } catch (_) {
      model.warnings.push('Input looked like JSON but failed strict JSON.parse; falling back to CLI/CSV parser.');
    }
  }

  // 2. CSV export (SmartConsole rulebase export)
  const lines = trimmed.replace(/\r\n/g, '\n').split('\n');
  if (lines[0] && /source/i.test(lines[0]) && /destination/i.test(lines[0]) && lines[0].includes(',')) {
    model.meta.detectedFormat = 'csv';
    model.meta.version = 'Check Point CSV Export';
    let rid = 1;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (cols.length < 6) continue;
      model.policies.push({
        id: rid++,
        name: cols[1] || `CP_Rule_${rid - 1}`,
        srcZone: 'any',
        dstZone: 'any',
        srcAddr: cols[2].split(';').map((s) => s.trim()).filter(Boolean),
        dstAddr: cols[3].split(';').map((s) => s.trim()).filter(Boolean),
        service: cols[4].split(';').map((s) => s.trim()).filter(Boolean),
        app: [],
        action: /accept|allow/i.test(cols[5]) ? 'allow' : 'deny',
        enabled: true,
        log: !/none/i.test(cols[6] || 'log'),
        schedule: '',
        comment: cols[7] || '',
        raw: lines[i],
      });
    }
    return model;
  }

  // 3. Gaia CLI + mgmt_cli commands
  model.meta.detectedFormat = 'cli';
  model.meta.version = 'Check Point Gaia / mgmt_cli';
  let rid = 1;
  let nid = 1;
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    let m;
    if ((m = t.match(/^set\s+hostname\s+(\S+)/i))) {
      model.meta.hostname = m[1];
    } else if ((m = t.match(/^set\s+interface\s+(\S+)\s+ipv4-address\s+(\d+\.\d+\.\d+\.\d+)\s+mask-length\s+(\d+)/i))) {
      model.interfaces.push({
        name: m[1], zone: m[1], ip: m[2], mask: cidrToMask(m[3]), cidr: `${m[2]}/${m[3]}`, vlan: '', description: '', enabled: true,
      });
      model.zones.push({ name: m[1], interfaces: [m[1]], description: '' });
    } else if ((m = t.match(/^set\s+static-route\s+(\d+\.\d+\.\d+\.\d+)\/(\d+)\s+nexthop\s+gateway\s+address\s+(\d+\.\d+\.\d+\.\d+)/i))) {
      model.staticRoutes.push({ destination: m[1], mask: cidrToMask(m[2]), cidr: `${m[1]}/${m[2]}`, gateway: m[3], interface: '', distance: 1, comment: '' });
    } else if ((m = t.match(/add\s+host\s+name\s+"?([^"\s]+)"?\s+ip-address\s+(\d+\.\d+\.\d+\.\d+)/i))) {
      model.addressObjects.push({ name: m[1], type: 'host', value: m[2], mask: '255.255.255.255', cidr: `${m[2]}/32`, description: '' });
    } else if ((m = t.match(/add\s+network\s+name\s+"?([^"\s]+)"?\s+subnet\s+(\d+\.\d+\.\d+\.\d+)\s+mask-length\s+(\d+)/i))) {
      model.addressObjects.push({ name: m[1], type: 'subnet', value: m[2], mask: cidrToMask(m[3]), cidr: `${m[2]}/${m[3]}`, description: '' });
    } else if ((m = t.match(/add\s+service-(tcp|udp)\s+name\s+"?([^"\s]+)"?\s+port\s+"?([^"\s]+)"?/i))) {
      model.serviceObjects.push({ name: m[2], protocol: m[1].toLowerCase(), port: m[3], srcPort: '', description: '' });
    } else if (/add\s+access-rule/i.test(t)) {
      const getVal = (k) => {
        const r = t.match(new RegExp(`${k}\\s+"([^"]+)"|${k}\\s+(\\S+)`, 'i'));
        return r ? (r[1] || r[2]) : '';
      };
      model.policies.push({
        id: rid++,
        name: getVal('name') || `CP_Rule_${rid - 1}`,
        srcZone: 'any',
        dstZone: 'any',
        srcAddr: [getVal('source') || 'any'],
        dstAddr: [getVal('destination') || 'any'],
        service: [getVal('service') || 'any'],
        app: [],
        action: /accept|allow/i.test(getVal('action')) ? 'allow' : 'deny',
        enabled: getVal('enabled') !== 'false',
        log: getVal('track') !== 'None',
        schedule: '',
        comment: getVal('comments'),
        raw: t,
      });
    } else if (/add\s+nat-rule/i.test(t)) {
      const getVal = (k) => {
        const r = t.match(new RegExp(`${k}\\s+"([^"]+)"|${k}\\s+(\\S+)`, 'i'));
        return r ? (r[1] || r[2]) : '';
      };
      model.natRules.push({
        id: nid++,
        name: `CP_NAT_${nid - 1}`,
        type: (getVal('method') || 'hide').toLowerCase() === 'static' ? 'static' : 'source',
        srcZone: 'any',
        dstZone: 'any',
        origSrc: getVal('original-source') || 'any',
        origDst: getVal('original-destination') || 'any',
        origSvc: getVal('original-service') || 'any',
        transSrc: getVal('translated-source') || 'Original',
        transDst: getVal('translated-destination') || 'Original',
        transSvc: getVal('translated-service') || 'Original',
        enabled: true,
        comment: '',
        raw: t,
      });
    }
  }
  return model;
}
