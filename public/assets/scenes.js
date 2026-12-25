// Map geometry is in the same projection as SR_GEO. Route lines join published stops,
// not turn-by-turn directions. Other program placements are scenario assumptions.
(() => {
  const $ = id => document.getElementById(id);
  const { streets, arterials, routes, corridors, signals } = SR_MAP;
  const colors = ['#ffb546', '#45d2ed', '#59dc9b', '#c19aff', '#ff89ac', '#f5e570'];
  const repeats = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const format = n => n.toLocaleString('en-US');
  const path = pts => 'M' + pts.join(' ');
  const dot = (x, y, color, r = 4) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#0b192c" stroke-width="1.6"/>`;
  const label = (x, y, txt, anchor = 'middle', cls = '') =>
    `<text class="map-label ${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${txt}</text>`;
  const districts = SR_GEO.districts;
  const baseMap = (fills = []) => `<g class="land">${districts.map(({d},i) =>
    `<path d="${d}" fill="${fills[i] || '#213a51'}"/>`).join('')}</g>
    <g fill="none" stroke="#96b9d4" stroke-linejoin="round">
      <path d="${streets}" opacity=".23" stroke-width=".85"/>
      <path d="${arterials}" opacity=".49" stroke-width="1.6"/>
    </g>
    <g transform="translate(34 92)" fill="#b9cce2">
      <path d="M0 0L-7 21L0 16L7 21Z"/>${label(0,-6,'N')}
    </g>`;
  const frame = contents => `<svg viewBox="0 47 600 460" aria-hidden="true">${contents}</svg>`;
  const bolt = (x, y, title, text) =>
    `<g transform="translate(${x} ${y})"><rect x="-42" y="-26" width="84" height="52" rx="9"
      fill="#0c1b2e" stroke="#82abc7"/>${label(0,-6,title,'middle','sub')}${label(0,16,text,'middle','score')}</g>`;
  const vehicle = type => `<rect x="-10" y="-10" width="20" height="24" rx="5" fill="#081329" opacity=".5"/>
    <path d="M-7 8v4m14-4v4" stroke="#081329" stroke-width="5" stroke-linecap="round"/>
    <rect x="-10" y="-12" width="20" height="22" rx="5" stroke="#071323" stroke-width="1.7"
      fill="${type === 'bus' ? '#ffc446' : type === 'van' ? '#50e2c4' : '#e0ecfa'}"/>
    <rect x="-7.5" y="-6" width="15" height="8" rx="1.5" fill="#183251"/>
    <path d="M-5 -9H5M-7 5h4m6 0h4" stroke="#172a41" stroke-width="2"/>
    ${type === 'patrol' ? '<path d="M-7 -12h7" stroke="#ff4652" stroke-width="4"/><path d="M0 -12h7" stroke="#4f9cff" stroke-width="4"/>' : ''}`;
  const busNames = {
    CA17: 'California High · West', CA17A: 'California High · East',
    CK14: 'Coyote Creek · Gale Ranch', CK13: 'Coyote Creek · Hidden Crest',
    PV15: 'Pine Valley · Bent Creek', PV13: 'Pine Valley · Davona',
  };
  const street = name => corridors[name][0];
  const bollinger = [...corridors['Bollinger Canyon'][1]].reverse().concat([...corridors['Bollinger Canyon'][0]].reverse());
  const travel = {
    van: [
      ['Westside', [...street('San Ramon Valley')].reverse().filter(p=>p[1]>=273).concat([[180,273],[214,261],[227,255],[222,244]])],
      ['Windemere', [...bollinger].reverse().filter(p=>p[0]>=227).concat([[227,255],[222,244]])],
      ['Crow Canyon', street('Crow Canyon').filter(p=>p[0]>=175).concat([[175,160],[193,188],[206,213],[222,244]])],
      ['Alcosta', [...street('Alcosta')].reverse().filter(p=>p[1]>=237).concat([[250,237],[222,244]])],
    ],
    patrol: ['Crow Canyon','Bollinger Canyon','Alcosta'].map(n=>[n,n==='Bollinger Canyon'?bollinger:street(n)]),
  };
  const destination = (x,y,tx,ty,title) =>
    `<path d="M${x} ${y}L${tx} ${ty-6}" stroke="#d0e4f4" stroke-width="1.2"/>
    ${dot(x,y,'#fff',7)}${label(tx+(tx<x?-6:6),ty,title,tx<x?'end':'start')}`;
  let lines = [], movers = [], selected = -1, previous = '', current, a, b, q;
  const split = (amount, count, index) => Math.floor(amount/count) + Number(index < amount % count);

  function routeLayers(type) {
    lines = type === 'bus' ? Object.entries(routes).map(([id, route]) => ({
      id, ...route, name: busNames[id],
    })) : travel[type].map(([name,points]) => ({name,points}));
    if (type !== 'patrol') lines = lines.slice(0, a);
    if (selected >= lines.length) selected = -1;
    lines.forEach((line,i) => {
      line.color = colors[i];
      line.fleet = type === 'patrol' ? 1 : split(a, lines.length, i);
    });
    const traces = lines.map(({points,color},i) =>
      `<g data-line="${i}" class="map-line">
        <path d="${path(points)}" stroke="#091729" stroke-width="7"/>
        <path id="route${i}" d="${path(points)}" stroke="${color}" stroke-width="3.6"/>
        ${(type === 'bus' ? points : [points[0],points.at(-1)]).map(([x,y]) => dot(x,y,color,4.4)).join('')}
        <path class="hit" d="${path(points)}" stroke="transparent" stroke-width="14"/>
      </g>`).join('');
    const fleet = lines.map(({fleet},i) => repeats(fleet, j =>
      `<g class="vehicle" data-line="${i}" data-offset="${j/fleet}">${vehicle(type)}</g>`)).join('');
    const destinations = type === 'van' ? destination(222,244,152,310,'Bishop Ranch') :
      type === 'bus' ? destination(279,342,165,352,'California High') +
        (a >= 3 ? destination(360,168,365,78,'Coyote Creek') : '') +
        (a >= 5 ? destination(295,389,182,433,'Pine Valley') : '') :
        label(154,128,'Crow Canyon') + label(425,165,'Bollinger Canyon') + label(420,466,'Alcosta');
    return `<g stroke-linecap="round" stroke-linejoin="round" fill="none">${traces}</g>
      ${destinations}<g id="fleet">${fleet}</g>`;
  }

  function streetSignals() {
    return `<path d="${path(bollinger)}" fill="none" stroke="#5dd3e9" stroke-width="4"/>
      ${signals.map(([x,y,name],i)=>`<g class="signal" transform="translate(${x} ${y})">
        <title>Bollinger Canyon at ${name}</title><path d="M0 0v${i%2?15:-15}" stroke="#fff"/>
        <g transform="translate(0 ${i%2?20:-20})"><rect x="-6" y="-12" width="12" height="24" rx="4" fill="#091527" stroke="#91b5ce"/>
        <circle cy="-6" r="3" fill="#e0736e"/><circle r="3" fill="#ffcc67"/><circle cy="6" r="3" fill="#50ffb1"/></g>
      </g>`).join('')}${label(366,145,'Bollinger Canyon Rd')}
      ${label(195,307,'Camino Ramon')}${label(490,359,'Dougherty Rd')}`;
  }
  function site() {
    return `<circle cx="252" cy="248" r="23" fill="#ffc04744" stroke="#ffc047" stroke-width="2"/>
      ${dot(252,248,'#ffc047',8)}
      <path d="M252 248L356 288H395" stroke="#ffc047" stroke-width="2" fill="none"/>
      ${label(238,203,'Marketplace')}
      <g transform="translate(390 274)"><rect x="0" y="-12" width="198" height="185" rx="10" fill="#101f34" stroke="#8295ab"/>
      ${label(99,14,'130 Market Place')}
      ${repeats(40,i=>`<path class="home" transform="translate(${15+22*(i%8)} ${28+23*Math.floor(i/8)})"
        d="M0 8L8 1L16 8V17H10V11H6V17H0Z" fill="#ffc047"/>`)}
      <text id="siteProgress" class="map-label" x="99" y="157" text-anchor="middle"></text></g>`;
  }
  const titles = {
    bus: 'School routes', patrol: 'Patrol hours by corridor', van: 'Vanpools to Bishop Ranch',
    plans: 'Review capacity by district', signals: 'Signal timing', homes: 'Marketplace construction',
  };
  function drawScene(program, first, second) {
    current = program;
    a = first;
    b = second;
    const type = current.scene;
    if (previous !== type) selected = -1;
    previous = type;
    lines = [];
    const overlay = type === 'homes' ? site() : type === 'signals' ? streetSignals() :
      type === 'plans' ? districts.map(d=>bolt(d.cx,d.cy,'D'+d.id,'0')).join('') : routeLayers(type);
    $('scene').innerHTML = frame(baseMap() + overlay);
    $('scene').setAttribute('aria-label', 'San Ramon · ' + titles[type]);
    $('mapTitle').textContent = titles[type];
    $('mapKey').textContent = type === 'bus' ? 'Selected stops · Schematic lines' :
      type === 'homes' ? 'Approximate site · 40 homes' : 'Scenario locations';
    $('routes').innerHTML = lines.map(({color,id,name},i) =>
      `<button data-line="${i}" style="--route:${color}"><i></i>${id?`<b>${id}</b>`:''}<span>${name}</span><strong></strong></button>`).join('');
    const fleet = $('fleet');
    movers = fleet ? Array.from(fleet.children, el => {
      const index = +el.dataset.line;
      const trace = $('route'+index);
      return {el, trace, length: trace.getTotalLength(), phase: +el.dataset.offset + [0.21,0.63,0.43,0.26,0.55,0.8][index]};
    }) : [];
    highlight();
  }
  function move(t) {
    for (const {el, trace, length, phase} of movers) {
      const progress = 1 - Math.abs(((t/5 + phase + 1) % 2) - 1);
      const {x,y} = trace.getPointAtLength(progress * length);
      el.setAttribute('transform', `translate(${x} ${y})`);
    }
  }
  function highlight() {
    document.querySelectorAll('#scene [data-line], #routes button').forEach(el => {
      const hit = +el.dataset.line === selected;
      if (el.matches('button')) el.setAttribute('aria-pressed',hit);
      else el.style.opacity = selected < 0 || hit ? 1 : 0.14;
    });
  }
  function mapInfo(values) {
    const type = current.scene;
    const line = lines[selected];
    let info;
    if (type === 'homes') {
      const completed = +values[0].value;
      document.querySelectorAll('#scene .home').forEach((el,i)=>el.style.opacity=i<completed?1:0.18);
      $('siteProgress').textContent = completed + ' of 40 complete';
      info = 'Each house marks a completed unit. Dimmed units are still to come.';
    } else if (type === 'plans') {
      const count = +values[0].value.replaceAll(',','');
      document.querySelectorAll('#scene .score').forEach((el,i)=> el.textContent = format(split(count,4,i)));
      info = 'Reviews are split evenly across the four districts. The map counts completed reviews.';
    } else if (type === 'signals') {
      document.querySelectorAll('#scene .signal').forEach(el=>el.style.opacity=q>4?1:.35);
      info = q > 4 ? '12 signals along Bollinger Canyon Road · ' + b + ' seconds saved per corridor trip.' :
        'Retiming starts in year two. The map shows the proposed intersections.';
    } else {
      const patrol = type === 'patrol';
      const amount = i => patrol ? split(Math.floor(51840 * Math.min(1,q/4) * a/100 / b),lines.length,i) : lines[i].fleet*b;
      $('routes').querySelectorAll('strong').forEach((el,i)=>{
        el.textContent = format(amount(i)) + (patrol?' h':type==='bus'?' riders':' people');
      });
      if (patrol) {
        info = line ? line.name + ' · ' + Math.floor(amount(selected)/8) + ' full shifts' :
          'Patrol hours are divided evenly across three example corridors.';
      } else if (line) {
        const subset = current.calculate(q,line.fleet,b);
        const co2 = subset[3];
        const unit = type === 'bus' ? (line.fleet === 1?'bus':'buses') : (line.fleet === 1?'van':'vans');
        info = `${line.fleet} ${unit} · ${subset[2].value} ${subset[2].label.toLowerCase()} · ${co2.value} t ${co2.label}`;
        if (type === 'bus') info += ` · <a href="https://www.ridetraffix.com/schools/${line.slug}/" target="_blank" rel="noopener">Stops ↗</a>`;
      } else {
        info = type === 'bus' ? 'Select a route for trip and CO₂ estimates. <a href="https://www.ridetraffix.com/schools-we-serve/" target="_blank" rel="noopener">TRAFFIX ↗</a>' :
          'Select a commute corridor for estimated mileage and CO₂ savings.';
      }
    }
    $('routeInfo').innerHTML = info;
  }
  function choose(e) {
    const row = e.target.closest('[data-line]');
    if (!row) return;
    selected = selected === +row.dataset.line ? -1 : +row.dataset.line;
    highlight();
    mapInfo(current.calculate(q,a,b));
  }
  $('scene').onclick = $('routes').onclick = choose;
  window.programMap = {
    drawScene, move,
    clearSelection() { selected = -1; },
    update(quarter, values) {
      q = quarter;
      mapInfo(values);
    },
    frame, baseMap, bolt,
  };
})();
