/* Heard San Ramon shared data, theme and Firebase wiring (no build step). */
(() => {
  const HS = (window.HS = {});

  /* ---------- theme ---------- */
  HS.setTheme = (t) => {
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem('sr.theme', t);
    } catch (e) {}
    document
      .querySelectorAll('[data-theme-btn]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeBtn === t));
    document.dispatchEvent(new CustomEvent('hs:theme', { detail: t }));
  };
  try {
    const t = localStorage.getItem('sr.theme');
    if (t) document.documentElement.dataset.theme = t;
  } catch (e) {}
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-btn]');
    if (b) HS.setTheme(b.dataset.themeBtn);
  });
  document.addEventListener('DOMContentLoaded', () =>
    HS.setTheme(document.documentElement.dataset.theme || 'fog'),
  );

  HS.esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  HS.ago = (ms) => {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    return s < 60
      ? 'just now'
      : s < 3600
        ? Math.round(s / 60) + ' min ago'
        : s < 86400
          ? Math.round(s / 3600) + ' h ago'
          : Math.round(s / 86400) + ' d ago';
  };

  /* ---------- city constants ---------- */
  HS.DIST = { 1: 'Central Park', 2: 'Old Ranch Park', 3: 'Mosaic Park', 4: 'Red Willow Park' };
  HS.short = (d) => HS.DIST[d] || 'Citywide';
  HS.CONCERNS = [
    { k: 'housing', n: 'Housing & rent', v: '--s1' },
    { k: 'health', n: 'Healthcare costs', v: '--s2' },
    { k: 'jobs', n: 'Jobs & skills', v: '--s3' },
    { k: 'cost', n: 'Cost of living', v: '--s4' },
    { k: 'safety', n: 'Safety', v: '--s5' },
    { k: 'streets', n: 'Streets & cleanliness', v: '--s6' },
    { k: 'transit', n: 'Transit', v: '--s7' },
    { k: 'mental', n: 'Mental health & addiction', v: '--s8' },
  ];
  HS.GROUPS = [
    { k: 'seniors', n: 'Seniors', a: 'SE' },
    { k: 'renters', n: 'Renters', a: 'RE' },
    { k: 'families', n: 'Families with kids', a: 'FA' },
    { k: 'immig', n: 'Immigrants & English learners', a: 'IM' },
    { k: 'workers', n: 'Service & gig workers', a: 'WO' },
    { k: 'smallbiz', n: 'Small business owners', a: 'SB' },
    { k: 'youth', n: 'Youth, 16–24', a: 'YO' },
    { k: 'unhoused', n: 'Unhoused neighbors', a: 'UN' },
  ];
  HS.concern = (k) => HS.CONCERNS.find((c) => c.k === k) || HS.CONCERNS[0];
  HS.group = (k) => HS.GROUPS.find((g) => g.k === k) || HS.GROUPS[1];

  /* ---------- sample baseline (clearly labeled in the UI) ---------- */
  const GW = {
    seniors: {
      health: 1,
      transit: 0.7,
      cost: 0.7,
      safety: 0.6,
      housing: 0.5,
      streets: 0.4,
      mental: 0.3,
      jobs: 0.1,
    },
    renters: {
      housing: 1,
      cost: 0.8,
      safety: 0.4,
      transit: 0.5,
      streets: 0.4,
      health: 0.4,
      jobs: 0.4,
      mental: 0.3,
    },
    families: {
      cost: 1,
      housing: 0.8,
      safety: 0.7,
      health: 0.6,
      transit: 0.4,
      streets: 0.5,
      jobs: 0.4,
      mental: 0.3,
    },
    immig: {
      jobs: 0.9,
      cost: 0.9,
      housing: 0.8,
      health: 0.8,
      safety: 0.5,
      transit: 0.4,
      streets: 0.3,
      mental: 0.3,
    },
    workers: {
      jobs: 1,
      cost: 0.9,
      housing: 0.8,
      transit: 0.7,
      health: 0.6,
      safety: 0.4,
      streets: 0.3,
      mental: 0.4,
    },
    smallbiz: {
      safety: 1,
      streets: 0.9,
      cost: 0.7,
      jobs: 0.5,
      housing: 0.3,
      transit: 0.4,
      health: 0.4,
      mental: 0.5,
    },
    youth: {
      jobs: 0.9,
      housing: 0.7,
      transit: 0.7,
      mental: 0.7,
      cost: 0.6,
      safety: 0.5,
      streets: 0.3,
      health: 0.3,
    },
    unhoused: {
      housing: 1,
      mental: 1,
      health: 0.8,
      safety: 0.7,
      streets: 0.5,
      jobs: 0.4,
      cost: 0.4,
      transit: 0.2,
    },
  };
  function rnd(a, b, c) {
    let h = 2166136261;
    for (const ch of a + '|' + b + '|' + c) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 1000) / 1000;
  }
  HS.sampleCount = (g, d, c) => Math.round((3 + 25 * rnd(g, d, c)) * GW[g][c] * [0, 1.1, 0.78, 1.35, 0.62][d]);
  HS.examples = [
    [
      'renters',
      1,
      'housing',
      'I work near Bishop Ranch, but another rent increase would put my apartment out of reach.',
    ],
    ['families', 3, 'safety', 'Could we add a crossing guard near the school at afternoon pickup?'],
    ['seniors', 2, 'transit', 'I need a weekend bus to reach the pharmacy without asking my family for a ride.'],
    ['workers', 4, 'transit', 'My shift ends after the last bus. Could we try evening vanpools?'],
    [
      'immig',
      2,
      'cost',
      'I would like information about recreation fee assistance in Spanish.',
      'Me gustaría recibir información en español sobre la ayuda para pagar actividades recreativas.',
    ],
    ['youth', 3, 'jobs', 'Could the library host a summer job fair for students?'],
    [
      'smallbiz',
      1,
      'streets',
      'Better lighting along the sidewalk would help customers reach our shops after dark.',
    ],
    ['unhoused', 4, 'housing', 'I need a place to stay near the bus route to my job.'],
  ].map(([group, district, concern, quote, original]) => ({
    group,
    district,
    concern,
    quote,
    original,
    sample: true,
  }));
  HS.localKey = 'heard.sr.preview';
  HS.localReports = () => {
    try {
      return JSON.parse(localStorage.getItem(HS.localKey) || '[]');
    } catch {
      return [];
    }
  };
  HS.db = null;
  HS.hosted = /\.(web\.app|firebaseapp\.com)$/.test(location.hostname) || window.SR_FIREBASE === true;
  function script(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-' + src + '-compat.js';
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.append(tag);
    });
  }
  HS.ready = (async () => {
    if (!HS.hosted) return false;
    try {
      const res = await fetch('/__/firebase/init.json', { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw Error('Missing Firebase configuration');
      const config = await res.json();
      await script('app');
      await script('firestore');
      firebase.initializeApp(config);
      HS.db = firebase.firestore();
      return true;
    } catch {
      return false;
    }
  })();
})();
HS.ready.then((ok) => {
  document.getElementById('clock').textContent = ok ? 'Connected' : HS.hosted ? 'Offline' : 'Local preview';
});
