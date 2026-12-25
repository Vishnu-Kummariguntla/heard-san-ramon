(() => {
  const $ = (id) => document.getElementById(id),
    { esc, GROUPS, CONCERNS, DIST } = HS;
  const districts = Object.keys(DIST).map(Number);
  let reports = [],
    agents = {},
    matrix = { cells: {}, total: 0 },
    topic = 'housing',
    selected = '',
    active = 0;
  const params = new URLSearchParams(location.search);
  const requested = params.get('topic');
  if (CONCERNS.some((c) => c.k === requested)) topic = requested;
  const source = params.get('source');
  if (districts.includes(+params.get('district')) && GROUPS.some((g) => g.k === params.get('group'))) {
    selected = params.get('group');
    active = +params.get('district');
  }
  let sample = source ? source !== 'reports' : !HS.hosted && !HS.localReports().length;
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
    return sample ? (d ? HS.sampleCells.get([g, d, c].join('|')).length : 0) : matrix.cells[[g, d, c].join('|')] || 0;
  }
  const sum = (list, fn) => list.reduce((n, x) => n + fn(x), 0);
  const total = (d, c) => sum(GROUPS, (g) => count(g.k, d, c));
  const all = [0, ...districts];
  const format = (n) => n.toLocaleString('en-US');
  const badge = () => (sample ? 'Sample' : HS.hosted ? 'Submitted' : 'Local');
  const meetingDate = (agenda) => new Date(agenda.date + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
  const simulate = (p) =>
    `<a class="sim" href="simulator.html?file=${p.file}" aria-label="Simulate ${esc(p.t)}">Simulate ▶</a>`;
  let meetings = [], checked = 0;
  function updateAgendaStatus() {
    const count = meetings[$('meeting').selectedIndex].items.length;
    const time = new Date(checked).toLocaleString('en-US', {
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
    $('agSub').textContent = count + (count === 1 ? ' item' : ' items') + ' · Checked ' + time;
  }
  function showMeeting() {
    const agenda = meetings[$('meeting').selectedIndex];
    updateAgendaStatus();
    const date = meetingDate(agenda);
    $('agCount').textContent = agenda.items.length;
    $('agendaSource').href = $('agLink').href = agenda.url;
    $('agLink').textContent = date + ' · Agenda ↗';
    const models = new Map(PROPOSALS.map((p) => [p.file, p]));
    $('agenda').innerHTML = agenda.items.map((item) => {
      const model = models.get(item.file);
      const hasModel = model && (!agenda.event || model.event === agenda.event);
      if (hasModel) models.delete(item.file);
      const resolution = item.title.match(/^(?:Consider Adoption of|Adopt) Resolution No\. ([\d-]+)\s+[-–]\s+/i);
      const title = resolution ? item.title.slice(resolution[0].length) : item.title;
      const ref = resolution ? ' · Res. ' + resolution[1] : '';
      const label = item.number ? 'Item ' + esc(item.number) : 'Agenda item';
      return `<div class="item"><div class="row"><span>${label}${ref}</span>${hasModel ? simulate(model) : ''}</div><b>${esc(title)}</b></div>`;
    }).join('');
    $('agenda').scrollTop = 0;
    $('otherSims').hidden = !models.size;
    $('simLinks').innerHTML = [...models.values()].map((p) =>
      `<div class="row"><span>${esc(p.t)}</span>${simulate(p)}</div>`
    ).join('');
  }
  $('meeting').onchange = showMeeting;
  function city({ agenda, previous = [], updated }) {
    const timestamp = Date.parse(updated);
    if (!agenda?.items?.length || !Number.isFinite(timestamp) || timestamp <= checked) return;
    checked = timestamp;
    const next = [agenda, ...previous];
    if (JSON.stringify(next) === JSON.stringify(meetings)) return updateAgendaStatus();
    // Follow new meetings automatically unless the reader chose an older one.
    const selected = $('meeting').selectedIndex > 0 ? $('meeting').value : null;
    meetings = next;
    $('meeting').replaceChildren(...meetings.map((m, index) => {
      const kind = /special/i.test(m.name) ? ' · Special' : '';
      return new Option(meetingDate(m) + kind + (index ? '' : ' · Latest'), m.event || m.url);
    }));
    if (selected && meetings.some((m) => String(m.event || m.url) === selected)) $('meeting').value = selected;
    showMeeting();
  }
  $('chips').innerHTML = CONCERNS.map(
    (c) => `<button class="chip" style="--c:var(${c.v})" data-k="${c.k}"><i></i>${esc(c.n)}</button>`,
  ).join('');
  $('chips').onclick = (e) => {
    const b = e.target.closest('.chip');
    if (b) {
      limit = 6;
      topic = b.dataset.k;
      syncFilters();
      render();
    }
  };
  $('data').onclick = (e) => {
    if (!e.target.dataset.source) return;
    limit = 6;
    sample = e.target.dataset.source === 'sample';
    syncFilters();
    render();
  };
  $('map').innerHTML =
    SR_GEO.districts
      .map((d) => `<path role="button" tabindex="0" class="dist" data-d="${d.id}" d="${d.d}"/>`)
      .join('') +
    SR_GEO.districts
      .map((d) => `<text class="dlab" x="${d.cx}" y="${d.cy}" text-anchor="middle">D${d.id}</text>`)
      .join('');
  // Preserve the current tile on refresh and on returning from the simulator.
  function syncFilters() {
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    url.searchParams.set('topic', topic);
    url.searchParams.set('source', sample ? 'sample' : 'reports');
    if (selected) {
      url.searchParams.set('group', selected);
      url.searchParams.set('district', active);
    } else {
      url.searchParams.delete('group');
      url.searchParams.delete('district');
    }
    history.replaceState(null, '', url);
  }
  let stopListening;
  let selectionVersion = 0;
  let limit = 6;
  const panel = $('reportsPanel');
  function showReports(scroll = false) {
    stopListening?.();
    stopListening = null;
    const version = ++selectionVersion;
    panel.hidden = !selected;
    if (!selected) return;
    const group = selected, district = active, concern = topic;
    const n = count(group, district, concern);
    const key = [group, district, concern].join('|');
    panel.style.setProperty('--topic', 'var(' + HS.concern(concern).v + ')');
    $('reportsTitle').textContent = HS.group(group).n + ' · District ' + district;
    $('reportsMeta').textContent = [HS.concern(concern).n, format(n) + (n === 1 ? ' report' : ' reports'),
      sample ? 'Sample data' : HS.hosted ? 'Shared summaries' : 'My reports'].join(' · ');
    $('addReport').href = 'share.html?' + new URLSearchParams({ group, district, topic });
    $('reportList').replaceChildren();
    $('moreReports').hidden = true;
    $('reportStatus').textContent = 'Loading reports…';
    function display(rows) {
      if (version !== selectionVersion) return;
      const more = rows.length > limit;
      $('reportList').innerHTML = rows.slice(0, limit).map((r) => {
        const kind = r.kind === 'idea' ? 'Idea' : 'Concern';
        const when = r.sample ? '' : ' · ' + HS.ago(r.ts);
        const translated = r.lang && !/^english$/i.test(r.lang) ? ' · From ' + esc(r.lang) : '';
        return `<article class="report"><small>${kind}${when}${translated}</small><p dir="auto">${esc(r.quote)}</p></article>`;
      }).join('');
      $('moreReports').hidden = !more;
      const hidden = Math.max(0, n - rows.length);
      $('reportStatus').textContent = more ? 'Showing ' + limit + ' shared reports'
        : hidden ? hidden + (hidden === 1 ? ' report counted without shared text.' : ' reports counted without shared text.')
        : rows.length ? '' : 'No reports for this selection yet.';
    }
    if (sample) display(HS.sampleCells.get(key));
    else if (!HS.hosted) {
      display(reports.filter((r) => r.group === group && r.district === district && r.concern === concern && r.quote));
    } else if (HS.db) {
      // Query this tile independently of the recent citywide feed.
      stopListening = HS.db.collection('voices')
        .where('group', '==', group).where('district', '==', district)
        .where('concern', '==', concern).where('public', '==', true)
        .orderBy('ts', 'desc').limit(limit + 1)
        .onSnapshot((snapshot) => {
          display(snapshot.docs.map((doc) => doc.data()).filter((r) => r.public && r.quote));
        }, () => {
          if (version === selectionVersion) $('reportStatus').textContent = 'Couldn’t load reports. Try again in a moment.';
        });
    }
    if (scroll) requestAnimationFrame(() => {
      if (version !== selectionVersion) return;
      const bounds = panel.getBoundingClientRect();
      if (bounds.bottom > innerHeight || bounds.top < 0)
        panel.scrollIntoView({ block: bounds.height > innerHeight * 0.6 ? 'start' : 'nearest',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
  }
  $('moreReports').onclick = () => {
    limit += 6;
    showReports();
  };
  $('closeReports').onclick = () => {
    const cell = $('mx').querySelector('[aria-expanded=true]');
    selected = '';
    syncFilters();
    highlight();
    showReports();
    cell?.focus();
  };
  function selectDistrict(d) {
    if (!selected && d === active) active = 0;
    else active = d;
    limit = 6;
    if (selected) syncFilters();
    highlight();
    showReports();
  }
  function highlight() {
    document.querySelectorAll('[data-d]').forEach((el) => {
      const inDistrict = active === +el.dataset.d;
      el.classList.toggle('active', inDistrict);
      if (el.matches('.cell')) el.setAttribute('aria-expanded', inDistrict && el.dataset.group === selected);
      else el.setAttribute('aria-pressed', inDistrict);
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
      ? 'Sample reports across four districts.'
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
    $('mxSub').textContent = name + ' · Select a tile to read reports.';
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
              const label = `${esc(g.n)} · District ${d} · ${esc(name)} · ${r} ${r === 1 ? 'report' : 'reports'}`;
              return `<button type="button" aria-controls="reportsPanel" aria-label="${label}" data-group="${g.k}" class="cell${r < 4 ? ' thin' : ''}" data-tip="${label}" data-d="${d}" style="background:${color(t)};color:${t > 0.66 && !['housing', 'mental', 'safety'].includes(topic) ? '#061322' : 'var(--ink)'}">${r}</button>`;
            })
            .join(''),
      ).join('');
    const quiet = districts
      .filter((d) => total(d, topic) === low)
      .map((d) => 'D' + d)
      .join(', ');
    $('gap').textContent = values.every((r) => r === low)
      ? 'All four districts have the same number of reports for this topic.'
      : `${quiet} ${quiet.includes(',') ? 'have' : 'has'} the fewest reports on this topic.`;
    highlight();
    showReports();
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
      ? 'Sample reports'
      : 'Recent shared reports';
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
    if (d?.matches('.cell')) {
      const close = active === +d.dataset.d && selected === d.dataset.group;
      active = +d.dataset.d;
      selected = close ? '' : d.dataset.group;
      syncFilters();
      limit = 6;
      highlight();
      showReports(true);
    } else if (d) selectDistrict(+d.dataset.d);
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
          if (data?.agenda) city(data);
        } catch { /* The bundled meeting remains available offline. */ }
      };
      refresh();
      setInterval(refresh, 30 * 60 * 1000);
    }
  }
  render();
  if (selected) requestAnimationFrame(() => panel.scrollIntoView({ block: 'center' }));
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
    if (!sample && selected) showReports();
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
