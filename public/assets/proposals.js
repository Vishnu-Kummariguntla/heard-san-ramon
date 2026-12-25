// Item IDs link the two pages to the same San Ramon CivicClerk records.
// All effects below are scenario assumptions, independent of the agenda text.
window.PROPOSALS = [
  {
    file: '8247',
    event: 1201,
    date: 'Dec 8',
    ref: '2026-137',
    t: 'Residences at Marketplace',
    summary: 'Approve the final subdivision map for the Marketplace housing development.',
    fx: { supply: { after: 8, rent: 0.002 }, jobs: { workers: 0.003, smallbiz: 0.002 } },
    as: [
      'Assume homes become available after two years. Quarterly growth in rent burden then slows from 0.5% to 0.2%.',
      'Work and business opportunities add 0.3 points per quarter for service workers and 0.2 for small businesses.',
    ],
  },
  {
    file: '9252',
    event: 1201,
    date: 'Dec 8',
    ref: '2026-140',
    t: 'Impaired driving prevention',
    summary: 'Accept a $51,840 grant for impaired driving enforcement and roadway safety.',
    fx: { health: { groups: { youth: 0.007, workers: 0.006, families: 0.004, seniors: 0.003 } } },
    as: [
      'Assume safer roads improve the health score each quarter by 0.7 points for youth, 0.6 for workers, 0.4 for families and 0.3 for seniors.',
    ],
  },
  {
    file: '7220',
    event: 1201,
    date: 'Dec 8',
    ref: '2026-135',
    t: 'Building plan review staffing',
    summary: 'Contract for plan review and staffing through 2029, capped at $800,000.',
    fx: { supply: { after: 4, rent: 0.0035 }, jobs: { smallbiz: 0.006, workers: 0.003 }, until: 12 },
    as: [
      'For three years, faster reviews add 0.6 job security points per quarter for small business owners and 0.3 for workers.',
      'From quarter 5 through 12, quarterly rent burden growth falls to 0.35%.',
    ],
  },
  {
    file: '7168',
    event: 1197,
    date: 'Nov 24',
    ref: '2026-133',
    t: 'Intelligent transportation plan',
    summary: 'Adopt the updated master plan for San Ramon’s traffic management systems.',
    fx: { jobs: { workers: 0.008, smallbiz: 0.005, families: 0.004 }, start: 5 },
    as: [
      'Assume implementation begins in year two. More predictable trips add 0.8 job security points per quarter for workers, 0.5 for business owners and 0.4 for families.',
    ],
  },
  {
    file: '7112',
    event: 17,
    date: 'Nov 10',
    ref: '2026-126',
    t: 'TRAFFIX school buses',
    summary: 'Use regional clean air funds to support the school bus program.',
    fx: { jobs: { families: 0.012, workers: 0.003 }, health: { groups: { youth: 0.005 } } },
    as: [
      'School bus access adds 1.2 points per quarter to job security for parents and 0.3 for workers.',
      'Youth health scores rise 0.5 points per quarter through safer commutes.',
    ],
  },
  {
    file: '7113',
    event: 17,
    date: 'Nov 10',
    ref: '2026-127',
    t: 'Regional vanpool program',
    summary: 'Use regional clean air funds for shared rides to work.',
    fx: { jobs: { workers: 0.012, immig: 0.006, renters: 0.004, smallbiz: 0.003 } },
    as: [
      'Lower commuting costs add 1.2 job security points per quarter for workers, 0.6 for immigrants, 0.4 for renters and 0.3 for small business owners.',
    ],
  },
];
