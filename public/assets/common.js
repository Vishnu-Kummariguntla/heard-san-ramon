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
