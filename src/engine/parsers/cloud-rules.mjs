// Cloud Firewall Rule Parsers: AWS SG/NACL JSON, Azure NSG JSON/ARM, GCP Firewall JSON, OCI Security List JSON
import { createEmptyModel } from '../model.mjs';

export function parseAwsSgJson(rawText) {
  const model = createEmptyModel('aws-sg');
  model.meta.detectedFormat = 'json';
  model.meta.version = 'AWS Security Group / NACL JSON';
  const data = JSON.parse(String(rawText || '{}'));
  const groups = data.SecurityGroups || (data.IpPermissions ? [data] : []);
  let rid = 1;

  for (const sg of groups) {
    const sgName = sg.GroupName || sg.GroupId || 'aws-sg';
    model.meta.hostname = sgName;
    for (const perm of sg.IpPermissions || []) {
      const proto = perm.IpProtocol === '-1' ? 'any' : String(perm.IpProtocol || 'tcp').toLowerCase();
      const port = perm.FromPort != null ? (perm.ToPort && perm.ToPort !== perm.FromPort ? `${perm.FromPort}-${perm.ToPort}` : String(perm.FromPort)) : 'any';
      const cidrs = (perm.IpRanges || []).map((r) => r.CidrIp).filter(Boolean);
      const srcs = cidrs.length ? cidrs : ['any'];
      model.policies.push({
        id: rid++,
        name: `${sgName}_in_${rid - 1}`,
        srcZone: 'untrust',
        dstZone: sgName,
        srcAddr: srcs,
        dstAddr: ['any'],
        service: [proto === 'any' ? 'any' : `${proto}/${port}`],
        app: [],
        action: 'allow',
        enabled: true,
        log: true,
        schedule: '',
        comment: (perm.IpRanges && perm.IpRanges[0] && perm.IpRanges[0].Description) || 'AWS SG Ingress',
        raw: JSON.stringify(perm),
      });
    }
    for (const perm of sg.IpPermissionsEgress || []) {
      const proto = perm.IpProtocol === '-1' ? 'any' : String(perm.IpProtocol || 'tcp').toLowerCase();
      const port = perm.FromPort != null ? (perm.ToPort && perm.ToPort !== perm.FromPort ? `${perm.FromPort}-${perm.ToPort}` : String(perm.FromPort)) : 'any';
      const cidrs = (perm.IpRanges || []).map((r) => r.CidrIp).filter(Boolean);
      model.policies.push({
        id: rid++,
        name: `${sgName}_out_${rid - 1}`,
        srcZone: sgName,
        dstZone: 'untrust',
        srcAddr: ['any'],
        dstAddr: cidrs.length ? cidrs : ['any'],
        service: [proto === 'any' ? 'any' : `${proto}/${port}`],
        app: [],
        action: 'allow',
        enabled: true,
        log: true,
        schedule: '',
        comment: 'AWS SG Egress',
        raw: JSON.stringify(perm),
      });
    }
  }
  return model;
}

export function parseAzureNsgJson(rawText) {
  const model = createEmptyModel('azure-nsg');
  model.meta.detectedFormat = 'json';
  model.meta.version = 'Azure NSG JSON / ARM';
  const data = JSON.parse(String(rawText || '{}'));
  const rules =
    data.securityRules ||
    (data.properties && data.properties.securityRules) ||
    (Array.isArray(data.resources) && data.resources[0]?.properties?.securityRules) ||
    [];
  if (data.name) model.meta.hostname = data.name;
  let rid = 1;

  for (const r of rules) {
    const p = r.properties || r;
    const proto = String(p.protocol || '*').toLowerCase();
    const port = p.destinationPortRange || (p.destinationPortRanges || []).join(',') || '*';
    const src = p.sourceAddressPrefix || (p.sourceAddressPrefixes || []).join(',') || '*';
    const dst = p.destinationAddressPrefix || (p.destinationAddressPrefixes || []).join(',') || '*';
    const dir = String(p.direction || 'Inbound').toLowerCase();
    model.policies.push({
      id: rid++,
      name: r.name || `Azure_Rule_${rid - 1}`,
      srcZone: dir === 'inbound' ? 'untrust' : 'vnet',
      dstZone: dir === 'inbound' ? 'vnet' : 'untrust',
      srcAddr: [src === '*' || src === 'Internet' ? 'any' : src],
      dstAddr: [dst === '*' || dst === 'VirtualNetwork' ? 'any' : dst],
      service: [proto === '*' ? 'any' : `${proto}/${port === '*' ? 'any' : port}`],
      app: [],
      action: String(p.access || 'Allow').toLowerCase() === 'allow' ? 'allow' : 'deny',
      enabled: true,
      log: true,
      schedule: '',
      comment: p.description || `Priority ${p.priority || 100}`,
      raw: JSON.stringify(r),
    });
  }
  return model;
}

export function parseGcpFirewallJson(rawText) {
  const model = createEmptyModel('gcp-firewall');
  model.meta.detectedFormat = 'json';
  model.meta.version = 'GCP VPC Firewall JSON';
  const parsed = JSON.parse(String(rawText || '[]'));
  const rules = Array.isArray(parsed) ? parsed : parsed.items || [parsed];
  let rid = 1;

  for (const r of rules) {
    const dir = String(r.direction || 'INGRESS').toUpperCase();
    const allowList = r.allowed || [];
    const denyList = r.denied || [];
    const action = denyList.length ? 'deny' : 'allow';
    const entries = denyList.length ? denyList : allowList;
    const svcs = [];
    for (const e of entries) {
      const pr = String(e.IPProtocol || 'all').toLowerCase();
      if (e.ports && e.ports.length) {
        for (const pt of e.ports) svcs.push(`${pr}/${pt}`);
      } else {
        svcs.push(pr === 'all' ? 'any' : pr);
      }
    }
    model.policies.push({
      id: rid++,
      name: r.name || `gcp_fw_${rid - 1}`,
      srcZone: dir === 'INGRESS' ? 'untrust' : 'vpc',
      dstZone: dir === 'INGRESS' ? 'vpc' : 'untrust',
      srcAddr: (r.sourceRanges && r.sourceRanges.length) ? r.sourceRanges : ['any'],
      dstAddr: (r.destinationRanges && r.destinationRanges.length) ? r.destinationRanges : ['any'],
      service: svcs.length ? svcs : ['any'],
      app: [],
      action,
      enabled: !r.disabled,
      log: Boolean(r.logConfig && r.logConfig.enable),
      schedule: '',
      comment: r.description || `Priority ${r.priority || 1000}`,
      raw: JSON.stringify(r),
    });
  }
  return model;
}

export function parseOciSecListJson(rawText) {
  const model = createEmptyModel('oci-seclist');
  model.meta.detectedFormat = 'json';
  model.meta.version = 'OCI Security List / NSG JSON';
  const data = JSON.parse(String(rawText || '{}'));
  const ingress = data['ingress-security-rules'] || data.ingressSecurityRules || [];
  const egress = data['egress-security-rules'] || data.egressSecurityRules || [];
  if (data['display-name'] || data.displayName) model.meta.hostname = data['display-name'] || data.displayName;
  let rid = 1;

  const protoMap = { '6': 'tcp', '17': 'udp', '1': 'icmp', all: 'any' };
  const addRules = (list, dir) => {
    for (const r of list) {
      const pr = protoMap[String(r.protocol || 'all').toLowerCase()] || String(r.protocol || 'tcp');
      const opts = r['tcp-options'] || r.tcpOptions || r['udp-options'] || r.udpOptions;
      const dpr = opts && (opts['destination-port-range'] || opts.destinationPortRange);
      const port = dpr ? (dpr.min === dpr.max ? String(dpr.min) : `${dpr.min}-${dpr.max}`) : 'any';
      model.policies.push({
        id: rid++,
        name: `oci_${dir}_${rid - 1}`,
        srcZone: dir === 'in' ? 'untrust' : 'vcn',
        dstZone: dir === 'in' ? 'vcn' : 'untrust',
        srcAddr: dir === 'in' ? [r.source || '0.0.0.0/0'] : ['any'],
        dstAddr: dir === 'out' ? [r.destination || '0.0.0.0/0'] : ['any'],
        service: [pr === 'any' ? 'any' : `${pr}/${port}`],
        app: [],
        action: 'allow',
        enabled: true,
        log: true,
        schedule: '',
        comment: r.description || `OCI ${dir} rule`,
        raw: JSON.stringify(r),
      });
    }
  };
  addRules(ingress, 'in');
  addRules(egress, 'out');
  return model;
}
