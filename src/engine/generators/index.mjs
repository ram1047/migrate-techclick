// Target generator dispatcher for all 7 target vendors
import { generateFortiGate } from './fortigate.mjs';
import { generatePaloAlto } from './palo-alto.mjs';
import { generateCiscoAsa } from './cisco-asa.mjs';
import { generateCheckPoint } from './checkpoint.mjs';
import { generateJuniperSrx } from './juniper-srx.mjs';
import { generatePfSense } from './pfsense.mjs';
import { generateSophos } from './sophos.mjs';

const GENERATORS = {
  fortigate: generateFortiGate,
  'palo-alto': generatePaloAlto,
  'cisco-asa': generateCiscoAsa,
  checkpoint: generateCheckPoint,
  'juniper-srx': generateJuniperSrx,
  pfsense: generatePfSense,
  sophos: generateSophos,
};

export function generateTargetConfig(model, targetVendor, ifaceMap = {}) {
  const gen = GENERATORS[targetVendor];
  if (!gen) throw new Error(`Unsupported target vendor "${targetVendor}".`);
  return gen(model, ifaceMap);
}
