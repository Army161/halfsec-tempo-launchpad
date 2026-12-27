// Sample listings, shown read-only on a network where the HALFSEC contracts are not deployed yet.
// Every one is marked as a sample in the interface. On a deployed network the board reads the chain instead.
const day = 86_400;
const now = Math.floor(Date.now() / 1000);
const o = (x) => ({
  kind: 'offering', key: `s${x.id}`, href: `#/asset/${x.id}`, sample: true, tier: 1, state: 'open', isOpen: true,
  opensAt: now - 10 * day, closesAt: now + x.closesIn * day, softCap: x.cap * 0.2, investors: x.investors, docsURI: '', docsHash: null, launchLoan: null,
  ...x,
});
const p = (x) => ({ kind: 'pool', key: `s${x.id}`, href: `#/pool/${x.id}`, sample: true, loans: [], minScore: 0, tier: 1, ...x });

export const SAMPLE_OFFERINGS = [
  o({ id: 'kfr', name: 'Kingfisher Receivables', symbol: 'KFR', cls: 'invoice', classLabel: 'Invoices', issuerName: 'Kingfisher Supply Co. (sample)', price: 1, yieldPct: 9.8, maturity: now + 70 * day, raised: 412_000, cap: 500_000, minTicket: 100, investors: 184, closesIn: 9 }),
  o({ id: 'hcn', name: 'Harbor Credit Note 12M', symbol: 'HCN', cls: 'note', classLabel: 'Private credit', issuerName: 'Harbor Lending Partners (sample)', price: 1.02, yieldPct: 11.2, maturity: now + 386 * day, raised: 642_000, cap: 1_000_000, minTicket: 250, investors: 237, closesIn: 21 }),
  o({ id: 'od3', name: 'Ohio Duplex No. 3', symbol: 'OD3', cls: 'estate', classLabel: 'Real estate', issuerName: 'Sullivant Homes LLC (sample)', price: 24.1, yieldPct: 7.4, maturity: 0, raised: 188_400, cap: 241_000, minTicket: 24.1, investors: 212, closesIn: 30 }),
  o({ id: 'hwy', name: 'Hwy 29 South Royalties', symbol: 'H29', cls: 'royalty', classLabel: 'Revenue share', issuerName: 'Independent artist catalog (sample)', price: 5, yieldPct: 8.1, maturity: now + 3650 * day, raised: 41_000, cap: 120_000, minTicket: 50, investors: 96, closesIn: 14 }),
  o({ id: 'glf', name: 'Great Lakes Freight Invoices', symbol: 'GLF', cls: 'invoice', classLabel: 'Invoices', issuerName: 'Great Lakes Haulage (sample)', price: 1, yieldPct: 10.4, maturity: now + 63 * day, raised: 96_000, cap: 300_000, minTicket: 100, investors: 61, closesIn: 18 }),
];

export const SAMPLE_POOLS = [
  p({ id: 'smb', name: 'Main Street Working Capital', kindLabel: 'Small-business lending', managerName: 'Harbor Lending Partners (sample)', aprPct: 12.4, netYieldPct: 9.1, utilization: 0.82, funded: 742_000, lent: 608_000, idle: 134_000, cap: 1_000_000,
    schedule: ['paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'due', 'due', 'due'] }),
  p({ id: 'rwa', name: 'Borrow Against Real Assets', kindLabel: 'Borrow against real assets', managerName: 'HALFSEC Credit (sample)', aprPct: 7.2, netYieldPct: 4.9, utilization: 0.71, funded: 318_000, lent: 226_000, idle: 92_000, cap: 600_000,
    schedule: ['paid', 'paid', 'paid', 'paid', 'due', 'due'] }),
  p({ id: 'lnpl', name: 'Launch Now, Pay Later', kindLabel: 'Launch now, pay later', managerName: 'HALFSEC Credit (sample)', aprPct: 14.5, netYieldPct: 8.8, utilization: 0.76, funded: 58_000, lent: 44_000, idle: 14_000, cap: 150_000,
    schedule: ['paid', 'missed', 'paid'] }),
];
