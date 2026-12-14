// Single source of truth for migrate.techclick.in — TechClick Firewall Migration Studio

export const SITE = {
  domain: 'migrate.techclick.in',
  baseUrl: 'https://migrate.techclick.in',
  name: 'TechClick Firewall Migration Studio',
  shortName: 'Firewall Migration Studio',
  orgName: 'TechClick Infosec Private Limited',
  cin: 'U78100UP2025PTC217519',
  location: 'Lucknow, India',
  tagline: 'Convert your firewall configuration in minutes. Privately.',
  logoPath: '/img/techclick_logo.png',
  logoWebpPath: '/img/techclick_logo.webp',
  logoAlt: 'TechClick Infosec logo',
  ogImage: '/img/og-default.svg',
  year: new Date().getFullYear(),
  updatedDate: new Date().toISOString().slice(0, 10),
  draftDisclaimer:
    'Automated draft. Review and test in a lab before production. Unsupported items are listed in the report.',
  privacyBanner: 'Your configuration never leaves your device.',
  contact: {
    whatsappDisplay: '+91 92772 29456',
    whatsappNumber: '919277229456',
    email: 'support@techclick.in',
    website: 'https://techclick.in',
    servicesUrl: 'https://services.techclick.in',
  },
  nav: [
    { label: 'Home', href: '/' },
    { label: 'Converter', href: '/converter/' },
    { label: 'Cloud Converter', href: '/cloud-converter/' },
    { label: 'Guides', href: '/guides/' },
    { label: 'Academy', href: '/academy/' },
    { label: 'Security', href: '/security/' },
    { label: 'Expert Migration', href: '/expert-migration/' },
  ],
  servicesLinks: [
    { label: 'Firewall Migration Desk', href: 'https://services.techclick.in/services/firewall-migration/' },
    { label: 'Cloud & Firewall Migrations', href: 'https://services.techclick.in/cloud-migrations/' },
    { label: 'Firewall HA Upgrade & Patching', href: 'https://services.techclick.in/services/firewall-ha-upgrade-patching/' },
    { label: 'On-Prem Firewall to Cloud', href: 'https://services.techclick.in/services/firewall-onprem-to-public-cloud/' },
    { label: 'Palo Alto Setup & Handover', href: 'https://services.techclick.in/services/palo-alto-firewall-setup-handover/' },
    { label: 'FortiGate Setup & Handover', href: 'https://services.techclick.in/services/fortigate-firewall-setup-handover/' },
  ],
  sisterSites: [
    { label: 'services.techclick.in', name: 'Enterprise Security & Cloud Services', href: 'https://services.techclick.in' },
    { label: 'soc.techclick.in', name: 'SOC Alert Triage Simulator', href: 'https://soc.techclick.in' },
    { label: 'simulator.techclick.in', name: 'Network & Firewall Simulators', href: 'https://simulator.techclick.in' },
    { label: 'ai.techclick.in', name: 'Live Cybersecurity Training', href: 'https://ai.techclick.in' },
    { label: 'support.techclick.in', name: 'Student & Engineering Ticket Desk', href: 'https://support.techclick.in' },
  ],
};

export const SOURCES = [
  { id: 'cisco-asa', name: 'Cisco ASA / FTD', short: 'Cisco ASA', formats: 'CLI (.cfg, .txt)', sampleFile: '/samples/cisco-asa.cfg' },
  { id: 'checkpoint', name: 'Check Point (Gaia / R8x)', short: 'Check Point', formats: 'Gaia CLI, JSON, CSV', sampleFile: '/samples/checkpoint.json' },
  { id: 'fortigate', name: 'FortiGate (FortiOS)', short: 'FortiGate', formats: 'FortiOS CLI (.conf)', sampleFile: '/samples/fortigate.conf' },
  { id: 'palo-alto', name: 'Palo Alto PAN-OS', short: 'Palo Alto', formats: 'XML & set CLI', sampleFile: '/samples/palo-alto.xml' },
  { id: 'juniper-srx', name: 'Juniper SRX (Junos)', short: 'Juniper SRX', formats: 'set & hierarchical CLI', sampleFile: '/samples/juniper-srx.conf' },
  { id: 'sophos', name: 'Sophos XG / SFOS', short: 'Sophos XG', formats: 'XML export (.xml)', sampleFile: '/samples/sophos-xg.xml' },
  { id: 'pfsense', name: 'pfSense / OPNsense', short: 'pfSense', formats: 'config.xml', sampleFile: '/samples/pfsense-config.xml' },
  { id: 'cisco-ios', name: 'Cisco IOS / IOS-XE ACLs', short: 'Cisco IOS', formats: 'IOS CLI (.cfg)', sampleFile: '/samples/cisco-ios.cfg' },
  { id: 'iptables', name: 'iptables / nftables', short: 'iptables/nft', formats: 'iptables-save / nft ruleset', sampleFile: '/samples/iptables-save.txt' },
];

export const TARGETS = [
  { id: 'fortigate', name: 'FortiGate CLI (FortiOS 7.x)', short: 'FortiGate', ext: 'conf' },
  { id: 'palo-alto', name: 'Palo Alto PAN-OS (set + XML)', short: 'Palo Alto', ext: 'txt' },
  { id: 'cisco-asa', name: 'Cisco ASA CLI', short: 'Cisco ASA', ext: 'cfg' },
  { id: 'checkpoint', name: 'Check Point (mgmt_cli)', short: 'Check Point', ext: 'sh' },
  { id: 'juniper-srx', name: 'Juniper SRX (set commands)', short: 'Juniper SRX', ext: 'set' },
  { id: 'pfsense', name: 'pfSense / OPNsense (config.xml)', short: 'pfSense XML', ext: 'xml' },
  { id: 'sophos', name: 'Sophos XG / SFOS (CSV Import)', short: 'Sophos CSV', ext: 'csv' },
];

export function whatsappUrl(message = 'Hi TechClick Firewall Migration team, I need expert assistance with a firewall migration.') {
  return `https://wa.me/${SITE.contact.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function mailtoUrl(subject = 'Firewall Migration Enquiry — migrate.techclick.in', body = 'Hi TechClick Team,\n\nSource Firewall:\nTarget Firewall:\nApprox Rules / Objects:\nTarget Cutover Window:\n') {
  return `mailto:${SITE.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function orgJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE.baseUrl}/#organization`,
    name: SITE.orgName,
    alternateName: SITE.name,
    url: SITE.baseUrl,
    logo: `${SITE.baseUrl}${SITE.logoPath}`,
    telephone: SITE.contact.whatsappDisplay,
    email: SITE.contact.email,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Lucknow',
      addressRegion: 'Uttar Pradesh',
      addressCountry: 'IN',
    },
    sameAs: [SITE.contact.website, ...SITE.sisterSites.map((s) => s.href)],
  };
}
