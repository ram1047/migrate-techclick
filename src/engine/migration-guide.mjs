// Dynamic 7-Phase Migration Guide Generator built directly from the parsed firewall model

const TARGET_LOAD_COMMANDS = {
  fortigate: {
    verify: 'diagnose debug config-error-log read',
    routeCheck: 'get router info routing-table all',
    vpnCheck: 'get vpn ipsec tunnel summary',
    arpClear: 'execute clear system arp table',
    rollback: 'execute restore config flash <backup-filename>',
  },
  'palo-alto': {
    verify: 'validate full && commit check',
    routeCheck: 'show routing route',
    vpnCheck: 'show vpn flow && show vpn ike-sa',
    arpClear: 'clear arp all',
    rollback: 'load config from <golden-backup.xml> && commit',
  },
  'cisco-asa': {
    verify: 'show running-config && show access-list',
    routeCheck: 'show route',
    vpnCheck: 'show crypto ikev2 sa && show crypto ipsec sa',
    arpClear: 'clear arp',
    rollback: 'configure replace disk0:/golden-backup.cfg',
  },
  checkpoint: {
    verify: 'mgmt_cli verify-policy policy-package "Standard"',
    routeCheck: 'clish -c "show route"',
    vpnCheck: 'vpn tu tlist',
    arpClear: 'ip neigh flush all',
    rollback: 'Revert to pre-cutover SmartConsole revision & Install Policy',
  },
  'juniper-srx': {
    verify: 'commit check',
    routeCheck: 'show route',
    vpnCheck: 'show security ike security-associations && show security ipsec security-associations',
    arpClear: 'clear arp',
    rollback: 'rollback 1 && commit',
  },
  pfsense: {
    verify: 'Diagnostics -> Backup & Restore -> Validate XML',
    routeCheck: 'Diagnostics -> Routes (netstat -rn)',
    vpnCheck: 'Status -> IPsec',
    arpClear: 'arp -da',
    rollback: 'Diagnostics -> Backup & Restore -> Config History -> Revert',
  },
  sophos: {
    verify: 'Backup & Firmware -> Import/Export -> Check Import Log',
    routeCheck: 'system diagnostics utilities route lookup',
    vpnCheck: 'VPN -> IPsec Connections -> Verify Active Status',
    arpClear: 'system diagnostics utilities arp flush',
    rollback: 'Backup & Firmware -> Restore pre-cutover backup',
  },
};

export function buildMigrationGuide(model, targetVendor, ifaceMap = {}, manualItems = []) {
  const cmds = TARGET_LOAD_COMMANDS[targetVendor] || TARGET_LOAD_COMMANDS.fortigate;
  const src = model.meta.sourceVendor;
  const criticalRules = model.policies.filter((p) => p.enabled && p.action === 'allow').slice(0, 6);

  return {
    title: `7-Phase Migration Runbook: ${src.toUpperCase()} -> ${targetVendor.toUpperCase()}`,
    hostname: model.meta.hostname,
    phases: [
      {
        phase: 1,
        name: 'Pre-Migration Assessment & Readiness',
        items: [
          `Inventory confirmed: ${model.interfaces.length} interfaces, ${model.addressObjects.length + model.fqdnObjects.length} address/FQDN objects, ${model.serviceObjects.length} custom services, ${model.policies.length} security rules, ${model.natRules.length} NAT rules, ${model.staticRoutes.length} static routes, ${model.vpn.siteToSite.length} site-to-site VPNs.`,
          `Licence & hardware sizing check: confirm ${targetVendor} throughput (IPS/SSL inspection enabled), max concurrent sessions, and VPN tunnel licence count exceed peak utilisation by 40%.`,
          `Firmware check: record source firmware (${model.meta.version}) and stage target ${targetVendor} on vendor-recommended stable release.`,
          'Take encrypted golden backup of source firewall config + routing table + ARP table + active VPN SA list.',
          'Approve change window, freeze rule changes 48 hours prior, and notify stakeholders (Network, Security, App Owners, ISP, Helpdesk).',
        ],
      },
      {
        phase: 2,
        name: 'Target Design & Mapping',
        items: [
          `Interface / Zone mapping: ${model.interfaces.map((i) => `${i.name} (${i.zone || i.name} ${i.cidr || ''}) -> ${ifaceMap[i.zone || i.name] || i.zone || i.name}`).join('; ') || 'Map physical/VLAN interfaces before staging.'}`,
          'IP plan: confirm management OOB IPs, HA heartbeat/sync IPs, and transit subnet IPs have zero conflict during parallel staging.',
          'HA plan: stage Active-Passive HA cluster, verify config sync and session sync before cutover.',
          `Routing plan: ${model.staticRoutes.length} static routes${model.dynamicRouting.length ? ` + dynamic routing (${model.dynamicRouting.map((d) => d.protocol.toUpperCase()).join(', ')}) requires manual peering verification` : ''}.`,
          `VPN peer list: ${model.vpn.siteToSite.length ? model.vpn.siteToSite.map((v) => `${v.name} (${v.peerIp})`).join(', ') : 'No site-to-site VPN peers detected in config.'}`,
        ],
      },
      {
        phase: 3,
        name: 'Build & Exact Load Order',
        items: [
          'Step 1 — Interfaces & VLANs: configure physical/LAG/VLAN interfaces and IP addressing.',
          'Step 2 — Zones / Virtual Routers: bind interfaces to security zones.',
          'Step 3 — Address & FQDN Objects: load all host, subnet, range, and FQDN objects.',
          'Step 4 — Address Groups: load nested/static groups after member objects exist.',
          'Step 5 — Service Objects & Groups: load custom TCP/UDP ports before referencing in policies.',
          'Step 6 — Security Policies: import policies preserving exact top-to-bottom rule order.',
          'Step 7 — NAT Rules: load Static/VIP/Destination NAT first, then Source/PAT rules.',
          'Step 8 — Routing: load static routes and configure dynamic routing peerings.',
          'Step 9 — VPN & Logging: re-enter redacted PSKs/certificates from vault, configure syslog servers.',
          `Step 10 — Syntax Verification on ${targetVendor}: run \`${cmds.verify}\`. Resolve all ${manualItems.length} manual items listed in the report.`,
        ],
      },
      {
        phase: 4,
        name: 'Lab & Pre-Cutover Validation',
        items: [
          ...criticalRules.map(
            (r) => `Test rule "${r.name}": verify ${r.srcZone} (${r.srcAddr.join(',')}) -> ${r.dstZone} (${r.dstAddr.join(',')}) on ${r.service.join(',')} is ALLOWED and logged.`
          ),
          `NAT tests: verify outbound PAT translation and inbound VIP/DNAT port forwarding for all ${model.natRules.length} NAT rules.`,
          `VPN tests: confirm IKE Phase 1 & Phase 2 SAs establish (\`${cmds.vpnCheck}\`) and bidirectional traffic passes.`,
          `Routing table check: run \`${cmds.routeCheck}\` and confirm default route + internal summaries.`,
          `Logging check: verify live traffic and threat logs arrive at syslog server(s): ${model.logging.syslogServers.map((s) => s.ip).join(', ') || 'Configure SIEM target'}.`,
        ],
      },
      {
        phase: 5,
        name: 'Cutover Execution (With Timings)',
        items: [
          'T-30 min: Final backup of source firewall; confirm rollback cables and console access are ready.',
          'T-15 min: Power on target HA pair with data ports administratively down; verify HA sync.',
          'T-00 min: Move uplink/downlink cables (or switch VLANs) from legacy firewall to target firewall.',
          `T+05 min: Clear upstream/downstream ARP & MAC tables (\`${cmds.arpClear}\` and core switch \`clear arp-cache\`).`,
          'T+10 min: Run smoke tests (outbound internet, inbound public apps, VPN tunnels, DNS, AD/SSO, SIEM logs).',
          'T+30 min: Monitor CPU, memory, session table, drop counters, and application owners sign-off.',
        ],
      },
      {
        phase: 6,
        name: 'Rollback Plan',
        items: [
          'Trigger conditions: P1 business application outage unresolved > 20 minutes, core routing instability, or critical VPN tunnel failure.',
          'Step 1: Halt further changes and announce rollback on bridge.',
          'Step 2: Disconnect target firewall data interfaces and reconnect legacy firewall (kept powered on and unchanged).',
          `Step 3: Clear ARP/MAC caches on core switches and upstream ISP router; if rolling back config on target, run \`${cmds.rollback}\`.`,
          'Step 4: Re-verify baseline connectivity and capture packet/log evidence for root-cause fix before next window.',
        ],
      },
      {
        phase: 7,
        name: 'Post-Migration Hygiene & Sign-Off',
        items: [
          'Day 7 review: inspect policy hit-counts, implicit deny logs, and IPS/App-ID false positives.',
          'Day 30 review: remove temporary migration allow rules, zero-hit legacy rules, and unused objects.',
          'Update HLD/LLD documentation, IPAM, CMDB, and monitoring/backup automation.',
          'Decommission legacy firewall after 30-day soak and archive final configuration backup. Obtain formal sign-off.',
        ],
      },
    ],
  };
}
