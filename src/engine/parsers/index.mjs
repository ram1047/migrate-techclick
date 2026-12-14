// Unified parser dispatcher for all 9 supported source vendors
import { detectVendor } from '../model.mjs';
import { parseCiscoAsa } from './cisco-asa.mjs';
import { parseCheckPoint } from './checkpoint.mjs';
import { parseFortiGate } from './fortigate.mjs';
import { parsePaloAlto } from './palo-alto.mjs';
import { parseJuniperSrx } from './juniper-srx.mjs';
import { parseSophos } from './sophos.mjs';
import { parsePfSense } from './pfsense.mjs';
import { parseCiscoIos } from './cisco-ios.mjs';
import { parseIptables } from './iptables.mjs';
import { parseAwsSgJson, parseAzureNsgJson, parseGcpFirewallJson, parseOciSecListJson } from './cloud-rules.mjs';

const PARSERS = {
  'cisco-asa': parseCiscoAsa,
  checkpoint: parseCheckPoint,
  fortigate: parseFortiGate,
  'palo-alto': parsePaloAlto,
  'juniper-srx': parseJuniperSrx,
  sophos: parseSophos,
  pfsense: parsePfSense,
  'cisco-ios': parseCiscoIos,
  iptables: parseIptables,
  'aws-sg': parseAwsSgJson,
  'azure-nsg': parseAzureNsgJson,
  'gcp-firewall': parseGcpFirewallJson,
  'oci-seclist': parseOciSecListJson,
};

export function parseConfig(rawText, selectedVendor = 'auto') {
  const detection = detectVendor(rawText);
  const vendor = selectedVendor && selectedVendor !== 'auto' ? selectedVendor : detection.vendor;
  const parser = PARSERS[vendor];
  if (!parser) {
    throw new Error(`Unsupported or unrecognised source vendor "${vendor}". Please select the source firewall manually.`);
  }
  const model = parser(rawText);
  if (model.meta.version === 'Unknown' && detection.version !== 'Unknown') {
    model.meta.version = detection.version;
  }
  return { model, detection, resolvedVendor: vendor };
}
