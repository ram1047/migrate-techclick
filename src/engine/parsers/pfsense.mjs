// pfSense / OPNsense config.xml Parser
import { createEmptyModel, cidrToMask } from '../model.mjs';

function blocks(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
}

function val(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? m[1].trim() : '';
}

export function parsePfSense(rawText) {
  const model = createEmptyModel('pfsense');
  model.meta.detectedFormat = 'xml';
  const text = String(rawText || '');
  const isOpn = /<opnsense/i.test(text);
  const ver = val(text, 'version');
  model.meta.version = `${isOpn ? 'OPNsense' : 'pfSense'} ${ver}`.trim();
  const sysBlock = val(text, 'system');
  if (val(sysBlock, 'hostname')) model.meta.hostname = val(sysBlock, 'hostname');

  // Interfaces
  const ifacesXml = val(text, 'interfaces');
  const ifRe = /<([a-z0-9_]+)>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = ifRe.exec(ifacesXml))) {
    const key = m[1];
    const body = m[2];
    const ip = val(body, 'ipaddr');
    const bits = val(body, 'subnet') || '24';
    const ifDev = val(body, 'if') || key;
    const descr = val(body, 'descr') || key.toUpperCase();
    model.interfaces.push({
      name: ifDev, zone: key, ip: /^\d+\./.test(ip) ? ip : '',
      mask: /^\d+\./.test(ip) ? cidrToMask(bits) : '',
      cidr: /^\d+\./.test(ip) ? `${ip}/${bits}` : '',
      vlan: '', description: descr, enabled: /<enable\s*\/>|<enable>1<\/enable>/i.test(body) || !/<disable/i.test(body),
    });
    model.zones.push({ name: key, interfaces: [ifDev], description: descr });
  }

  // Aliases -> addressObjects / addressGroups / serviceObjects
  const aliasesXml = val(text, 'aliases');
  for (const a of blocks(aliasesXml, 'alias')) {
    const name = val(a, 'name');
    const type = val(a, 'type').toLowerCase();
    const entries = (val(a, 'address') || '').split(/\s+/).filter(Boolean);
    const desc = val(a, 'descr');
    if (!name) continue;
    if (type === 'host' || type === 'network') {
      if (entries.length === 1) {
        const [ip, bits = '32'] = entries[0].split('/');
        model.addressObjects.push({
          name, type: Number(bits) === 32 ? 'host' : 'subnet',
          value: ip, mask: cidrToMask(bits), cidr: `${ip}/${bits}`, description: desc,
        });
      } else if (entries.length > 1) {
        model.addressGroups.push({ name, members: entries, description: desc });
      }
    } else if (type === 'port') {
      model.serviceObjects.push({ name, protocol: 'tcp', port: entries.join(','), srcPort: '', description: desc });
    }
  }

  // Filter Rules
  const filterXml = val(text, 'filter');
  let rid = 1;
  for (const r of blocks(filterXml, 'rule')) {
    const action = (val(r, 'type') || 'pass').toLowerCase() === 'pass' ? 'allow' : 'deny';
    const iface = val(r, 'interface') || 'any';
    const proto = (val(r, 'protocol') || 'any').toLowerCase();
    const srcBlock = val(r, 'source');
    const dstBlock = val(r, 'destination');
    const src = /<any\s*\/>/i.test(srcBlock) ? 'any' : (val(srcBlock, 'network') || val(srcBlock, 'address') || 'any');
    const dst = /<any\s*\/>/i.test(dstBlock) ? 'any' : (val(dstBlock, 'network') || val(dstBlock, 'address') || 'any');
    const dstPort = val(dstBlock, 'port');
    const svc = dstPort ? `${proto === 'any' ? 'tcp' : proto}/${dstPort}` : (proto === 'any' ? 'any' : proto);
    const descr = val(r, 'descr') || `pf_rule_${rid}`;
    model.policies.push({
      id: rid++,
      name: descr,
      srcZone: iface,
      dstZone: 'any',
      srcAddr: [src],
      dstAddr: [dst],
      service: [svc],
      app: [],
      action,
      enabled: !/<disabled\s*\/>|<disabled>1<\/disabled>/i.test(r),
      log: /<log\s*\/>|<log>1<\/log>/i.test(r),
      schedule: val(r, 'sched'),
      comment: descr,
      raw: `pfSense ${iface} ${action} ${src} -> ${dst} (${svc})`,
    });
  }

  // NAT (Port Forwards + Outbound)
  const natXml = val(text, 'nat');
  let nid = 1;
  for (const pf of blocks(natXml, 'rule')) {
    const target = val(pf, 'target');
    const localPort = val(pf, 'local-port');
    const dstPort = val(val(pf, 'destination'), 'port');
    if (target) {
      model.natRules.push({
        id: nid++, name: val(pf, 'descr') || `PF_DNAT_${nid - 1}`, type: 'destination',
        srcZone: val(pf, 'interface') || 'wan', dstZone: 'lan',
        origSrc: 'any', origDst: 'wanip', origSvc: dstPort || 'any',
        transSrc: '', transDst: target, transSvc: localPort || dstPort || '',
        enabled: !/<disabled/i.test(pf), comment: val(pf, 'descr'), raw: `pfSense port-forward -> ${target}:${localPort}`,
      });
    }
  }
  const outboundXml = val(natXml, 'outbound');
  for (const ob of blocks(outboundXml, 'rule')) {
    const srcNet = val(val(ob, 'source'), 'network') || 'any';
    model.natRules.push({
      id: nid++, name: val(ob, 'descr') || `PF_SNAT_${nid - 1}`, type: 'pat',
      srcZone: 'lan', dstZone: val(ob, 'interface') || 'wan',
      origSrc: srcNet, origDst: 'any', origSvc: 'any',
      transSrc: val(ob, 'target') || 'interface', transDst: '', transSvc: '',
      enabled: !/<disabled/i.test(ob), comment: val(ob, 'descr'), raw: `pfSense outbound NAT ${srcNet}`,
    });
  }

  // Static routes
  const srXml = val(text, 'staticroutes');
  for (const rt of blocks(srXml, 'route')) {
    const net = val(rt, 'network');
    const [ip, bits = '24'] = net.split('/');
    if (ip) {
      model.staticRoutes.push({
        destination: ip, mask: cidrToMask(bits), cidr: net,
        gateway: val(rt, 'gateway'), interface: '', distance: 1, comment: val(rt, 'descr'),
      });
    }
  }

  // IPsec phase1
  const ipsecXml = val(text, 'ipsec');
  for (const p1 of blocks(ipsecXml, 'phase1')) {
    const peer = val(p1, 'remote-gateway');
    if (peer) {
      model.vpn.siteToSite.push({
        name: val(p1, 'descr') || `IPSEC_${peer}`, peerIp: peer,
        localSubnet: 'See phase2', remoteSubnet: 'See phase2',
        ikeVersion: val(p1, 'iketype') || 'ikev2', encryption: 'AES-256', dhGroup: 'Group 14',
        interface: val(p1, 'interface') || 'wan', pskMasked: '[REDACTED-PSK]',
      });
    }
  }

  // Users
  for (const u of blocks(sysBlock, 'user')) {
    const uname = val(u, 'name');
    if (uname) model.users.push({ username: uname, role: val(u, 'scope') || 'user', authType: 'local' });
  }

  // Syslog
  const syslogXml = val(text, 'syslog');
  const remServer = val(syslogXml, 'remoteserver');
  if (remServer) {
    const [ip, port = '514'] = remServer.split(':');
    model.logging.syslogServers.push({ ip, port, protocol: 'udp', facility: 'default' });
  }

  return model;
}
