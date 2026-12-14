// Cloud IaC Generators (5 Cloud Targets):
// 1. AWS Security Groups + NACL (Terraform)
// 2. AWS Network Firewall Rule Groups (Suricata + Terraform)
// 3. Azure NSG + Azure Firewall Policy (Terraform + Bicep)
// 4. GCP VPC Firewall Rules / Cloud NGFW Policy (Terraform)
// 5. OCI Security Lists / NSG (Terraform)
import { createNameSanitizer } from '../model.mjs';

const DISCLAIMER = '# Automated draft. Review and test in a lab before production. Unsupported items are listed in the report.';

function parseProtoPort(svcStr) {
  const s = String(svcStr || 'any').toLowerCase();
  if (s === 'any' || s === 'all' || s === 'ip') return { proto: 'any', from: 0, to: 65535, portStr: 'any' };
  const m = s.match(/^(tcp|udp|icmp)\/(\d+)(?:-(\d+))?/);
  if (m) return { proto: m[1], from: Number(m[2]), to: Number(m[3] || m[2]), portStr: m[3] ? `${m[2]}-${m[3]}` : m[2] };
  if (/https|443/.test(s)) return { proto: 'tcp', from: 443, to: 443, portStr: '443' };
  if (/http|80|www/.test(s)) return { proto: 'tcp', from: 80, to: 80, portStr: '80' };
  if (/ssh|22/.test(s)) return { proto: 'tcp', from: 22, to: 22, portStr: '22' };
  if (/dns|domain|53/.test(s)) return { proto: 'udp', from: 53, to: 53, portStr: '53' };
  if (/rdp|3389/.test(s)) return { proto: 'tcp', from: 3389, to: 3389, portStr: '3389' };
  return { proto: 'tcp', from: 443, to: 443, portStr: '443' };
}

function normalizeCidr(addr, addrMap) {
  if (!addr || addr === 'any' || addr === 'all' || addr === '0.0.0.0/0') return '0.0.0.0/0';
  if (addrMap.has(addr)) return addrMap.get(addr);
  if (/^\d+\.\d+\.\d+\.\d+\/\d+$/.test(addr)) return addr;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(addr)) return `${addr}/32`;
  return '0.0.0.0/0';
}

function buildAddrMap(model) {
  const map = new Map();
  for (const o of model.addressObjects || []) {
    if (o.cidr && /^\d+\.\d+\.\d+\.\d+\/\d+$/.test(o.cidr)) map.set(o.name, o.cidr);
  }
  return map;
}

export function generateCloudTarget(model, cloudTarget) {
  const addrMap = buildAddrMap(model);
  const { sanitize, renameLog } = createNameSanitizer('fortigate');
  const redesignItems = [];
  const limitWarnings = [];
  const mapped1to1 = [];
  const rules = (model.policies || []).filter((p) => p.enabled !== false);

  // Common redesign flags (NAT, App-ID, User-ID, IPS, VPN)
  if ((model.natRules || []).length > 0) {
    redesignItems.push({
      area: 'NAT Rules',
      count: model.natRules.length,
      reason: 'Cloud Security Groups/NSGs do not perform NAT. Replace outbound PAT with NAT Gateway/Azure Firewall SNAT and inbound VIPs with ALB/NLB/App Gateway.',
    });
  }
  if ((model.policies || []).some((p) => p.app && p.app.length > 0)) {
    redesignItems.push({
      area: 'App-ID / L7 Inspection',
      count: model.policies.filter((p) => p.app && p.app.length).length,
      reason: 'Native SGs/NSGs are L3/L4 stateful only. Use AWS Network Firewall, Azure Firewall Premium, GCP Cloud NGFW, or VM-Series/FortiGate-VM for L7 App-ID/IPS.',
    });
  }
  if ((model.vpn?.siteToSite || []).length > 0 || (model.vpn?.remoteAccess || []).length > 0) {
    redesignItems.push({
      area: 'Site-to-Site & Remote Access VPN',
      count: (model.vpn?.siteToSite?.length || 0) + (model.vpn?.remoteAccess?.length || 0),
      reason: 'Migrate IPsec VPNs to Transit Gateway/VPN Gateway/Cloud VPN/DRG v2 and remote access to Client VPN/Zero Trust.',
    });
  }
  if ((model.users || []).length > 0) {
    redesignItems.push({
      area: 'User-ID / Local Users',
      count: model.users.length,
      reason: 'Cloud firewalls use IAM roles, Entra ID, or SASE identity instead of local firewall user accounts.',
    });
  }

  let output = '';
  let landingZoneAdvice = '';

  if (cloudTarget === 'aws-sg-nacl') {
    if (rules.length > 60) limitWarnings.push(`AWS Security Group default quota is 60 inbound + 60 outbound rules per SG (${rules.length} rules detected — split by tier or request quota increase).`);
    if (rules.length > 20) limitWarnings.push('AWS Network ACL default quota is 20 rules per NACL (max 40). Keep NACLs coarse and enforce granular rules in SGs.');

    const allowRules = rules.filter((r) => r.action === 'allow');
    const denyRules = rules.filter((r) => r.action === 'deny');
    if (denyRules.length) {
      redesignItems.push({ area: 'Explicit Deny Rules', count: denyRules.length, reason: 'AWS Security Groups are allow-only. Explicit DENY rules were placed into the stateless Network ACL section.' });
    }
    mapped1to1.push(`${allowRules.length} allow rules -> aws_security_group_rule`, `${denyRules.length} deny rules -> aws_network_acl_rule`);

    const lines = [
      DISCLAIMER,
      `# Target: AWS Security Groups + Network ACL (Terraform HCL)`,
      `# Source: ${model.meta.sourceVendor} (${model.meta.hostname})`,
      '',
      'resource "aws_security_group" "migrated_sg" {',
      `  name        = "${sanitize(model.meta.hostname, 'sg')}-migrated"`,
      '  description = "Migrated via TechClick Cloud Converter (Review before apply)"',
      '  vpc_id      = var.vpc_id',
      '}',
      '',
    ];
    allowRules.forEach((r, i) => {
      const pp = parseProtoPort(r.service[0]);
      const cidr = normalizeCidr(r.srcAddr[0], addrMap);
      lines.push(`resource "aws_vpc_security_group_ingress_rule" "rule_${i + 1}" {`);
      lines.push('  security_group_id = aws_security_group.migrated_sg.id');
      lines.push(`  description       = "${sanitize(r.name, 'r')}"`);
      lines.push(`  cidr_ipv4         = "${cidr}"`);
      lines.push(`  ip_protocol       = "${pp.proto === 'any' ? '-1' : pp.proto}"`);
      if (pp.proto !== 'any') {
        lines.push(`  from_port         = ${pp.from}`);
        lines.push(`  to_port           = ${pp.to}`);
      }
      lines.push('}', '');
    });
    if (denyRules.length) {
      lines.push('# Explicit DENY rules mapped to AWS Network ACL (stateless)');
      denyRules.forEach((r, i) => {
        const pp = parseProtoPort(r.service[0]);
        lines.push(`resource "aws_network_acl_rule" "deny_${i + 1}" {`);
        lines.push('  network_acl_id = var.network_acl_id');
        lines.push(`  rule_number    = ${(i + 1) * 100}`);
        lines.push('  egress         = false');
        lines.push(`  protocol       = "${pp.proto === 'any' ? '-1' : pp.proto}"`);
        lines.push('  rule_action    = "deny"');
        lines.push(`  cidr_block     = "${normalizeCidr(r.srcAddr[0], addrMap)}"`);
        lines.push('}', '');
      });
    }
    output = lines.join('\n');
    landingZoneAdvice = 'Use AWS Control Tower multi-account Landing Zone with a central Inspection VPC attached via AWS Transit Gateway, plus NAT Gateways in public subnets and per-tier Security Groups in spoke VPCs.';
  } else if (cloudTarget === 'aws-network-firewall') {
    if (rules.length > 1000) limitWarnings.push('AWS Network Firewall stateful rule group capacity should be sized explicitly before creation (cannot be resized in-place).');
    mapped1to1.push(`${rules.length} policies -> Suricata stateful rules inside aws_networkfirewall_rule_group`);
    const suricata = rules.map((r, i) => {
      const pp = parseProtoPort(r.service[0]);
      const act = r.action === 'allow' ? 'pass' : 'drop';
      const src = normalizeCidr(r.srcAddr[0], addrMap);
      const dst = normalizeCidr(r.dstAddr[0], addrMap);
      return `${act} ${pp.proto === 'any' ? 'ip' : pp.proto} ${src} any -> ${dst} ${pp.portStr} (msg:"${sanitize(r.name, 'r')}"; sid:${100001 + i}; rev:1;)`;
    });
    output = [
      DISCLAIMER,
      '# Target: AWS Network Firewall Rule Group (Suricata + Terraform HCL)',
      '',
      'resource "aws_networkfirewall_rule_group" "migrated_suricata" {',
      `  capacity = ${Math.max(100, rules.length * 2)}`,
      `  name     = "${sanitize(model.meta.hostname, 'anfw')}-rules"`,
      '  type     = "STATEFUL"',
      '  rule_group {',
      '    rules_source {',
      '      rules_string = <<-EOT',
      ...suricata.map((l) => `        ${l}`),
      '      EOT',
      '    }',
      '  }',
      '}',
    ].join('\n');
    landingZoneAdvice = 'Deploy AWS Network Firewall endpoints across 2+ AZs in a dedicated Inspection VPC behind Transit Gateway with Appliance Mode enabled to prevent asymmetric routing.';
  } else if (cloudTarget === 'azure-nsg-fw') {
    if (rules.length > 1000) limitWarnings.push('Azure NSG supports up to 1,000 custom security rules per NSG; use Application Security Groups (ASGs) or Azure Firewall Policy for large rulebases.');
    mapped1to1.push(`${rules.length} policies -> azurerm_network_security_group + Azure Firewall Policy (Terraform & Bicep)`);
    const tfLines = [
      DISCLAIMER,
      '# Target: Azure NSG + Azure Firewall Policy (Terraform HCL + Bicep)',
      '',
      'resource "azurerm_network_security_group" "migrated_nsg" {',
      `  name                = "${sanitize(model.meta.hostname, 'nsg')}-nsg"`,
      '  location            = var.location',
      '  resource_group_name = var.resource_group_name',
      '',
    ];
    rules.forEach((r, i) => {
      const pp = parseProtoPort(r.service[0]);
      tfLines.push('  security_rule {');
      tfLines.push(`    name                       = "${sanitize(r.name, 'r')}"`);
      tfLines.push(`    priority                   = ${100 + i * 10}`);
      tfLines.push('    direction                  = "Inbound"');
      tfLines.push(`    access                     = "${r.action === 'allow' ? 'Allow' : 'Deny'}"`);
      tfLines.push(`    protocol                   = "${pp.proto === 'any' ? '*' : pp.proto.toUpperCase()}"`);
      tfLines.push('    source_port_range          = "*"');
      tfLines.push(`    destination_port_range     = "${pp.portStr === 'any' ? '*' : pp.portStr}"`);
      tfLines.push(`    source_address_prefix      = "${normalizeCidr(r.srcAddr[0], addrMap)}"`);
      tfLines.push(`    destination_address_prefix = "${normalizeCidr(r.dstAddr[0], addrMap)}"`);
      tfLines.push('  }');
    });
    tfLines.push('}', '', '// ================= AZURE BICEP EQUIVALENT =================');
    tfLines.push(`resource migratedNsg 'Microsoft.Network/networkSecurityGroups@2023-11-01' = {`);
    tfLines.push(`  name: '${sanitize(model.meta.hostname, 'nsg')}-nsg'`);
    tfLines.push('  location: resourceGroup().location');
    tfLines.push('  properties: { securityRules: [');
    rules.forEach((r, i) => {
      const pp = parseProtoPort(r.service[0]);
      tfLines.push(`    { name: '${sanitize(r.name, 'r')}', properties: { priority: ${100 + i * 10}, direction: 'Inbound', access: '${r.action === 'allow' ? 'Allow' : 'Deny'}', protocol: '${pp.proto === 'any' ? '*' : pp.proto.toUpperCase()}', sourcePortRange: '*', destinationPortRange: '${pp.portStr === 'any' ? '*' : pp.portStr}', sourceAddressPrefix: '${normalizeCidr(r.srcAddr[0], addrMap)}', destinationAddressPrefix: '${normalizeCidr(r.dstAddr[0], addrMap)}' } }`);
    });
    tfLines.push('  ] }', '}');
    output = tfLines.join('\n');
    landingZoneAdvice = 'Use an Azure CAF Hub-and-Spoke VNet (or Virtual WAN) with Azure Firewall in AzureFirewallSubnet, UDRs (0.0.0.0/0 -> Azure Firewall private IP) on spoke subnets, and NSGs on every workload subnet.';
  } else if (cloudTarget === 'gcp-vpc-ngfw') {
    if (rules.length > 500) limitWarnings.push('GCP VPC default quota is 500 firewall rules per network; consolidate with Hierarchical Firewall Policies or Cloud NGFW.');
    mapped1to1.push(`${rules.length} policies -> google_compute_firewall (Terraform HCL)`);
    const lines = [DISCLAIMER, '# Target: GCP VPC Firewall Rules / Cloud NGFW (Terraform HCL)', ''];
    rules.forEach((r, i) => {
      const pp = parseProtoPort(r.service[0]);
      const name = sanitize(r.name, 'gcp').toLowerCase().replace(/[^a-z0-9-]/g, '-');
      lines.push(`resource "google_compute_firewall" "${name}_${i + 1}" {`);
      lines.push(`  name          = "${name}-${i + 1}"`);
      lines.push('  network       = var.vpc_network');
      lines.push(`  priority      = ${1000 + i * 10}`);
      lines.push('  direction     = "INGRESS"');
      lines.push(`  source_ranges = ["${normalizeCidr(r.srcAddr[0], addrMap)}"]`);
      lines.push(`  ${r.action === 'allow' ? 'allow' : 'deny'} {`);
      lines.push(`    protocol = "${pp.proto === 'any' ? 'all' : pp.proto}"`);
      if (pp.proto !== 'any') lines.push(`    ports    = ["${pp.portStr}"]`);
      lines.push('  }', '}', '');
    });
    output = lines.join('\n');
    landingZoneAdvice = 'Use a GCP Shared VPC Host Project with Hierarchical Firewall Policies at the Organization/Folder level, Cloud NAT for private egress, and Cloud NGFW Enterprise for IPS inspection.';
  } else {
    // oci-seclist-nsg
    if (rules.length > 120) limitWarnings.push('OCI Network Security Group supports up to 120 rules per NSG (Security List supports 200 ingress + 200 egress).');
    mapped1to1.push(`${rules.length} policies -> oci_core_network_security_group_security_rule (Terraform HCL)`);
    const lines = [
      DISCLAIMER,
      '# Target: OCI Network Security Group (NSG) / Security List (Terraform HCL)',
      '',
      'resource "oci_core_network_security_group" "migrated_nsg" {',
      '  compartment_id = var.compartment_ocid',
      '  vcn_id         = var.vcn_id',
      `  display_name   = "${sanitize(model.meta.hostname, 'nsg')}-nsg"`,
      '}',
      '',
    ];
    rules.filter((r) => r.action === 'allow').forEach((r, i) => {
      const pp = parseProtoPort(r.service[0]);
      const protoNum = pp.proto === 'tcp' ? '6' : pp.proto === 'udp' ? '17' : pp.proto === 'icmp' ? '1' : 'all';
      lines.push(`resource "oci_core_network_security_group_security_rule" "rule_${i + 1}" {`);
      lines.push('  network_security_group_id = oci_core_network_security_group.migrated_nsg.id');
      lines.push('  direction                 = "INGRESS"');
      lines.push(`  protocol                  = "${protoNum}"`);
      lines.push(`  source                    = "${normalizeCidr(r.srcAddr[0], addrMap)}"`);
      lines.push('  source_type               = "CIDR_BLOCK"');
      if (protoNum === '6' || protoNum === '17') {
        lines.push(`  ${protoNum === '6' ? 'tcp_options' : 'udp_options'} {`);
        lines.push(`    destination_port_range { min = ${pp.from} max = ${pp.to} }`);
        lines.push('  }');
      }
      lines.push('}', '');
    });
    output = lines.join('\n');
    landingZoneAdvice = 'Deploy an OCI Hub-and-Spoke VCN topology connected via DRG v2 with a dedicated OCI Network Firewall inspection VCN, FastConnect/IPsec hybrid routing, and per-tier NSGs.';
  }

  return {
    output,
    renameLog,
    mapped1to1,
    redesignItems,
    limitWarnings,
    landingZoneAdvice,
    stats: { sourceRules: model.policies.length, convertedRules: rules.length, redesignCount: redesignItems.length, warningCount: limitWarnings.length },
  };
}
