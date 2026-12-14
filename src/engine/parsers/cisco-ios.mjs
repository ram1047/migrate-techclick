// Cisco IOS / IOS-XE ACL, Interface, NAT & Route Parser
import { createEmptyModel, maskToCidr, wildcardToMask, WELL_KNOWN_PORTS } from '../model.mjs';

export function parseCiscoIos(rawText) {
  const model = createEmptyModel('cisco-ios');
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');

  let curIface = null;
  let curAcl = null;
  const aclBindings = {};
  let rid = 1;
  let nid = 1;

  const parseAclEntry = (aclName, body, raw) => {
    const m = body.match(/^(?:\d+\s+)?(permit|deny)\s+(\S+)\s+(.+)$/i);
    if (!m) return;
    const action = m[1].toLowerCase() === 'permit' ? 'allow' : 'deny';
    const proto = m[2].toLowerCase();
    const rest = m[3];
    const log = /\blog\b/i.test(rest);
    const tokens = rest.replace(/\blog(-input)?\b/gi, '').trim().split(/\s+/);
    let idx = 0;

    const readAddr = () => {
      const t = tokens[idx++];
      if (!t || t === 'any') return 'any';
      if (t === 'host') return `${tokens[idx++] || '0.0.0.0'}/32`;
      if (/^\d+\.\d+\.\d+\.\d+$/.test(t) && /^\d+\.\d+\.\d+\.\d+$/.test(tokens[idx] || '')) {
        const mask = wildcardToMask(tokens[idx++]);
        return `${t}/${maskToCidr(mask)}`;
      }
      return t;
    };

    const src = readAddr();
    const dst = readAddr();
    let svc = proto === 'ip' ? 'any' : proto;
    if (tokens[idx] === 'eq' && tokens[idx + 1]) {
      const p = tokens[idx + 1].toLowerCase();
      svc = `${proto}/${WELL_KNOWN_PORTS[p] ? WELL_KNOWN_PORTS[p].port : p}`;
    } else if (tokens[idx] === 'range' && tokens[idx + 1] && tokens[idx + 2]) {
      svc = `${proto}/${tokens[idx + 1]}-${tokens[idx + 2]}`;
    }

    model.policies.push({
      id: rid++, name: `${aclName}_${rid - 1}`, srcZone: aclName, dstZone: 'any',
      srcAddr: [src], dstAddr: [dst], service: [svc], app: [],
      action, enabled: true, log, schedule: '', comment: '', raw,
    });
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('!')) continue;
    const isIndented = /^\s+/.test(line);

    if (!isIndented) {
      curIface = null;
      curAcl = null;
      let m;
      if ((m = trimmed.match(/^version\s+(\S+)/i))) {
        model.meta.version = `Cisco IOS ${m[1]}`;
      } else if ((m = trimmed.match(/^hostname\s+(\S+)/i))) {
        model.meta.hostname = m[1];
      } else if ((m = trimmed.match(/^interface\s+(\S+)/i))) {
        curIface = { name: m[1], zone: m[1], ip: '', mask: '', cidr: '', vlan: '', description: '', enabled: true };
        model.interfaces.push(curIface);
      } else if ((m = trimmed.match(/^ip\s+access-list\s+(extended|standard)\s+(\S+)/i))) {
        curAcl = { type: m[1].toLowerCase(), name: m[2] };
      } else if ((m = trimmed.match(/^access-list\s+(\d+)\s+(.+)$/i))) {
        parseAclEntry(`ACL_${m[1]}`, m[2], trimmed);
      } else if ((m = trimmed.match(/^ip\s+route\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)(?:\s+(\d+))?/i))) {
        model.staticRoutes.push({
          destination: m[1], mask: m[2], cidr: `${m[1]}/${maskToCidr(m[2])}`,
          gateway: m[3], interface: '', distance: m[4] ? Number(m[4]) : 1, comment: '',
        });
      } else if ((m = trimmed.match(/^ip\s+nat\s+inside\s+source\s+static\s+(?:(tcp|udp)\s+)?(\d+\.\d+\.\d+\.\d+)(?:\s+(\d+))?\s+(\d+\.\d+\.\d+\.\d+)(?:\s+(\d+))?/i))) {
        model.natRules.push({
          id: nid++, name: `IOS_StaticNAT_${nid - 1}`, type: m[1] ? 'destination' : 'static',
          srcZone: 'inside', dstZone: 'outside',
          origSrc: m[2], origDst: 'any', origSvc: m[3] ? `${m[1]}/${m[3]}` : 'any',
          transSrc: m[4], transDst: '', transSvc: m[5] || '', enabled: true, comment: '', raw: trimmed,
        });
      } else if ((m = trimmed.match(/^ip\s+nat\s+inside\s+source\s+list\s+(\S+)\s+interface\s+(\S+)\s+overload/i))) {
        model.natRules.push({
          id: nid++, name: `IOS_PAT_${m[1]}`, type: 'pat',
          srcZone: 'inside', dstZone: m[2], origSrc: m[1], origDst: 'any', origSvc: 'any',
          transSrc: 'interface', transDst: '', transSvc: '', enabled: true, comment: 'IOS PAT overload', raw: trimmed,
        });
      } else if ((m = trimmed.match(/^router\s+(ospf|bgp|eigrp)\s+(\S+)/i))) {
        model.dynamicRouting.push({ protocol: m[1].toLowerCase(), summary: `IOS ${m[1].toUpperCase()} ${m[2]} configured — verify manually.` });
        model.manualItems.push({
          category: 'Dynamic Routing', item: trimmed,
          reason: 'Dynamic routing protocol configuration must be validated on target firewall.',
          suggestedFix: `Configure ${m[1].toUpperCase()} peerings and redistribution in Phase 3.`,
        });
      } else if ((m = trimmed.match(/^username\s+(\S+)/i))) {
        model.users.push({ username: m[1], role: /privilege\s+15/i.test(trimmed) ? 'admin' : 'user', authType: 'local' });
      } else if ((m = trimmed.match(/^logging\s+(?:host\s+)?(\d+\.\d+\.\d+\.\d+)/i))) {
        model.logging.syslogServers.push({ ip: m[1], port: '514', protocol: 'udp', facility: 'local7' });
      }
      continue;
    }

    let m;
    if (curIface) {
      if ((m = trimmed.match(/^ip\s+address\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)/i))) {
        curIface.ip = m[1];
        curIface.mask = m[2];
        curIface.cidr = `${m[1]}/${maskToCidr(m[2])}`;
      } else if ((m = trimmed.match(/^description\s+(.+)$/i))) {
        curIface.description = m[1];
      } else if ((m = trimmed.match(/^ip\s+nat\s+(inside|outside)/i))) {
        curIface.zone = m[1].toLowerCase();
      } else if ((m = trimmed.match(/^ip\s+access-group\s+(\S+)\s+(in|out)/i))) {
        aclBindings[m[1]] = { iface: curIface.zone || curIface.name, direction: m[2].toLowerCase() };
      } else if (/^shutdown$/i.test(trimmed)) {
        curIface.enabled = false;
      }
    } else if (curAcl) {
      if (curAcl.type === 'extended') {
        parseAclEntry(curAcl.name, trimmed, trimmed);
      } else if ((m = trimmed.match(/^(?:\d+\s+)?(permit|deny)\s+(.+)$/i))) {
        model.policies.push({
          id: rid++, name: `${curAcl.name}_${rid - 1}`, srcZone: curAcl.name, dstZone: 'any',
          srcAddr: [m[2].trim()], dstAddr: ['any'], service: ['any'], app: [],
          action: m[1].toLowerCase() === 'permit' ? 'allow' : 'deny', enabled: true, log: /\blog\b/i.test(trimmed),
          schedule: '', comment: 'Standard ACL', raw: trimmed,
        });
      }
    }
  }

  for (const iface of model.interfaces) {
    if (!model.zones.find((z) => z.name === iface.zone)) {
      model.zones.push({ name: iface.zone, interfaces: [iface.name], description: iface.description });
    }
  }
  for (const p of model.policies) {
    const b = aclBindings[p.srcZone];
    if (b) {
      p.srcZone = b.direction === 'in' ? b.iface : 'any';
      p.dstZone = b.direction === 'out' ? b.iface : 'any';
    }
  }
  return model;
}
