(() => {
  const $ = (id) => document.getElementById(id),
    { esc, GROUPS, CONCERNS, DIST } = HS;
  const districts = Object.keys(DIST).map(Number);
  let reports = [],
    agents = {},
    matrix = { cells: {}, total: 0 },
    topic = 'housing',
    active = 0;
  const requested = new URLSearchParams(location.search).get('topic');
  if (CONCERNS.some((c) => c.k === requested)) topic = requested;
  const source = new URLSearchParams(location.search).get('source');
  let sample = source ? source !== 'reports' : !HS.hosted;
  function local() {
    reports = HS.localReports();
    matrix = { cells: {}, total: reports.length };
    for (const r of reports) {
      const key = [r.group, r.district, r.concern].join('|');
      matrix.cells[key] = (matrix.cells[key] || 0) + 1;
    }
  }
  $('clear').onclick = () => {
    if (!HS.hosted && confirm('Remove all preview reports saved in this browser?')) {
      localStorage.removeItem(HS.localKey);
      local();
      render();
    }
  };
  function count(g, d, c) {
    return sample ? (d ? HS.sampleCount(g, d, c) : 0) : matrix.cells[[g, d, c].join('|')] || 0;
  }
  const sum = (list, fn) => list.reduce((n, x) => n + fn(x), 0);
  const total = (d, c) => sum(GROUPS, (g) => count(g.k, d, c));
  const all = [0, ...districts];
  const format = (n) => n.toLocaleString('en-US');
  const badge = () => (sample ? 'Sample' : HS.hosted ? 'Submitted' : 'Local');
  function city({ agenda }) {
    const date = new Date(agenda.date + 'T12:00:00').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    $('agCount').textContent = agenda.items.length;
    $('agLink').href = agenda.url;
    $('agLink').textContent = date + ' · Agenda ↗';
    $('agSub').textContent = 'Selected proposals from 2026';
    $('agenda').innerHTML =
      `<details><summary>Meeting items · ${date}</summary><ol>${agenda.items.map((i) => `<li>${esc(i.title)}</li>`).join('')}</ol></details>` +
      PROPOSALS.map(
        (p) =>
          `<div class="item"><b>${esc(p.t)}</b><p>${esc(p.summary)}</p><div class="row"><a href="https://sanramonca.portal.civicclerk.com/event/${p.event}" target="_blank" rel="noopener">${p.date} · ${p.ref} ↗</a><a class="sim" href="simulator.html?file=${p.file}">Simulate ▶</a></div></div>`,
      ).join('');
  }
  $('chips').innerHTML = CONCERNS.map(
    (c) => `<button class="chip" style="--c:var(${c.v})" data-k="${c.k}"><i></i>${esc(c.n)}</button>`,
  ).join('');
  $('chips').onclick = (e) => {
    const b = e.target.closest('.chip');
    if (b) {
      topic = b.dataset.k;
      render();
    }
  };
  $('data').onclick = (e) => {
    if (!e.target.dataset.source) return;
    sample = e.target.dataset.source === 'sample';
    const url = new URL(location.href);
    url.searchParams.set('source', e.target.dataset.source);
    if (location.protocol !== 'file:') history.replaceState(null, '', url);
    render();
  };
  $('map').innerHTML =
    SR_GEO.districts
      .map((d) => `<path role="button" tabindex="0" class="dist" data-d="${d.id}" d="${d.d}"/>`)
      .join('') +
    SR_GEO.districts
      .map((d) => `<text class="dlab" x="${d.cx}" y="${d.cy}" text-anchor="middle">D${d.id}</text>`)
      .join('');
  function selectDistrict(d) {
    active = d === active ? 0 : d;
    highlight();
  }
  function highlight() {
    document.querySelectorAll('[data-d]').forEach((el) => {
      const selected = active === +el.dataset.d;
      el.classList.toggle('active', selected);
      if (el.matches('button,path')) el.setAttribute('aria-pressed', selected);
    });
    const n = active ? total(active, topic) : sum(districts, (d) => total(d, topic));
    $('mapSub').textContent =
      HS.concern(topic).n +
      ' · ' +
      format(n) +
      (n === 1 ? ' report' : ' reports') +
      (active ? ' in District ' + active : ' with a district');
  }
  function render() {
    $('clear').hidden = sample || HS.hosted || !reports.length;
    $('real').textContent = HS.hosted ? 'Resident data' : 'My reports';
    $('mode').textContent = sample
      ? 'Explore sample reports from San Ramon’s four council districts.'
      : HS.hosted
        ? 'Reports submitted to Heard San Ramon.'
        : 'Reports saved in this browser only.';
    document
      .querySelectorAll('[data-source]')
      .forEach((el) => el.setAttribute('aria-pressed', (el.dataset.source === 'sample') === sample));
    const ranking = CONCERNS.map((c) => ({ ...c, nr: sum(all, (d) => total(d, c.k)) })).sort(
      (a, b) => b.nr - a.nr,
    );
    const head = ranking[0];
    const n = sample ? sum(ranking, (r) => r.nr) : matrix.total;
    $('count').textContent = format(n);
    $('countSource').textContent = badge() + ' · All topics';
    $('top').textContent = n ? head.n : '—';
    $('topSub').textContent = n
      ? format(head.nr) + ' reports · ' + Math.round((head.nr / n) * 100) + '% of total'
      : 'No reports yet';
    $('coverage').textContent = districts.filter((d) => CONCERNS.some((c) => total(d, c.k))).length + ' / 4';
    document.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === topic));
    const { v, n: name } = HS.concern(topic);
    const color = (t) => `color-mix(in oklab,var(${v}) ${Math.round(9 + 85 * t)}%,var(--surface))`;
    $('rampSw').style.background = $('rampSw2').style.background =
      `linear-gradient(90deg,${color(0)},${color(1)})`;
    $('mapBadge').textContent = $('mxBadge').textContent = $('agentsBadge').textContent = badge();
    const values = districts.map((d) => total(d, topic)),
      high = Math.max(1, ...values),
      low = Math.min(...values);
    $('map')
      .querySelectorAll('path')
      .forEach((p) => {
        const d = +p.dataset.d,
          r = total(d, topic);
        p.style.fill = color(r / high);
        p.dataset.tip = `District ${d} · ${DIST[d]} · ${r} reports`;
        p.setAttribute('aria-label', p.dataset.tip);
      });
    $('totals').innerHTML = districts
      .map(
        (d) =>
          `<button data-d="${d}"><span>D${d}</span><strong>${total(d, topic)}</strong><small>${DIST[d]}</small></button>`,
      )
      .join('');
    $('mxSub').textContent = name + ' reports by community';
    const peak = Math.max(1, ...GROUPS.flatMap((g) => districts.map((d) => count(g.k, d, topic))));
    $('mx').innerHTML =
      '<div></div>' +
      districts.map((d) => `<div class="ch">D${d}</div>`).join('') +
      GROUPS.map(
        (g) =>
          `<div class="rh">${esc(g.n)}</div>` +
          districts
            .map((d) => {
              const r = count(g.k, d, topic),
                t = r / peak;
              return `<div class="cell${r < 4 ? ' thin' : ''}" data-tip="${esc(g.n)} · D${d} · ${r} ${esc(name)} reports" data-d="${d}" style="background:${color(t)};color:${t > 0.66 && !['housing', 'mental', 'safety'].includes(topic) ? '#061322' : 'var(--ink)'}">${r}</div>`;
            })
            .join(''),
      ).join('');
    const quiet = districts
      .filter((d) => total(d, topic) === low)
      .map((d) => 'D' + d)
      .join(', ');
    $('gap').textContent = values.every((r) => r === low)
      ? 'All four districts have the same number of reports for this topic.'
      : `Listening gap · ${quiet} ${quiet.includes(',') ? 'have' : 'has'} the fewest reports on this topic. Low participation can hide unmet needs.`;
    highlight();
    groups();
    voices();
  }
  function groups() {
    const open = new Set([...document.querySelectorAll('.agent[open]')].map((el) => el.dataset.g));
    $('agents').innerHTML = GROUPS.map((g) => {
      const a = sample ? {} : agents[g.k] || {};
      const top = CONCERNS.map((c) => ({ ...c, num: sum(all, (d) => count(g.k, d, c.k)) })).sort(
        (a, b) => b.num - a.num,
      );
      const n = sum(top, (c) => c.num);
      const ex = HS.examples.find((r) => r.group === g.k);
      const links = (a.web || [])
        .filter((w) => /^https:\/\//.test(w.url))
        .map((w) => `<li><a href="${esc(w.url)}" rel="noopener" target="_blank">${esc(w.title)}</a></li>`)
        .join('');
      const summary =
        a.summary ||
        (sample
          ? ex.quote
          : n
            ? HS.hosted
              ? 'Reports by topic.'
              : 'Reports by topic in this browser.'
            : 'No reports for this group yet.');
      const brief = a.topConcerns?.length
        ? a.topConcerns.map((t) => esc(HS.concern(t.concern).n) + ' · ' + esc(t.note))
        : top
            .filter((c) => c.num)
            .slice(0, 3)
            .map((c) => esc(c.n) + ' · ' + c.num);
      return `<details class="agent" data-g="${g.k}" ${open.has(g.k) ? 'open' : ''}><summary><span class="av" style="--c:var(${top[0].v})">${g.a}</span><div><b>${esc(g.n)}</b><small>${esc(a.busy ? a.status : a.headline || (n ? top[0].n : 'Awaiting reports'))}</small></div><div class="n"><strong>${n}</strong>reports</div></summary><div class="body"><p>${esc(summary)}</p><ul>${brief.map((t) => '<li>' + t + '</li>').join('')}</ul>${a.outreach ? '<p>' + esc(a.outreach) + '</p>' : ''}${links ? '<ul>' + links + '</ul>' : ''}</div></details>`;
    }).join('');
  }
  function voices() {
    $('voicesSub').textContent = sample
      ? 'Illustrative examples across topics.'
      : 'Recent reports with permission to quote.';
    $('voices').innerHTML =
      (sample ? HS.examples : reports)
        .filter((r) => r.quote)
        .slice(0, 6)
        .map((r) => {
          const c = HS.concern(r.concern);
          return `<div class="voice"><q dir="auto">${esc(r.quote)}</q>${r.original ? '<span class="orig">' + esc(r.original) + '</span>' : ''}<div class="meta"><span class="tag" style="--c:var(${c.v})"><i></i>${esc(c.n)}</span>${esc(HS.group(r.group).n)} · ${r.district ? 'D' + r.district : 'Citywide'} · ${sample ? 'Sample' : HS.ago(r.ts)}${r.lang && !/^english$/i.test(r.lang) ? ' · translated from ' + esc(r.lang) : ''}</div></div>`;
        })
        .join('') || '<p class="empty">No public quotes yet.</p>';
  }
  const tip = $('tip');
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest('[data-tip]');
    tip.style.opacity = el ? 1 : 0;
    if (!el) return;
    tip.textContent = el.dataset.tip;
    tip.style.left = Math.max(0, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + 'px';
    tip.style.top = Math.min(innerHeight - tip.offsetHeight - 8, e.clientY + 14) + 'px';
  });
  document.addEventListener('click', (e) => {
    tip.style.opacity = 0;
    const d = e.target.closest('[data-d]');
    if (d) selectDistrict(+d.dataset.d);
  });
  $('map').onkeydown = (e) => {
    if (['Enter', ' '].includes(e.key) && e.target.dataset.d) {
      e.preventDefault();
      selectDistrict(+e.target.dataset.d);
    }
  };
  city(SR_CITY);
  if (!HS.hosted) {
    local();
    if (['127.0.0.1', 'localhost'].includes(location.hostname)) {
      const refresh = async () => {
        try {
          const res = await fetch('/api/city');
          const data = res.ok && await res.json();
          if (data?.agenda && Date.parse(data.updated) > Date.parse(SR_CITY.updated)) city(data);
        } catch { /* The bundled meeting remains available offline. */ }
      };
      refresh();
      setInterval(refresh, 30 * 60 * 1000);
    }
  }
  render();
  window.addEventListener('storage', (e) => {
    if (!HS.hosted && e.key === HS.localKey) {
      local();
      render();
    }
  });
  window.addEventListener('pageshow', () => {
    if (!HS.hosted) {
      local();
      render();
    }
  });
  HS.ready.then((ok) => {
    if (!ok) {
      if (HS.hosted) {
        sample = true;
        render();
      }
      return;
    }
    const fail = () => ($('clock').textContent = 'Connection unavailable');
    HS.db.doc('city/summary').onSnapshot((s) => {
      if (s.exists) city(s.data());
    }, fail);
    HS.db.doc('stats/matrix').onSnapshot((s) => {
      if (s.exists) {
        matrix = { cells: {}, ...s.data() };
        if (!sample) render();
      }
    }, fail);
    HS.db.collection('agents').onSnapshot((q) => {
      agents = Object.fromEntries(q.docs.map((d) => [d.id, d.data()]));
      if (!sample) groups();
    }, fail);
    HS.db
      .collection('voices')
      .orderBy('ts', 'desc')
      .limit(30)
      .onSnapshot((q) => {
        reports = q.docs.map((d) => d.data()).filter((r) => r.public);
        if (!sample) voices();
      }, fail);
  });
})();
