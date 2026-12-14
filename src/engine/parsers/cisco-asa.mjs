// Cisco ASA / FTD (ASA-style CLI) Parser
import { createEmptyModel, maskToCidr, WELL_KNOWN_PORTS } from '../model.mjs';

export function parseCiscoAsa(rawText) {
  const model = createEmptyModel('cisco-asa');
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');

  let curBlock = null; // { type: 'interface'|'obj-net'|'obj-svc'|'grp-net'|'grp-svc'|'tunnel'|'router', obj }
  const aclBindings = {}; // aclName -> { direction, iface }
  let ruleId = 1;
  let natId = 1;

  const ensureZone = (zoneName, ifaceName) => {
    if (!zoneName) return;
    let z = model.zones.find((x) => x.name === zoneName);
    if (!z) {
      z = { name: zoneName, interfaces: [], description: '' };
      model.zones.push(z);
    }
    if (ifaceName && !z.interfaces.includes(ifaceName)) z.interfaces.push(ifaceName);
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('!') || trimmed.startsWith(':')) continue;

    const isIndented = /^\s+/.test(line);

    if (!isIndented) {
      curBlock = null;

      // Version & hostname
      let m;
      if ((m = trimmed.match(/^ASA Version\s+(.+)$/i))) {
        model.meta.version = `ASA ${m[1].trim()}`;
        continue;
      }
      if ((m = trimmed.match(/^hostname\s+(\S+)/i))) {
        model.meta.hostname = m[1];
        continue;
      }

      // Interface
      if ((m = trimmed.match(/^interface\s+(\S+)/i))) {
        const iface = { name: m[1], zone: m[1], ip: '', mask: '', cidr: '', vlan: '', description: '', enabled: true };
        model.interfaces.push(iface);
        curBlock = { type: 'interface', obj: iface };
        continue;
      }

      // Object network
      if ((m = trimmed.match(/^object\s+network\s+(\S+)/i))) {
        const obj = { name: m[1], type: 'host', value: '', mask: '', cidr: '', description: '' };
        curBlock = { type: 'obj-net', obj };
        continue;
      }

      // Object service
      if ((m = trimmed.match(/^object\s+service\s+(\S+)/i))) {
        const obj = { name: m[1], protocol: 'tcp', port: 'any', srcPort: '', description: '' };
        model.serviceObjects.push(obj);
        curBlock = { type: 'obj-svc', obj };
        continue;
      }

      // Object-group network
      if ((m = trimmed.match(/^object-group\s+network\s+(\S+)/i))) {
        const grp = { name: m[1], members: [], description: '' };
        model.addressGroups.push(grp);
        curBlock = { type: 'grp-net', obj: grp };
        continue;
      }

      // Object-group service
      if ((m = trimmed.match(/^object-group\s+service\s+(\S+)(?:\s+(tcp|udp|tcp-udp))?/i))) {
        const grp = { name: m[1], members: [], description: m[2] ? `protocol ${m[2]}` : '' };
        model.serviceGroups.push(grp);
        curBlock = { type: 'grp-svc', obj: grp, defaultProto: (m[2] || 'tcp').toLowerCase() };
        continue;
      }

      // Access-group binding
      if ((m = trimmed.match(/^access-group\s+(\S+)\s+(in|out)\s+interface\s+(\S+)/i))) {
        aclBindings[m[1]] = { direction: m[2].toLowerCase(), iface: m[3] };
        continue;
      }

      // Access-list extended
      if ((m = trimmed.match(/^access-list\s+(\S+)\s+extended\s+(permit|deny)\s+(.+)$/i))) {
        const aclName = m[1];
        const action = m[2].toLowerCase() === 'permit' ? 'allow' : 'deny';
        const rest = m[3];
        const disabled = /\binactive\b/i.test(rest);
        const log = /\blog\b/i.test(rest);
        const trMatch = rest.match(/\btime-range\s+(\S+)/i);
        const tokens = rest.replace(/\b(log(\s+\S+)?|inactive|time-range\s+\S+)\b/gi, '').trim().split(/\s+/);

        let idx = 0;
        let proto = tokens[idx++] || 'ip';
        let service = [];
        if (proto === 'object-group' || proto === 'object') {
          service.push(tokens[idx++] || 'any');
        } else if (proto === 'ip') {
          service.push('any');
        } else {
          service.push(proto.toLowerCase());
        }

        const parseEndpoint = () => {
          const t = tokens[idx++];
          if (!t) return 'any';
          if (t === 'any' || t === 'any4' || t === 'any6') return 'any';
          if (t === 'host') return `${tokens[idx++] || '0.0.0.0'}/32`;
          if (t === 'object' || t === 'object-group') return tokens[idx++] || 'any';
          if (/^\d+\.\d+\.\d+\.\d+$/.test(t) && /^\d+\.\d+\.\d+\.\d+$/.test(tokens[idx] || '')) {
            const mask = tokens[idx++];
            return `${t}/${maskToCidr(mask)}`;
          }
          return t;
        };

        const src = parseEndpoint();
        const dst = parseEndpoint();

        // Port specifier after dst
        if (tokens[idx] === 'eq' && tokens[idx + 1]) {
          const pName = tokens[idx + 1].toLowerCase();
          const portVal = WELL_KNOWN_PORTS[pName] ? WELL_KNOWN_PORTS[pName].port : pName;
          service = [`${proto.toLowerCase()}/${portVal}`];
        } else if (tokens[idx] === 'range' && tokens[idx + 1] && tokens[idx + 2]) {
          service = [`${proto.toLowerCase()}/${tokens[idx + 1]}-${tokens[idx + 2]}`];
        }

        model.policies.push({
          id: ruleId++,
          name: `${aclName}_${ruleId - 1}`,
          srcZone: aclName, // resolved after bindings
          dstZone: 'any',
          srcAddr: [src],
          dstAddr: [dst],
          service,
          app: [],
          action,
          enabled: !disabled,
          log,
          schedule: trMatch ? trMatch[1] : '',
          comment: '',
          raw: trimmed,
        });
        continue;
      }

      // Manual / Twice NAT: nat (inside,outside) source ...
      if ((m = trimmed.match(/^nat\s+\(([^,]+),([^)]+)\)\s+(.+)$/i))) {
        const srcZone = m[1].trim();
        const dstZone = m[2].trim();
        const body = m[3];
        const isStatic = /\bsource\s+static\b/i.test(body);
        const hasDst = /\bdestination\s+static\b/i.test(body);
        const type = hasDst ? 'twice' : isStatic ? 'static' : /\binterface\b/i.test(body) ? 'pat' : 'source';
        const srcM = body.match(/source\s+(?:dynamic|static)\s+(\S+)\s+(\S+)/i);
        const dstM = body.match(/destination\s+static\s+(\S+)\s+(\S+)/i);
        const svcM = body.match(/service\s+(\S+)\s+(\S+)/i);
        model.natRules.push({
          id: natId++,
          name: `NAT_${natId - 1}`,
          type,
          srcZone,
          dstZone,
          origSrc: srcM ? srcM[1] : 'any',
          transSrc: srcM ? srcM[2] : 'interface',
          origDst: dstM ? dstM[1] : 'any',
          transDst: dstM ? dstM[2] : '',
          origSvc: svcM ? svcM[1] : 'any',
          transSvc: svcM ? svcM[2] : '',
          enabled: !/\binactive\b/i.test(body),
          comment: '',
          raw: trimmed,
        });
        continue;
      }

      // Static routes: route outside 0.0.0.0 0.0.0.0 203.0.113.1 1
      if ((m = trimmed.match(/^route\s+(\S+)\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)(?:\s+(\d+))?/i))) {
        model.staticRoutes.push({
          destination: m[2],
          mask: m[3],
          cidr: `${m[2]}/${maskToCidr(m[3])}`,
          gateway: m[4],
          interface: m[1],
          distance: m[5] ? Number(m[5]) : 1,
          comment: '',
        });
        continue;
      }

      // Dynamic routing summary
      if ((m = trimmed.match(/^router\s+(bgp|ospf|eigrp)\s+(\S+)/i))) {
        model.dynamicRouting.push({ protocol: m[1].toLowerCase(), summary: `ASA ${m[1].toUpperCase()} process/AS ${m[2]} — review routing redistribution & timers manually.` });
        model.manualItems.push({
          category: 'Dynamic Routing',
          item: `router ${m[1]} ${m[2]}`,
          reason: 'Dynamic routing protocols require neighbour/area/redistribution verification on target.',
          suggestedFix: `Configure ${m[1].toUpperCase()} manually in Phase 3 after static routes and interfaces are verified.`,
        });
        continue;
      }

      // Tunnel-group VPN
      if ((m = trimmed.match(/^tunnel-group\s+(\S+)\s+type\s+(ipsec-l2l|remote-access)/i))) {
        if (m[2].toLowerCase() === 'ipsec-l2l') {
          model.vpn.siteToSite.push({
            name: `VPN_${m[1].replace(/\./g, '_')}`,
            peerIp: m[1],
            localSubnet: 'See crypto ACL',
            remoteSubnet: 'See crypto ACL',
            ikeVersion: 'IKEv2/v1',
            encryption: 'AES-256',
            dhGroup: 'Group 14',
            interface: 'outside',
            pskMasked: '[REDACTED-PSK]',
          });
        } else {
          model.vpn.remoteAccess.push({
            name: m[1],
            type: 'AnyConnect / Remote Access VPN',
            portalInterface: 'outside',
            pool: 'See ip local pool',
            auth: 'AAA/Local',
            splitTunnel: 'Review group-policy',
          });
        }
        continue;
      }

      // Time-range / schedules
      if ((m = trimmed.match(/^time-range\s+(\S+)/i))) {
        model.schedules.push({ name: m[1], type: 'recurring', days: 'Configured in ASA', startTime: '', endTime: '', raw: trimmed });
        continue;
      }

      // Users
      if ((m = trimmed.match(/^username\s+(\S+)\s+/i))) {
        model.users.push({ username: m[1], role: /privilege\s+15/i.test(trimmed) ? 'admin' : 'user', authType: 'local' });
        continue;
      }

      // Logging
      if ((m = trimmed.match(/^logging\s+host\s+(\S+)\s+(\d+\.\d+\.\d+\.\d+)(?:\s+(\d+)\/(\d+))?/i))) {
        model.logging.syslogServers.push({ ip: m[2], port: m[4] || '514', protocol: m[3] === '6' ? 'tcp' : 'udp', facility: m[1] });
        continue;
      }

      // Unsupported ASA inspection / MPF / policy-map
      if (/^policy-map\s+global_policy/i.test(trimmed)) {
        model.manualItems.push({
          category: 'Inspection / MPF',
          item: trimmed,
          reason: 'Cisco ASA Modular Policy Framework (MPF) inspections do not map 1:1 to NGFW profiles.',
          suggestedFix: 'Map required ALGs/IPS profiles natively on the target firewall.',
        });
      }
      continue;
    }

    // Indented sub-commands inside current block
    if (!curBlock) continue;
    let m;

    if (curBlock.type === 'interface') {
      if ((m = trimmed.match(/^nameif\s+(\S+)/i))) {
        curBlock.obj.zone = m[1];
        ensureZone(m[1], curBlock.obj.name);
      } else if ((m = trimmed.match(/^ip\s+address\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)/i))) {
        curBlock.obj.ip = m[1];
        curBlock.obj.mask = m[2];
        curBlock.obj.cidr = `${m[1]}/${maskToCidr(m[2])}`;
      } else if ((m = trimmed.match(/^vlan\s+(\d+)/i))) {
        curBlock.obj.vlan = m[1];
      } else if ((m = trimmed.match(/^description\s+(.+)$/i))) {
        curBlock.obj.description = m[1];
      } else if (/^shutdown$/i.test(trimmed)) {
        curBlock.obj.enabled = false;
      }
    } else if (curBlock.type === 'obj-net') {
      if ((m = trimmed.match(/^host\s+(\d+\.\d+\.\d+\.\d+)/i))) {
        curBlock.obj.type = 'host';
        curBlock.obj.value = m[1];
        curBlock.obj.mask = '255.255.255.255';
        curBlock.obj.cidr = `${m[1]}/32`;
        model.addressObjects.push(curBlock.obj);
      } else if ((m = trimmed.match(/^subnet\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)/i))) {
        curBlock.obj.type = 'subnet';
        curBlock.obj.value = m[1];
        curBlock.obj.mask = m[2];
        curBlock.obj.cidr = `${m[1]}/${maskToCidr(m[2])}`;
        model.addressObjects.push(curBlock.obj);
      } else if ((m = trimmed.match(/^range\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)/i))) {
        curBlock.obj.type = 'range';
        curBlock.obj.value = `${m[1]}-${m[2]}`;
        curBlock.obj.cidr = `${m[1]}-${m[2]}`;
        model.addressObjects.push(curBlock.obj);
      } else if ((m = trimmed.match(/^fqdn\s+(?:v4\s+)?(\S+)/i))) {
        model.fqdnObjects.push({ name: curBlock.obj.name, fqdn: m[1], description: curBlock.obj.description });
      } else if ((m = trimmed.match(/^description\s+(.+)$/i))) {
        curBlock.obj.description = m[1];
      } else if ((m = trimmed.match(/^nat\s+\(([^,]+),([^)]+)\)\s+(dynamic|static)\s+(.+)$/i))) {
        const kind = m[3].toLowerCase();
        const trans = m[4].trim().split(/\s+/)[0];
        model.natRules.push({
          id: natId++,
          name: `AutoNAT_${curBlock.obj.name}`,
          type: kind === 'static' ? 'static' : trans === 'interface' ? 'pat' : 'source',
          srcZone: m[1].trim(),
          dstZone: m[2].trim(),
          origSrc: curBlock.obj.name,
          origDst: 'any',
          origSvc: 'any',
          transSrc: trans,
          transDst: '',
          transSvc: '',
          enabled: true,
          comment: 'Object Auto-NAT',
          raw: `object network ${curBlock.obj.name} -> ${trimmed}`,
        });
      }
    } else if (curBlock.type === 'obj-svc') {
      if ((m = trimmed.match(/^service\s+(tcp|udp|icmp)\s+(?:destination\s+)?(?:eq\s+(\S+)|range\s+(\S+)\s+(\S+))?/i))) {
        curBlock.obj.protocol = m[1].toLowerCase();
        if (m[2]) {
          const p = m[2].toLowerCase();
          curBlock.obj.port = WELL_KNOWN_PORTS[p] ? WELL_KNOWN_PORTS[p].port : p;
        } else if (m[3] && m[4]) {
          curBlock.obj.port = `${m[3]}-${m[4]}`;
        }
      }
    } else if (curBlock.type === 'grp-net') {
      if ((m = trimmed.match(/^network-object\s+object\s+(\S+)/i))) {
        curBlock.obj.members.push(m[1]);
      } else if ((m = trimmed.match(/^network-object\s+host\s+(\d+\.\d+\.\d+\.\d+)/i))) {
        curBlock.obj.members.push(`${m[1]}/32`);
      } else if ((m = trimmed.match(/^network-object\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)/i))) {
        curBlock.obj.members.push(`${m[1]}/${maskToCidr(m[2])}`);
      } else if ((m = trimmed.match(/^group-object\s+(\S+)/i))) {
        curBlock.obj.members.push(m[1]);
      }
    } else if (curBlock.type === 'grp-svc') {
      if ((m = trimmed.match(/^port-object\s+eq\s+(\S+)/i))) {
        const p = m[1].toLowerCase();
        curBlock.obj.members.push(`${curBlock.defaultProto}/${WELL_KNOWN_PORTS[p] ? WELL_KNOWN_PORTS[p].port : p}`);
      } else if ((m = trimmed.match(/^service-object\s+(tcp|udp|tcp-udp)\s+destination\s+eq\s+(\S+)/i))) {
        const p = m[2].toLowerCase();
        curBlock.obj.members.push(`${m[1].toLowerCase()}/${WELL_KNOWN_PORTS[p] ? WELL_KNOWN_PORTS[p].port : p}`);
      } else if ((m = trimmed.match(/^service-object\s+object\s+(\S+)/i))) {
        curBlock.obj.members.push(m[1]);
      }
    }
  }

  // Resolve ACL bindings into srcZone / dstZone
  for (const pol of model.policies) {
    const bind = aclBindings[pol.srcZone];
    if (bind) {
      if (bind.direction === 'in') {
        pol.srcZone = bind.iface;
        pol.dstZone = 'any';
      } else {
        pol.srcZone = 'any';
        pol.dstZone = bind.iface;
      }
    }
  }

  return model;
}
