// iptables (iptables-save) & nftables (nft list ruleset) Parser
import { createEmptyModel } from '../model.mjs';

export function parseIptables(rawText) {
  const model = createEmptyModel('iptables');
  const text = String(rawText || '').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const isNft = /table\s+(inet|ip|ip6)\s+\S+\s*\{/i.test(text);

  let rid = 1;
  let nid = 1;
  const seenIfaces = new Set();
  const trackIface = (name) => {
    if (!name || name === 'any' || seenIfaces.has(name)) return;
    seenIfaces.add(name);
    model.interfaces.push({ name, zone: name, ip: '', mask: '', cidr: '', vlan: '', description: 'Detected from ruleset', enabled: true });
    model.zones.push({ name, interfaces: [name], description: '' });
  };

  if (isNft) {
    model.meta.version = 'nftables ruleset';
    model.meta.detectedFormat = 'nft';
    let curTable = '';
    let curChain = '';
    for (const raw of lines) {
      const t = raw.trim();
      if (!t || t.startsWith('#')) continue;
      let m;
      if ((m = t.match(/^table\s+\S+\s+(\S+)\s*\{/i))) { curTable = m[1]; continue; }
      if ((m = t.match(/^chain\s+(\S+)\s*\{/i))) { curChain = m[1]; continue; }
      if (t === '}' || t.startsWith('type ')) continue;

      const iif = (t.match(/iifname\s+"([^"]+)"/) || [])[1] || 'any';
      const oif = (t.match(/oifname\s+"([^"]+)"/) || [])[1] || 'any';
      trackIface(iif);
      trackIface(oif);
      const src = (t.match(/ip\s+saddr\s+(\S+)/) || [])[1] || 'any';
      const dst = (t.match(/ip\s+daddr\s+(\S+)/) || [])[1] || 'any';
      const protoPort = t.match(/(tcp|udp)\s+dport\s+(\S+)/);
      const svc = protoPort ? `${protoPort[1]}/${protoPort[2].replace(/[{}]/g, '')}` : 'any';

      if (/\b(masquerade|snat|dnat)\b/i.test(t)) {
        const isDnat = /\bdnat\b/i.test(t);
        const toM = t.match(/\bto\s+(\S+)/);
        model.natRules.push({
          id: nid++, name: `nft_${curChain}_${nid - 1}`,
          type: isDnat ? 'destination' : /\bmasquerade\b/i.test(t) ? 'pat' : 'source',
          srcZone: iif, dstZone: oif, origSrc: src, origDst: dst, origSvc: svc,
          transSrc: isDnat ? '' : (toM ? toM[1] : 'interface'),
          transDst: isDnat && toM ? toM[1] : '', transSvc: '', enabled: true, comment: `${curTable}/${curChain}`, raw: t,
        });
      } else if (/\b(accept|drop|reject)\b/i.test(t)) {
        const action = /\baccept\b/i.test(t) ? 'allow' : 'deny';
        model.policies.push({
          id: rid++, name: `nft_${curChain}_${rid - 1}`, srcZone: iif, dstZone: oif,
          srcAddr: [src], dstAddr: [dst], service: [svc], app: [],
          action, enabled: true, log: /\blog\b/i.test(t), schedule: '', comment: `${curTable}/${curChain}`, raw: t,
        });
      }
    }
    return model;
  }

  // iptables-save format
  model.meta.version = 'iptables-save';
  model.meta.detectedFormat = 'iptables-save';
  let table = 'filter';

  for (const raw of lines) {
    const t = raw.trim();
    if (!t || t.startsWith('#') || t === 'COMMIT') continue;
    if (t.startsWith('*')) { table = t.slice(1).trim(); continue; }
    if (!t.startsWith('-A ')) continue;

    const getFlag = (flag) => {
      const re = new RegExp(`(?:^|\\s)${flag}\\s+(?:"([^"]+)"|(\\S+))`);
      const mm = t.match(re);
      return mm ? (mm[1] || mm[2]) : '';
    };

    const chain = getFlag('-A');
    const iif = getFlag('-i') || 'any';
    const oif = getFlag('-o') || 'any';
    trackIface(iif);
    trackIface(oif);
    const src = getFlag('-s') || 'any';
    const dst = getFlag('-d') || 'any';
    const proto = getFlag('-p') || 'any';
    const dport = getFlag('--dport') || getFlag('--dports');
    const target = getFlag('-j');
    const comment = getFlag('--comment');
    const svc = dport ? `${proto === 'any' ? 'tcp' : proto}/${dport}` : proto;

    if (table === 'nat' || ['SNAT', 'DNAT', 'MASQUERADE'].includes(target)) {
      const isDnat = target === 'DNAT';
      model.natRules.push({
        id: nid++, name: comment || `ipt_${chain}_${nid - 1}`,
        type: isDnat ? 'destination' : target === 'MASQUERADE' ? 'pat' : 'source',
        srcZone: iif, dstZone: oif, origSrc: src, origDst: dst, origSvc: svc,
        transSrc: target === 'MASQUERADE' ? 'interface' : getFlag('--to-source'),
        transDst: getFlag('--to-destination'), transSvc: '', enabled: true, comment, raw: t,
      });
    } else if (['ACCEPT', 'DROP', 'REJECT'].includes(target)) {
      model.policies.push({
        id: rid++, name: comment || `ipt_${chain}_${rid - 1}`,
        srcZone: iif !== 'any' ? iif : chain, dstZone: oif,
        srcAddr: [src], dstAddr: [dst], service: [svc], app: [],
        action: target === 'ACCEPT' ? 'allow' : 'deny',
        enabled: true, log: false, schedule: '', comment, raw: t,
      });
    }
  }
  return model;
}
