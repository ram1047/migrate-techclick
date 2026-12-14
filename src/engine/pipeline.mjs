// Unified conversion pipeline: sanitize -> parse -> analyze -> generate -> re-mask -> migration guide
import { parseConfig } from './parsers/index.mjs';
import { generateTargetConfig } from './generators/index.mjs';
import { generateCloudTarget } from './generators/cloud-targets.mjs';
import { maskSecrets } from './sanitizer.mjs';
import { analyzeSecurity } from './analyzer.mjs';
import { buildMigrationGuide } from './migration-guide.mjs';

export function runCloudConversion(rawText, sourceVendor = 'auto', cloudTarget = 'aws-sg-nacl', maskOptions = {}) {
  const parsed = parseOnly(rawText, sourceVendor, maskOptions);
  const cloud = generateCloudTarget(parsed.model, cloudTarget);
  const finalMasked = maskSecrets(cloud.output, maskOptions);
  return {
    meta: {
      sourceVendor: parsed.resolvedVendor,
      cloudTarget,
      version: parsed.model.meta.version,
      hostname: parsed.model.meta.hostname,
    },
    output: finalMasked.text,
    mapped1to1: cloud.mapped1to1,
    redesignItems: cloud.redesignItems,
    limitWarnings: cloud.limitWarnings,
    landingZoneAdvice: cloud.landingZoneAdvice,
    renameLog: cloud.renameLog,
    stats: cloud.stats,
    security: parsed.security,
    maskSummary: {
      totalMasked: parsed.maskSummary.totalMasked + finalMasked.summary.totalMasked,
      publicIpsMasked: parsed.maskSummary.publicIpsMasked,
      hostnamesMasked: parsed.maskSummary.hostnamesMasked,
    },
    disclaimer: 'Automated draft. Review and test in a lab before production. Unsupported items are listed in the report.',
  };
}

export function parseOnly(rawText, sourceVendor = 'auto', maskOptions = {}) {
  // Mask secrets BEFORE anything leaves the parser
  const maskedInput = maskSecrets(rawText, maskOptions);
  const { model, detection, resolvedVendor } = parseConfig(maskedInput.text, sourceVendor);
  const security = analyzeSecurity(model);
  return {
    model,
    detection,
    resolvedVendor,
    security,
    maskSummary: maskedInput.summary,
  };
}

export function runConversion(rawText, sourceVendor = 'auto', targetVendor = 'fortigate', ifaceMap = {}, maskOptions = {}) {
  const parsed = parseOnly(rawText, sourceVendor, maskOptions);
  const gen = generateTargetConfig(parsed.model, targetVendor, ifaceMap);

  // Final defense-in-depth secret masking pass on generated output
  const finalMasked = maskSecrets(gen.output, maskOptions);

  const totalSourceItems =
    parsed.model.addressObjects.length +
    parsed.model.fqdnObjects.length +
    parsed.model.addressGroups.length +
    parsed.model.serviceObjects.length +
    parsed.model.serviceGroups.length +
    parsed.model.policies.length +
    parsed.model.natRules.length +
    parsed.model.staticRoutes.length +
    parsed.model.vpn.siteToSite.length;

  const totalConverted =
    gen.stats.objects + gen.stats.rules + gen.stats.nat + gen.stats.routes + gen.stats.vpn;

  const manualCount = gen.manualItems.length;
  const coveragePct =
    totalSourceItems + manualCount === 0
      ? 100
      : Math.min(100, Math.round((totalConverted / Math.max(1, totalSourceItems + manualCount)) * 100));

  const guide = buildMigrationGuide(parsed.model, targetVendor, ifaceMap, gen.manualItems);

  return {
    meta: {
      sourceVendor: parsed.resolvedVendor,
      targetVendor,
      version: parsed.model.meta.version,
      hostname: parsed.model.meta.hostname,
      detectedFormat: parsed.model.meta.detectedFormat,
      detection: parsed.detection,
    },
    model: parsed.model,
    output: finalMasked.text,
    stats: {
      ...gen.stats,
      sourceObjects: parsed.model.addressObjects.length + parsed.model.fqdnObjects.length + parsed.model.addressGroups.length + parsed.model.serviceObjects.length + parsed.model.serviceGroups.length,
      sourceRules: parsed.model.policies.length,
      sourceNat: parsed.model.natRules.length,
      sourceRoutes: parsed.model.staticRoutes.length,
      sourceVpn: parsed.model.vpn.siteToSite.length,
      manualCount,
      coveragePct,
    },
    renameLog: gen.renameLog,
    manualItems: gen.manualItems,
    diffs: gen.diffs,
    security: parsed.security,
    maskSummary: {
      totalMasked: parsed.maskSummary.totalMasked + finalMasked.summary.totalMasked,
      publicIpsMasked: parsed.maskSummary.publicIpsMasked,
      hostnamesMasked: parsed.maskSummary.hostnamesMasked,
      byType: parsed.maskSummary.byType,
    },
    guide,
    disclaimer: 'Automated draft. Review and test in a lab before production. Unsupported items are listed in the report.',
  };
}
