// Browser smoke test. Requires playwright-core and a local Chrome installation.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
async function checkAgenda(browser) {
  const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  page.setDefaultTimeout(4000);
  await page.clock.install();
  let response = null;
  await page.route('**/api/city', (route) => route.fulfill({
    contentType: 'application/json', body: JSON.stringify(response),
  }));
  await page.goto(base);
  const saved = await page.evaluate(() => SR_CITY);
  assert.equal(await page.locator('#agenda .item').count(), saved.agenda.items.length);
  let timestamp = Date.parse(saved.updated);
  async function poll(agenda) {
    timestamp += 1800000;
    response = agenda && { updated: new Date(timestamp).toISOString(), agenda, previous: [saved.agenda] };
    const done = page.waitForResponse(r => r.url().endsWith('/api/city'));
    await page.clock.fastForward('30:00');
    await done;
  }
  const next = {
    event: 99999, date: '2027-01-12', url: 'https://sanramonca.portal.civicclerk.com/event/99999',
    items: [{ file: '99901', number: '5.1', title: 'New <test> crossing' }],
  };
  await poll(next);
  await page.getByText('New <test> crossing').waitFor();
  assert.equal(await page.locator('#agenda test, #agenda .sim').count(), 0);
  assert.equal(await page.getAttribute('#agLink', 'href'), next.url);
  next.items.push({ file: '99902', number: '5.2', title: 'New park' });
  await poll(next);
  await page.getByText('New park', { exact: true }).waitFor();
  assert.equal(await page.innerText('#agCount'), '2');
  await poll(null);
  assert.equal(await page.locator('#agenda .item').count(), 2);
  await page.selectOption('#meeting', { index: 1 });
  assert.equal(await page.getAttribute('#agLink', 'href'), saved.agenda.url);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    await checkAgenda(browser);
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e);
    });
    p.setDefaultTimeout(4000);
    const shot = async (name) => {
      await p.evaluate(() => document.fonts.ready);
      if (process.env.SCREENSHOTS)
        await p.screenshot({ path: process.env.SCREENSHOTS + '/' + name + '.png', fullPage: true });
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    await p.goto(base);
    await shot('desktop');
    assert.equal(await p.locator('.dist').count(), 4);
    assert.equal(await p.locator('.cell').count(), 32);
    assert.equal(await p.locator('.agent').count(), 8);
    assert.equal(await p.locator('.sim').count(), 6);
    for (const chip of await p.locator('.chip').all()) {
      await chip.click();
      assert((await p.innerText('#mxSub')).startsWith(await chip.innerText()));
    }
    // All 8 topics x 8 groups x 4 districts must open only matching records.
    const checked = await p.evaluate(() => {
      let n = 0;
      for (const chip of document.querySelectorAll('.chip')) {
        chip.click();
        for (const cell of document.querySelectorAll('.cell')) {
          const key = [cell.dataset.group, cell.dataset.d, chip.dataset.k].join('|');
          if (cell.getAttribute('aria-expanded') !== 'true') cell.click();
          const reports = Array.from(document.querySelectorAll('.report p'), (p) => p.textContent);
          const expected = HS.sampleCells.get(key).map((r) => r.quote);
          if (reports.length !== +cell.innerText || JSON.stringify(reports) !== JSON.stringify(expected))
            throw Error(key);
          ++n;
        }
      }
      return n;
    });
    assert.equal(checked, 256);
    await p.click('#closeReports');
    await p.click('#totals button');
    assert.match(await p.innerText('#mapSub'), /District 1/);
    await p.click('details.agent summary');
    await p.click('[data-theme-btn=daylight]');
    await p.click('.cta');
    await shot('share');
    assert.equal(await p.locator('html').getAttribute('data-theme'), 'daylight');
    assert.equal(await p.locator('#dist option').count(), 5);
    await p.click('#send');
    assert.match(await p.innerText('#err'), /few words/);
    await p.fill('#text', 'Please run more buses <test>');
    await p.click('#grp [data-v=workers]');
    await p.selectOption('#dist', '3');
    await p.selectOption('#topic', 'transit');
    await p.check('#consent');
    await p.click('#send');
    await p.click('#doneCard a');
    await p.waitForLoadState('domcontentloaded');
    assert.equal(await p.innerText('#count'), '1');
    assert.equal(await p.innerText('.voice q'), 'Please run more buses <test>');
    assert.equal(await p.innerText('#top'), 'Transit');
    assert.equal(await p.innerText('#totals button:nth-child(3) strong'), '1');
    const worker = '.cell[data-group="workers"][data-d="3"]';
    assert.equal(await p.innerText('#reportList p'), 'Please run more buses <test>');
    assert.equal(await p.locator('#reportList test').count(), 0);
    await p.click('.chip[data-k=housing]');
    assert.equal(await p.locator('.report').count(), 0);
    assert.match(await p.innerText('#reportStatus'), /No reports/);
    await p.click('.chip[data-k=transit]');
    assert.equal(await p.getAttribute(worker, 'aria-expanded'), 'true');
    await p.click('#addReport');
    assert.equal(await p.inputValue('#topic'), 'transit');
    assert.equal(await p.inputValue('#dist'), '3');
    assert.equal(await p.getAttribute('#grp [data-v=workers]', 'aria-pressed'), 'true');
    await p.fill('#text', 'Do not show this text');
    await p.click('#grp [data-v=workers]');
    await p.click('#send');
    await p.click('#doneCard a');
    await p.waitForLoadState('domcontentloaded');
    assert.equal(await p.innerText('#count'), '2');
    assert.equal(await p.locator('.voice').count(), 1);
    assert.match(await p.innerText('#reportStatus'), /1 report counted without shared text/);
    assert(!(await p.innerText('body')).includes('Do not show this text'));
    await p.locator(worker).press('Enter');
    assert(await p.locator('#reportsPanel').isHidden());
    await p.locator(worker).press('Space');
    assert.equal(await p.locator('.report').count(), 1);
    await p.evaluate(() => {
      const rows = Array.from({ length: 8 }, (_, i) => ({
        group: 'workers', district: 3, concern: 'transit', kind: 'idea', ts: Date.now(), quote: 'Bus route ' + i,
      }));
      localStorage.setItem(HS.localKey, JSON.stringify([...rows, ...HS.localReports()]));
    });
    await p.reload();
    assert.equal(await p.locator('.report').count(), 6);
    await p.click('#moreReports');
    assert.equal(await p.locator('.report').count(), 9);
    assert.match(await p.innerText('#reportStatus'), /1 report counted without shared text/);
    const trafficPlan = p.locator('.sim[href$="file=7168"]');
    if (!(await trafficPlan.isVisible())) await p.click('#otherSims summary');
    await trafficPlan.click();
    assert.equal(await p.inputValue('#prop'), '3');
    await p.getByRole('button', {name:'Year 2',exact:true}).click();
    assert.equal(await p.inputValue('#timeline'), '8');
    assert.equal(await p.inputValue('#compareTime'), '8');
    await p.selectOption('#speed','2');
    await p.click('#reset');
    assert.equal(await p.inputValue('#speed'),'1');
    await p.click('[data-theme-btn=fog]');
    assert.equal(await p.innerText('#nv'), '1,000');
    assert.equal(await p.locator('.compare-head input').count(), 0);
    for (let i = 0; i < 6; i++) {
      await p.selectOption('#prop', String(i));
      assert.equal(await p.isVisible('#motion'), [1,3,4,5].includes(i));
      assert.equal(await p.locator('#metrics .metric').count(), 4);
      assert.equal(await p.locator('#scene .land path').count(), 4);
      assert.equal(await p.locator('#diffMap .land path').count(), 4);
      const selectors = ['.home', '.map-line', '.score', '.signal', '.map-line', '.map-line'];
      assert.equal(await p.locator('#scene ' + selectors[i]).count(), [40, 3, 4, 12, 6, 4][i]);
      const scoresByDistrict = await p.locator('#diffMap .score').allTextContents();
      assert.deepEqual(scoresByDistrict, await p.locator('#diffTable td:last-child').allTextContents());
      const results = await p.locator('#diffTable tr').evaluateAll((rows) =>
        rows.map((row) => Array.from(row.querySelectorAll('td'), (td) => +td.innerText)));
      const counts = async () => (await p.locator('#changeCount strong').allTextContents()).map(Number);
      const breakdown = await counts();
      assert.equal(breakdown.reduce((a,b) => a+b), 1000);
      assert.deepEqual(breakdown, breakdown.map((_,j) => results.reduce((sum,row) => sum+row[j],0)));
      assert.equal(await p.innerText('#expected'), '0.00 pts');
      for (const [j, kind] of ['gain','same','loss'].entries()) {
        assert.equal(await p.locator('#diffMap .point.'+kind).count(), breakdown[j]);
      }
      await p.click('#changeCount .loss');
      assert.equal(await p.locator('#diffMap .point').count(), breakdown[2]);
      assert.deepEqual((await p.locator('#diffMap .score').allTextContents()).map(Number), results.map(row=>row[2]));
      assert.equal(await p.locator('#voices .loss').count(), 3);
      await p.click('#nextCase');
      assert.match(await p.innerText('#caseRange'), /^4/);
      await p.click('#showAll');
      assert.equal(await p.locator('#diffMap .point').count(), 1000);
      // All four values are computed by the model. There are no direct inputs.
      const estimates = () => p.locator('.tradeoffs strong').allTextContents();
      assert.equal(await p.locator('.tradeoffs :is(input,select,button,[contenteditable])').count(), 0);
      assert.deepEqual(await estimates(), ['25%', '3.00 pts', '25%', '3.00 pts']);
      await p.locator('#compareTime').press('Home');
      assert.deepEqual(await estimates(), ['0%', '0.00 pts', '0%', '0.00 pts']);
      assert.deepEqual(await counts(), [0,1000,0]);
      await p.locator('#timeline').fill('5');
      if (i === 4) assert.deepEqual(await estimates(), ['12.5%', '1.50 pts', '12.5%', '1.50 pts']);
      await p.locator('#timeline').press('End');
      await p.click('#resample');
      assert.equal(await p.locator('#diffMap .point').count(), 1000);
      assert.deepEqual(await estimates(), ['25%', '3.00 pts', '25%', '3.00 pts']);
      await p.click('#reset');
      assert.deepEqual(await counts(), breakdown);
      assert.doesNotMatch(await p.innerText('#metrics'), /undefined|NaN|Infinity/);
      await p.setViewportSize({ width: 320, height: 800 });
      assert(await p.locator('.metric strong').evaluateAll((values) =>
        values.every((el) => el.scrollWidth <= el.clientWidth + 1)));
      await p.setViewportSize({ width: 1440, height: 1000 });
      const values = () => p.locator('.metric strong').allTextContents();
      const first = ['40', '432', '625', '12', '216', '28'];
      assert.equal((await values())[0], first[i]);
      if (i === 4) {
        assert.deepEqual(await values(), ['216', '388,800', '291,600', '161.4t']);
        assert.equal(await p.locator('#fleet .vehicle').count(), 6);
        const baseDiff = await p.innerText('#avgDiff');
        await p.click('#routes button:first-child');
        assert.match(await p.innerText('#routeInfo'), /1 bus .*48,600 car trips avoided/);
        assert.equal(await p.getAttribute('#routes button:first-child','aria-pressed'), 'true');
        await p.click('#allRoutes');
        assert.equal(await p.locator('#routes [aria-pressed=true]').count(), 0);
        await p.click('#routes button:first-child');
        await p.locator('#inputA').press('End');
        assert.notEqual(await p.innerText('#avgDiff'), baseDiff);
        assert.deepEqual(await estimates(), ['35.4%', '4.24 pts', '35.4%', '4.24 pts']);
        assert.match(await p.innerText('#routeInfo'), /2 buses/);
        assert.equal(await p.locator('#fleet .vehicle').count(), 12);
        assert.equal((await values())[0], '432');
        await p.locator('#inputB').press('Home');
        assert.match(await p.innerText('#metrics'), /Extra CO₂ emitted/);
        assert.deepEqual(await estimates(), ['13.2%', '1.58 pts', '35.4%', '4.24 pts']);
        assert.match(await p.innerText('#expected'), /^-/);
        await p.click('#reset');
        await p.locator('#timeline').press('Home');
        assert.equal((await values())[2], '0');
        assert.equal(await p.innerText('#avgDiff'), '0.00 pts');
        assert.equal(await p.inputValue('#compareTime'), '0');
        await p.locator('#timeline').press('ArrowRight');
        assert.equal((await values())[2], '14,580');
        await p.locator('#compareTime').press('End');
        assert.equal(await p.innerText('#avgDiff'), baseDiff);
        assert.equal(await p.inputValue('#timeline'), '20');
        await p.click('.paired summary');
        assert.equal(await p.innerText('#qa'), await p.innerText('#diffTime'));
        await p.click('.paired summary');
        await p.click('#reset');
        await shot('buses');
      }
      if (i === 4) {
        // A manually selected quarter is a preview, not a paused run.
        await p.locator('#inputA').press('End');
        await p.locator('#compareTime').fill('9');
        assert.match(await p.innerText('#go'), /Run 5 years/);
        const initial = await p.getAttribute('#fleet .vehicle', 'transform');
        await p.click('#go');
        assert.equal(await p.inputValue('#timeline'), '0');
        assert.equal(await p.inputValue('#compareTime'), '0');
        assert.equal((await values())[2], '0');
        assert.equal(await p.inputValue('#inputA'), '12');
        await p.waitForFunction(() => document.querySelector('#timeline').value === '1');
        await p.click('#go');
        assert.equal(await p.inputValue('#compareTime'), '1');
        assert.equal((await values())[2], '29,160');
        assert.notEqual(await p.getAttribute('#fleet .vehicle', 'transform'), initial);
        await p.click('#reset');
      }
      await p.waitForSelector('#gl .gr');
      assert.equal(await p.locator('#gl .gr').count(), 8);
      assert.equal(await p.locator('.voice').count(), 3);
      const scores = await p.locator('.val b').allTextContents();
      console.log(await p.innerText('#context'), scores.join(' '));
      assert(scores.every((v) => Number.isFinite(Number(v))));
      if (i === 0) await shot('simulation');
      await p.click('#go');
      assert.equal(await p.inputValue('#timeline'), '0');
      assert.match(await p.innerText('#go'), /Pause/);
      assert.deepEqual(await counts(), [0, 1000, 0]);
      await p.click('#reset');
    }
    await p.setViewportSize({ width: 375, height: 800 });
    await shot('mobile-sim');
    await p.click('#reset');
    assert.match(await p.innerText('#diffTime'), /year 5/);
    await p.goto(base);
    await shot('mobile');
    await p.click('.cta');
    await shot('mobile-share');
    await p.goto(base + '/index.html?source=reports');
    p.once('dialog', (d) => d.accept());
    await p.click('#clear');
    assert.equal(await p.innerText('#count'), '0');
    await p.goto(base + '/simulator');
    assert.equal(await p.inputValue('#prop'), '4');
    const vehicle = '#fleet .vehicle';
    const position = () => p.getAttribute(vehicle, 'transform');
    const waitForMotion = async () => {
      const start = await position();
      await p.waitForFunction(
        prev => document.querySelector('#fleet .vehicle').getAttribute('transform') !== prev, start,
      );
      assert.match(await position(), /rotate\(/);
    };
    // Vehicle motion starts without a click, including at reduced speed.
    assert.match(await p.innerText('#motion'), /Pause vehicles/);
    await waitForMotion();
    await p.click('#motion');
    const stopped = await position();
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await position(), stopped);
    await p.click('#motion');
    await waitForMotion();
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.goto(base + '/simulator');
    for (const index of ['1','3','5','4']) {
      await p.selectOption('#prop', index);
      await p.locator('#scene').scrollIntoViewIfNeeded();
      await waitForMotion();
    }
    if (process.env.ANIMATION) {
      await p.goto(base + '/simulator?file=7112');
      const startPosition = await p.getAttribute('#fleet .vehicle', 'transform');
      await p.click('#go');
      assert(await p.locator('.map-stage').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
      await p.waitForFunction(() => document.querySelector('#timeline').value === '1');
      await p.click('#go');
      assert.match(await p.innerText('#go'), /Resume/);
      assert.notEqual(await p.getAttribute('#fleet .vehicle', 'transform'), startPosition);
      const frozen = await position();
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await position(), frozen);
      await p.click('#go');
      assert.equal(await p.inputValue('#compareTime'), '1');
      await p.waitForFunction(() => document.querySelector('#compareTime').value === '20', null, { timeout: 30000 });
      assert.match(await p.innerText('#diffTime'), /year 5/);
      assert.match(await p.innerText('#go'), /Run 5 years/);
      await p.click('#go');
      assert.equal(await p.inputValue('#compareTime'), '0');
      await p.waitForFunction(() => document.querySelector('#timeline').value === '1');
      assert.equal(await p.locator('#diffMap .point').count(), 1000);
      console.log('Default animation completed.');
    }
    assert.deepEqual(errors, []);
    console.log('Passed dashboard, consent, form, simulator and viewport checks.');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
