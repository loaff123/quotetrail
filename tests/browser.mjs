import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { examples } from '../examples.mjs'
const path = process.env.CAPTURE
mkdirSync(path, { recursive: true })
const root = process.env.STATIC_ROOT
const types = { html: 'text/html', css: 'text/css', mjs: 'text/javascript' }
const files = ['index.html', 'app.mjs', 'style.css', 'engine.mjs', 'examples.mjs']
const server = createServer((req, res) => {
  const name = req.url === '/quotetrail/' ? 'index.html' : req.url.slice('/quotetrail/'.length)
  if (!req.url.startsWith('/quotetrail/') || !files.includes(name)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'content-type': types[name.split('.').at(-1)] + '; charset=utf-8' })
  res.end(readFileSync(root + '/' + name))
})
if (!process.argv[2]) await new Promise((done) => server.listen(0, '127.0.0.1', done))
const url = process.argv[2] ?? 'http://127.0.0.1:' + server.address().port + '/quotetrail/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
})
console.log('Chromium', browser.version(), url)
try {
  for (const width of [1280, 390, 320]) {
    const mobile = width < 500
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(6000)
    const errors = [],
      seen = new Set()
    page.on('requestfailed', (r) => errors.push(r.url()))
    page.on('response', (r) => {
      if (r.status() >= 400 || !r.url().startsWith(url)) errors.push(r.url())
      seen.add(r.url().slice(url.length) || 'index.html')
    })
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    const el = (s) => page.locator(s)
    const txt = (s) => el(s).innerText()
    const hit = (s) => (mobile ? el(s).tap() : el(s).click())
    const snap = async (name) => {
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width + ' ' + name,
      )
      await page.screenshot({ path: path + '/' + width + '-' + name + '.png', fullPage: true })
    }
    const axe = async () => {
      const violations = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((v) => [
          v.id,
          v.impact,
          v.nodes.map((n) => n.target),
        ]),
      )
      if (violations.length) console.log(width, JSON.stringify(violations))
      assert.deepEqual(
        violations.filter((v) => ['serious', 'critical'].includes(v[1])),
        [],
      )
    }
    const save = async (name) => {
      const [d] = await Promise.all([page.waitForEvent('download'), hit('#download')])
      const f = path + '/' + width + '-' + name + '.json'
      await d.saveAs(f)
      return JSON.parse(readFileSync(f))
    }
    await page.goto(url)
    await el('#rows button').first().waitFor()
    assert.deepEqual([...seen].sort(), [...files].sort())
    await page.reload()
    await el('#rows button').first().waitFor()
    assert.equal(await el('html').getAttribute('lang'), 'en')
    assert.equal(await txt('#verdict'), 'Review this highlight.')
    await snap('demo')
    await el('#position').focus()
    await page.keyboard.press('End')
    assert(await el('#replay span:last-child').evaluate((e) => e.classList.contains('cursor')))
    await hit('#jump')
    assert.equal(await el('#replay .cursor').count(), 0)
    await page.evaluate(() => document.activeElement.blur())
    await page.reload()
    await el('#rows button').first().waitFor()
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
    await axe()
    await page.keyboard.press('Tab')
    assert(await el('#guide').evaluate((e) => e === document.activeElement))
    await page.keyboard.press('Enter')
    await el('#method').waitFor()
    await page.keyboard.press('Escape')
    await hit('#rows button[value="27"]')
    assert.equal(await txt('#to'), '[27, 36)')
    assert.equal(await txt('#target mark'), 'bell rang')
    await hit('#rows button[value="null"]')
    assert.match(await txt('#to'), /Disrupted/)
    assert.equal((await save('bell')).breakCost, 15)
    await el('#case').selectOption('1')
    assert.equal(await txt('#verdict'), 'The highlight breaks.')
    await hit('#rows button:not([value="null"])')
    assert.match(await txt('#witness'), /242 · Outside/)
    assert.equal(await txt('#target mark'), 'the living')
    await el('#slack').focus()
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
    assert.match(await txt('#witness'), /242 · Within/)
    assert.equal(await txt('#verdict'), 'Review this highlight.')
    const real = await save('draft')
    assert.equal(real.input.source, examples[1].source)
    assert.equal(real.input.slack, 5)
    await el('#case').selectOption('2')
    await el('#span').selectOption('1')
    assert.equal(await txt('#target mark'), '🛶')
    assert.equal(await txt('#verdict'), 'One stable match.')
    await hit('#lang')
    assert.equal(await el('html').getAttribute('lang'), 'zh-CN')
    await snap('zh')
    await axe()
    assert.equal((await save('canoe')).input.exact, '🛶')
    await hit('#lang')
    await hit('#edit')
    await el('#a').fill('𠮷aa')
    await el('#b').fill('𠮷a')
    await hit('#apply')
    assert.match(await txt('#invalid'), /nonempty/)
    await el('#a').focus()
    await page.keyboard.press('End')
    await page.keyboard.press('Shift+ArrowLeft')
    await hit('#apply')
    assert.equal(await txt('#from'), '[2, 3)')
    assert.equal((await save('custom')).status, 'ambiguous')
    await el('#file').setInputFiles('results/corrupt.json')
    await el('#error').waitFor({ state: 'visible' })
    assert.match(await txt('#error'), /failed/)
    assert.equal(await txt('#from'), '[2, 3)')
    await el('#file').setInputFiles(path + '/' + width + '-draft.json')
    await page.waitForFunction(
      () => document.querySelector('#source mark')?.textContent === 'the living',
    )
    assert.equal(await txt('#amount'), '+5')
    await snap('restored')
    assert.match(await txt('#limit'), /Two extra edits/)
    async function editor(a, b) {
      await hit('#edit')
      await el('#a').fill(a)
      await el('#b').fill(b)
      await el('#a').focus()
      await page.keyboard.press('Control+a')
      await hit('#apply')
      await el('#editor').waitFor({ state: 'hidden' })
    }
    await editor('a', '')
    assert.equal(await el('#target').textContent(), '')
    await editor('ab', 'ab'.repeat(18))
    await hit('#rows button[value="34"]')
    assert.equal(await txt('#to'), '[34, 36)')
    await el('#slack').focus()
    await page.keyboard.press('ArrowLeft')
    assert(
      await el('#rows button[value="34"]').evaluate(
        (e) =>
          e.getBoundingClientRect().top >= e.parentNode.getBoundingClientRect().top - 1 &&
          e.getBoundingClientRect().bottom <= e.parentNode.getBoundingClientRect().bottom + 1,
      ),
    )
    await editor('<img src=x>', '<img src=x>')
    assert.equal(await el('#source img').count(), 0)
    assert.deepEqual(errors, [])
    console.log(
      width,
      'OK reload, assets, two axe checks, four exports, corrupt import, restored draft',
    )
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
