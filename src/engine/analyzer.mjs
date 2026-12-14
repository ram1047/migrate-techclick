// Security findings & rule hygiene analyzer for parsed firewall configs

function isAnyList(arr) {
  if (!arr || !arr.length) return true;
  return arr.some((v) => /^(any|all|0\.0\.0\.0\/0|::\/0)$/i.test(String(v).trim()));
}

export function analyzeSecurity(model) {
  const findings = [];

  // 1. Any-Any allow rules & overly permissive services
  for (const rule of model.policies) {
    if (!rule.enabled) {
      findings.push({
        severity: 'low',
        category: 'Disabled Rule',
        item: rule.name || `Rule #${rule.id}`,
        detail: 'Rule is disabled in source configuration. Review whether it should be retired instead of migrated.',
        suggestion: 'Remove disabled rules before cutover unless documented for an active change window.',
      });
      continue;
    }

    if (rule.action === 'allow') {
      const anySrc = isAnyList(rule.srcAddr);
      const anyDst = isAnyList(rule.dstAddr);
      const anySvc = isAnyList(rule.service) && isAnyList(rule.app);

      if (anySrc && anyDst && anySvc) {
        findings.push({
          severity: 'critical',
          category: 'Any-Any-Any Rule',
          item: rule.name || `Rule #${rule.id}`,
          detail: `Permits ANY source to ANY destination on ANY service (${rule.srcZone} -> ${rule.dstZone}).`,
          suggestion: 'Replace with least-privilege source/destination objects and explicit application/port profiles.',
        });
      } else if (anySrc && anyDst) {
        findings.push({
          severity: 'high',
          category: 'Any-Any Address Rule',
          item: rule.name || `Rule #${rule.id}`,
          detail: `Permits ANY source to ANY destination on service(s): ${(rule.service || []).join(', ')}.`,
          suggestion: 'Restrict source and destination to specific internal subnets or DMZ hosts.',
        });
      } else if (anySvc) {
        findings.push({
          severity: 'medium',
          category: 'Permissive Service (ANY)',
          item: rule.name || `Rule #${rule.id}`,
          detail: 'Allow rule permits all ports/services without port or App-ID restriction.',
          suggestion: 'Audit hit-counts/logs and lock down to required TCP/UDP ports or App-IDs.',
        });
      }

      if (rule.log === false) {
        findings.push({
          severity: 'low',
          category: 'Logging Disabled',
          item: rule.name || `Rule #${rule.id}`,
          detail: 'Traffic logging is disabled on an allow rule, reducing incident visibility.',
          suggestion: 'Enable session-end logging and forward to central syslog/SIEM.',
        });
      }
    }
  }

  // 2. Shadowed / redundant rules (earlier enabled rule in same zones covers later rule)
  const enabledRules = model.policies.filter((r) => r.enabled);
  for (let i = 0; i < enabledRules.length; i++) {
    const later = enabledRules[i];
    for (let j = 0; j < i; j++) {
      const earlier = enabledRules[j];
      const sameZones =
        (earlier.srcZone === later.srcZone || earlier.srcZone === 'any') &&
        (earlier.dstZone === later.dstZone || earlier.dstZone === 'any');
      if (!sameZones) continue;

      const srcCovered = isAnyList(earlier.srcAddr) || earlier.srcAddr.join(',') === later.srcAddr.join(',');
      const dstCovered = isAnyList(earlier.dstAddr) || earlier.dstAddr.join(',') === later.dstAddr.join(',');
      const svcCovered = isAnyList(earlier.service) || earlier.service.join(',') === later.service.join(',');

      if (srcCovered && dstCovered && svcCovered) {
        findings.push({
          severity: 'high',
          category: 'Shadowed / Redundant Rule',
          item: later.name || `Rule #${later.id}`,
          detail: `Shadowed by earlier rule "${earlier.name || `#${earlier.id}`}" (${earlier.action.toUpperCase()}). This rule may never be hit.`,
          suggestion: 'Verify rule order and remove or reorder before migrating to the target firewall.',
        });
        break;
      }
    }
  }

  // 3. Duplicate address objects (same CIDR/value)
  const valueMap = new Map();
  for (const obj of model.addressObjects) {
    const key = obj.cidr || obj.value;
    if (!key) continue;
    if (!valueMap.has(key)) valueMap.set(key, []);
    valueMap.get(key).push(obj.name);
  }
  for (const [val, names] of valueMap.entries()) {
    if (names.length > 1) {
      findings.push({
        severity: 'low',
        category: 'Duplicate Address Objects',
        item: names.join(', '),
        detail: `${names.length} objects define the same address (${val}).`,
        suggestion: 'Consolidate duplicates into a single canonical object before migration.',
      });
    }
  }

  // 4. Unused address & service objects
  const referenced = new Set();
  for (const g of model.addressGroups) (g.members || []).forEach((m) => referenced.add(m));
  for (const g of model.serviceGroups) (g.members || []).forEach((m) => referenced.add(m));
  for (const p of model.policies) {
    (p.srcAddr || []).forEach((a) => referenced.add(a));
    (p.dstAddr || []).forEach((a) => referenced.add(a));
    (p.service || []).forEach((s) => referenced.add(s));
  }
  for (const n of model.natRules) {
    [n.origSrc, n.origDst, n.origSvc, n.transSrc, n.transDst, n.transSvc].forEach((x) => {
      if (x) referenced.add(x);
    });
  }

  const unusedAddrs = model.addressObjects.filter((o) => !referenced.has(o.name)).map((o) => o.name);
  if (unusedAddrs.length > 0) {
    findings.push({
      severity: 'info',
      category: 'Unused Address Objects',
      item: `${unusedAddrs.length} object(s)`,
      detail: `Not referenced in any policy, group, or NAT rule: ${unusedAddrs.slice(0, 8).join(', ')}${unusedAddrs.length > 8 ? '…' : ''}.`,
      suggestion: 'Prune unused objects during pre-migration cleanup to keep the target config clean.',
    });
  }

  const unusedSvcs = model.serviceObjects.filter((s) => !referenced.has(s.name)).map((s) => s.name);
  if (unusedSvcs.length > 0) {
    findings.push({
      severity: 'info',
      category: 'Unused Service Objects',
      item: `${unusedSvcs.length} service(s)`,
      detail: `Not referenced in any policy or service group: ${unusedSvcs.slice(0, 8).join(', ')}${unusedSvcs.length > 8 ? '…' : ''}.`,
      suggestion: 'Remove unused custom service objects before importing to the target.',
    });
  }

  // 5. Overlapping NAT rules
  const natKeys = new Map();
  for (const nat of model.natRules) {
    const key = `${nat.type}|${nat.origSrc || 'any'}|${nat.origDst || 'any'}|${nat.origSvc || 'any'}`;
    if (natKeys.has(key)) {
      findings.push({
        severity: 'high',
        category: 'Overlapping NAT Rule',
        item: nat.name || `NAT #${nat.id}`,
        detail: `Overlaps with NAT rule "${natKeys.get(key)}" on (${nat.origSrc} -> ${nat.origDst} / ${nat.origSvc}).`,
        suggestion: 'Verify NAT precedence (Static vs Twice-NAT vs Auto-NAT) on the target platform.',
      });
    } else {
      natKeys.set(key, nat.name || `NAT #${nat.id}`);
    }
  }

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    high: findings.filter((f) => f.severity === 'high').length,
    medium: findings.filter((f) => f.severity === 'medium').length,
    low: findings.filter((f) => f.severity === 'low').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };

  return { findings, counts };
}
