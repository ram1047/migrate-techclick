// FortiGate FortiOS CLI Parser
import { createEmptyModel, maskToCidr } from '../model.mjs';

function parseList(val) {
  const out = [];
  const re = /"([^"]+)"|(\S+)/g;
  let m;
  while ((m = re.exec(val))) out.push(m[1] || m[2]);
  return out;
}

export function parseFortiGate(rawText) {
  const model = createEmptyModel('fortigate');
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');

  const sectionStack = [];
  let currentEdit = null;
  let props = {};
  let natId = 1;

  const commitEdit = () => {
    if (currentEdit === null) return;
    const sec = sectionStack.join(' > ');

    if (sec === 'system interface') {
      const ipParts = (props.ip || '').split(/\s+/);
      const ip = ipParts[0] && ipParts[0] !== '0.0.0.0' ? ipParts[0] : '';
      const mask = ipParts[1] || '';
      model.interfaces.push({
        name: currentEdit,
        zone: props.alias || currentEdit,
        ip,
        mask,
        cidr: ip && mask ? `${ip}/${maskToCidr(mask)}` : '',
        vlan: props.vlanid || '',
        description: props.alias || '',
        enabled: props.status !== 'down',
      });
    } else if (sec === 'system zone') {
      model.zones.push({ name: currentEdit, interfaces: parseList(props.interface || ''), description: '' });
    } else if (sec === 'firewall address') {
      if (props.type === 'fqdn' && props.fqdn) {
        model.fqdnObjects.push({ name: currentEdit, fqdn: props.fqdn, description: props.comment || '' });
      } else if (props.type === 'iprange') {
        model.addressObjects.push({
          name: currentEdit, type: 'range', value: `${props['start-ip']}-${props['end-ip']}`,
          mask: '', cidr: `${props['start-ip']}-${props['end-ip']}`, description: props.comment || '',
        });
      } else if (props.subnet) {
        const [ip, mask] = props.subnet.split(/\s+/);
        const cidrNum = maskToCidr(mask);
        model.addressObjects.push({
          name: currentEdit, type: cidrNum === 32 ? 'host' : 'subnet',
          value: ip, mask: mask || '255.255.255.255', cidr: `${ip}/${cidrNum}`, description: props.comment || '',
        });
      }
    } else if (sec === 'firewall addrgrp') {
      model.addressGroups.push({ name: currentEdit, members: parseList(props.member || ''), description: props.comment || '' });
    } else if (sec === 'firewall service custom') {
      const tcp = props['tcp-portrange'];
      const udp = props['udp-portrange'];
      model.serviceObjects.push({
        name: currentEdit,
        protocol: tcp ? 'tcp' : udp ? 'udp' : (props.protocol || 'tcp').toLowerCase(),
        port: (tcp || udp || 'any').split(':')[0],
        srcPort: '',
        description: props.comment || '',
      });
    } else if (sec === 'firewall service group') {
      model.serviceGroups.push({ name: currentEdit, members: parseList(props.member || ''), description: '' });
    } else if (sec === 'firewall schedule recurring' || sec === 'firewall schedule onetime') {
      model.schedules.push({
        name: currentEdit,
        type: sec.includes('recurring') ? 'recurring' : 'onetime',
        days: props.day || '',
        startTime: props.start || '',
        endTime: props.end || '',
        raw: JSON.stringify(props),
      });
    } else if (sec === 'firewall policy') {
      const action = (props.action || 'deny').toLowerCase() === 'accept' ? 'allow' : 'deny';
      const srcIntf = parseList(props.srcintf || 'any')[0] || 'any';
      const dstIntf = parseList(props.dstintf || 'any')[0] || 'any';
      model.policies.push({
        id: Number(currentEdit) || model.policies.length + 1,
        name: props.name || `Policy_${currentEdit}`,
        srcZone: srcIntf,
        dstZone: dstIntf,
        srcAddr: parseList(props.srcaddr || 'all').map((x) => (x === 'all' ? 'any' : x)),
        dstAddr: parseList(props.dstaddr || 'all').map((x) => (x === 'all' ? 'any' : x)),
        service: parseList(props.service || 'ALL').map((x) => (x === 'ALL' ? 'any' : x)),
        app: props['application-list'] ? [props['application-list']] : [],
        action,
        enabled: props.status !== 'disable',
        log: props.logtraffic !== 'disable',
        schedule: props.schedule || 'always',
        comment: props.comments || '',
        raw: `policy ${currentEdit} (${props.name || ''}): ${srcIntf}->${dstIntf} ${action}`,
      });
      if (props.nat === 'enable') {
        model.natRules.push({
          id: natId++,
          name: `SNAT_${props.name || currentEdit}`,
          type: props.ippool === 'enable' ? 'source' : 'pat',
          srcZone: srcIntf,
          dstZone: dstIntf,
          origSrc: parseList(props.srcaddr || 'all').join(','),
          origDst: parseList(props.dstaddr || 'all').join(','),
          origSvc: parseList(props.service || 'ALL').join(','),
          transSrc: props.poolname ? parseList(props.poolname)[0] : 'interface',
          transDst: '',
          transSvc: '',
          enabled: props.status !== 'disable',
          comment: 'Inline Policy NAT',
          raw: `policy ${currentEdit} nat enable`,
        });
      }
    } else if (sec === 'firewall vip') {
      model.natRules.push({
        id: natId++,
        name: currentEdit,
        type: props.portforward === 'enable' ? 'destination' : 'static',
        srcZone: props.extintf || 'any',
        dstZone: 'any',
        origSrc: 'any',
        origDst: props.extip || '',
        origSvc: props.extport || 'any',
        transSrc: '',
        transDst: props.mappedip || '',
        transSvc: props.mappedport || '',
        enabled: true,
        comment: 'FortiGate VIP',
        raw: `vip ${currentEdit} ${props.extip} -> ${props.mappedip}`,
      });
    } else if (sec === 'router static') {
      const [dst, mask] = (props.dst || '0.0.0.0 0.0.0.0').split(/\s+/);
      model.staticRoutes.push({
        destination: dst,
        mask: mask || '0.0.0.0',
        cidr: `${dst}/${maskToCidr(mask || '0.0.0.0')}`,
        gateway: props.gateway || '',
        interface: props.device || '',
        distance: Number(props.distance || 10),
        comment: props.comment || '',
      });
    } else if (sec === 'vpn ipsec phase1-interface') {
      model.vpn.siteToSite.push({
        name: currentEdit,
        peerIp: props['remote-gw'] || '',
        localSubnet: 'See phase2-interface',
        remoteSubnet: 'See phase2-interface',
        ikeVersion: `IKEv${props['ike-version'] || '1'}`,
        encryption: props.proposal || 'aes256-sha256',
        dhGroup: props.dhgrp || '14',
        interface: props.interface || '',
        pskMasked: '[REDACTED-PSK]',
      });
    } else if (sec === 'user local') {
      model.users.push({ username: currentEdit, role: 'user', authType: props.type || 'password' });
    } else if (sec === 'user group') {
      model.userGroups.push({ name: currentEdit, members: parseList(props.member || '') });
    }

    currentEdit = null;
    props = {};
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('#config-version=')) {
      model.meta.version = t.replace('#config-version=', '').trim();
      continue;
    }
    if (t.startsWith('#')) continue;

    let m;
    if ((m = t.match(/^config\s+(.+)$/i))) {
      const secName = m[1].trim().toLowerCase();
      sectionStack.push(secName);
      if (secName === 'router bgp' || secName === 'router ospf') {
        model.dynamicRouting.push({ protocol: secName.split(' ')[1], summary: `FortiGate ${secName.toUpperCase()} configured — verify neighbours/areas manually.` });
        model.manualItems.push({
          category: 'Dynamic Routing',
          item: `config ${secName}`,
          reason: 'Dynamic routing requires neighbour/redistribution validation on target.',
          suggestedFix: 'Rebuild routing neighbours and route-maps manually in Phase 3.',
        });
      }
      continue;
    }
    if ((m = t.match(/^edit\s+"?([^"]+)"?$/i))) {
      commitEdit();
      currentEdit = m[1];
      props = {};
      continue;
    }
    if (t === 'next') {
      commitEdit();
      continue;
    }
    if (t === 'end') {
      commitEdit();
      const popped = sectionStack.pop();
      if (popped === 'system global' && props.hostname) model.meta.hostname = props.hostname;
      if (popped === 'log syslogd setting' && props.server) {
        model.logging.syslogServers.push({ ip: props.server, port: props.port || '514', protocol: 'udp', facility: props.facility || 'local7' });
      }
      if (popped === 'vpn ssl settings' && props['source-interface']) {
        model.vpn.remoteAccess.push({
          name: 'FortiGate_SSL_VPN', type: 'SSL VPN', portalInterface: props['source-interface'],
          pool: props['source-address'] || 'SSLVPN_TUNNEL_ADDR1', auth: 'Local/LDAP', splitTunnel: 'Review portal',
        });
      }
      props = {};
      continue;
    }
    if ((m = t.match(/^set\s+(\S+)\s+(.+)$/i))) {
      const key = m[1].toLowerCase();
      const val = m[2].trim().replace(/^"|"$/g, '');
      props[key] = m[2].trim().includes('" "') ? m[2].trim() : val;
    }
  }

  // Ensure zones exist for interfaces if no explicit zones
  if (model.zones.length === 0) {
    for (const iface of model.interfaces) {
      model.zones.push({ name: iface.name, interfaces: [iface.name], description: iface.description });
    }
  }
  return model;
}
