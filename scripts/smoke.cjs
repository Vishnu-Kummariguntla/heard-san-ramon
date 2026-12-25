// Browser smoke test. Requires playwright-core and a local Chrome installation.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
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
    assert.equal(await p.innerText('#count'), '1');
    assert.equal(await p.innerText('.voice q'), 'Please run more buses <test>');
    assert.equal(await p.innerText('#top'), 'Transit');
    assert.equal(await p.innerText('#totals button:nth-child(3) strong'), '1');
    await p.click('.cta');
    await p.fill('#text', 'Do not show this text');
    await p.click('#grp [data-v=renters]');
    await p.click('#send');
    await p.click('#doneCard a');
    assert.equal(await p.innerText('#count'), '2');
    assert.equal(await p.locator('.voice').count(), 1);
    await p.click('.sim >> nth=3');
    assert.equal(await p.inputValue('#prop'), '3');
    await p.click('[data-theme-btn=fog]');
    await p.evaluate(() => {
      const n = document.querySelector('#n');
      n.value = 1000;
      n.dispatchEvent(new Event('input'));
    });
    for (let i = 0; i < 6; i++) {
      await p.selectOption('#prop', String(i));
      await p.click('#go');
      await p.waitForSelector('#gl .gr');
      assert.equal(await p.locator('#gl .gr').count(), 8);
      assert.equal(await p.locator('.voice').count(), 3);
      const scores = await p.locator('.val b').allTextContents();
      console.log(await p.innerText('#context'), scores.join(' '));
      assert(scores.some((v) => Number(v) > 0));
      if (i === 0) await shot('simulation');
    }
    await p.setViewportSize({ width: 375, height: 800 });
    await shot('mobile-sim');
    await p.click('#reset');
    assert.equal(await p.innerText('#qa'), 'Today');
    await p.goto(base);
    await shot('mobile');
    await p.click('.cta');
    await shot('mobile-share');
    await p.goto(base + '/index.html?source=reports');
    p.once('dialog', (d) => d.accept());
    await p.click('#clear');
    assert.equal(await p.innerText('#count'), '0');
    if (process.env.ANIMATION) {
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await p.goto(base + '/simulator');
      await p.click('#go');
      await p.waitForSelector('#gl .gr', { timeout: 30000 });
      assert.match(await p.innerText('#qa'), /year 5/);
      assert.equal(await p.inputValue('#n'), '100');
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
