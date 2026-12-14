// Sophos XG / SFOS XML Export Parser
import { createEmptyModel, maskToCidr } from '../model.mjs';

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

function vals(xml, tag) {
  return blocks(xml, tag).map((v) => v.trim()).filter(Boolean);
}

export function parseSophos(rawText) {
  const model = createEmptyModel('sophos');
  model.meta.detectedFormat = 'xml';
  const text = String(rawText || '');
  const vm = text.match(/APIVersion="([^"]+)"/i);
  model.meta.version = vm ? `Sophos SFOS API ${vm[1]}` : 'Sophos XG/SFOS XML';
  const hn = val(text, 'HostName') || val(text, 'Hostname');
  if (hn) model.meta.hostname = hn;

  // Interfaces
  for (const b of blocks(text, 'Interface')) {
    const name = val(b, 'Name');
    const ip = val(b, 'IPAddress');
    const mask = val(b, 'Netmask') || '255.255.255.0';
    const zone = val(b, 'NetworkZone') || name;
    if (!name) continue;
    model.interfaces.push({
      name, zone, ip, mask, cidr: ip ? `${ip}/${maskToCidr(mask)}` : '',
      vlan: val(b, 'VLANID'), description: val(b, 'Description'), enabled: val(b, 'Status') !== 'Disabled',
    });
    if (!model.zones.find((z) => z.name === zone)) {
      model.zones.push({ name: zone, interfaces: [name], description: '' });
    }
  }

  // IP Hosts & Subnets
  for (const b of blocks(text, 'IPHost')) {
    const name = val(b, 'Name');
    const hType = val(b, 'HostType').toLowerCase();
    const ip = val(b, 'IPAddress');
    const mask = val(b, 'Subnet') || '255.255.255.255';
    if (!name) continue;
    if (hType === 'iprange') {
      const start = val(b, 'StartIPAddress');
      const end = val(b, 'EndIPAddress');
      model.addressObjects.push({ name, type: 'range', value: `${start}-${end}`, mask: '', cidr: `${start}-${end}`, description: '' });
    } else if (ip) {
      const cidrNum = hType === 'network' ? maskToCidr(mask) : 32;
      model.addressObjects.push({
        name, type: cidrNum === 32 ? 'host' : 'subnet', value: ip,
        mask: cidrNum === 32 ? '255.255.255.255' : mask, cidr: `${ip}/${cidrNum}`, description: '',
      });
    }
  }

  // IP Host Groups
  for (const b of blocks(text, 'IPHostGroup')) {
    const name = val(b, 'Name');
    const members = vals(val(b, 'HostList'), 'Host');
    if (name) model.addressGroups.push({ name, members, description: val(b, 'Description') });
  }

  // FQDN Hosts
  for (const b of blocks(text, 'FQDNHost')) {
    const name = val(b, 'Name');
    const fqdn = val(b, 'FQDN');
    if (name && fqdn) model.fqdnObjects.push({ name, fqdn, description: val(b, 'Description') });
  }

  // Services
  for (const b of blocks(text, 'Services')) {
    const name = val(b, 'Name');
    const detail = val(b, 'ServiceDetail');
    const proto = (val(detail, 'Protocol') || 'TCP').toLowerCase();
    const port = val(detail, 'DestinationPort') || 'any';
    if (name) model.serviceObjects.push({ name, protocol: proto, port, srcPort: val(detail, 'SourcePort'), description: '' });
  }

  // Firewall Rules
  let rid = 1;
  for (const b of blocks(text, 'FirewallRule')) {
    const name = val(b, 'Name') || `Sophos_Rule_${rid}`;
    const enabled = val(b, 'Status').toLowerCase() !== 'disable';
    const netPol = val(b, 'NetworkPolicy') || b;
    const action = /accept|allow/i.test(val(netPol, 'Action')) ? 'allow' : 'deny';
    const srcZones = vals(val(netPol, 'SourceZones'), 'Zone');
    const dstZones = vals(val(netPol, 'DestinationZones'), 'Zone');
    const srcNets = vals(val(netPol, 'SourceNetworks'), 'Network');
    const dstNets = vals(val(netPol, 'DestinationNetworks'), 'Network');
    const svcs = vals(val(netPol, 'Services'), 'Service');
    model.policies.push({
      id: rid++,
      name,
      srcZone: srcZones[0] || 'any',
      dstZone: dstZones[0] || 'any',
      srcAddr: srcNets.length ? srcNets : ['any'],
      dstAddr: dstNets.length ? dstNets : ['any'],
      service: svcs.length ? svcs : ['any'],
      app: [],
      action,
      enabled,
      log: val(netPol, 'LogTraffic').toLowerCase() !== 'disable',
      schedule: val(netPol, 'Schedule') || 'All The Time',
      comment: val(b, 'Description'),
      raw: `Sophos FirewallRule ${name}: ${srcZones[0] || 'any'}->${dstZones[0] || 'any'} ${action}`,
    });
  }

  // NAT Rules
  let nid = 1;
  for (const b of blocks(text, 'NATRule')) {
    const name = val(b, 'Name') || `Sophos_NAT_${nid}`;
    const origSrc = vals(val(b, 'OriginalSourceNetworks'), 'Network').join(',') || 'any';
    const origDst = vals(val(b, 'OriginalDestinationNetworks'), 'Network').join(',') || 'any';
    const transSrc = val(b, 'TranslatedSource') || 'Original';
    const transDst = val(b, 'TranslatedDestination') || 'Original';
    const type = transDst !== 'Original' && transDst ? 'destination' : transSrc === 'MASQ' ? 'pat' : 'source';
    model.natRules.push({
      id: nid++, name, type, srcZone: 'any', dstZone: 'any', origSrc, origDst,
      origSvc: vals(val(b, 'OriginalServices'), 'Service').join(',') || 'any',
      transSrc: transSrc === 'MASQ' ? 'interface' : transSrc, transDst: transDst === 'Original' ? '' : transDst,
      transSvc: val(b, 'TranslatedService') || '', enabled: val(b, 'Status').toLowerCase() !== 'disable',
      comment: val(b, 'Description'), raw: `Sophos NATRule ${name}`,
    });
  }

  // Static Routes
  for (const b of blocks(text, 'UnicastRoute')) {
    const dst = val(b, 'DestinationIP');
    const mask = val(b, 'Netmask') || '255.255.255.0';
    if (dst) {
      model.staticRoutes.push({
        destination: dst, mask, cidr: `${dst}/${maskToCidr(mask)}`,
        gateway: val(b, 'Gateway'), interface: val(b, 'Interface'),
        distance: Number(val(b, 'Distance') || 1), comment: '',
      });
    }
  }

  // IPsec VPN
  for (const b of blocks(text, 'IPSecConnection')) {
    const name = val(b, 'Name');
    if (name) {
      model.vpn.siteToSite.push({
        name, peerIp: val(b, 'GatewayAddress'), localSubnet: val(b, 'LocalSubnet'), remoteSubnet: val(b, 'RemoteSubnet'),
        ikeVersion: 'IKEv2', encryption: val(b, 'Policy') || 'AES-256', dhGroup: 'Group 14', interface: val(b, 'LocalWANPort') || 'Port2', pskMasked: '[REDACTED-PSK]',
      });
    }
  }

  // Syslog
  for (const b of blocks(text, 'SyslogServers')) {
    const ip = val(b, 'ServerAddress');
    if (ip) model.logging.syslogServers.push({ ip, port: val(b, 'Port') || '514', protocol: 'udp', facility: val(b, 'Facility') || 'DAEMON' });
  }

  return model;
}
