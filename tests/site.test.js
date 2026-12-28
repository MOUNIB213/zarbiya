// يفتح الموقع في متصفح حقيقي. يُتخطى إن لم يكن Playwright موجوداً على الجهاز.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { serve } from './serve.js';
import { fakeGitHub } from './fake-github.js';
import { sha256 } from '../model.js';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* غير موجود */ }
const opts = { skip: !chromium && 'Playwright غير موجود', timeout: 60000 };
const WORD = 'test-door-12345';
let server, browser, url, json;

before(async () => {
  if (!chromium) return;
  server = await serve(); url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  json = JSON.parse(await readFile(new URL('../content.json', import.meta.url), 'utf8'));
  json.door = await sha256(WORD);
});
after(async () => { await browser?.close(); server?.close(); });

async function visit({ hash = '', content = json, gh, context = {}, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 }, ...context });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|401|403/.test(m.text())) errors.push(m.text()); });
  if (init) await page.addInitScript(init);
  await page.route('**/content.json', (r) => (content ? r.fulfill({ json: content }) : r.abort()));
  if (gh) {
    await page.route('https://api.github.com/**', async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      const [status, body] = gh.handle(q.method(), q.url(), q.headers(), q.postDataJSON());
      return r.fulfill({ status, json: body, headers: { 'access-control-allow-origin': '*' } });
    });
  }
  await page.goto(url + hash);
  await page.waitForSelector('html.ready');
  return { page, errors, done: () => ctx.close() };
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAAYCAIAAAAH5iiXAAAAK0lEQVR4nGPkjZrAMBCAaUBsHbV41OJRi0ctHrV41OJRi0ctHrV41GKaAAALwwEnBQRPJgAAAABJRU5ErkJggg==', 'base64');

test('الزائر يرى الأعمال، ولا يرى أي أثر للوحة', opts, async () => {
  const { page, errors, done } = await visit();
  assert.equal(await page.locator('.project').count(), json.projects.length);
  assert.equal(await page.locator('.studio').count(), 0);
  assert.ok(!/studio|لوحة التحكم/.test(await page.content()));
  assert.deepEqual(errors, []);
  await done();
});

test('كلمة خاطئة في الرابط لا تفتح شيئاً', opts, async () => {
  const { page, done } = await visit({ hash: '#wrong-door-12345' });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.studio').count(), 0);
  await done();
});

test('بلا WebGL يبقى المحتوى كاملاً ومقروءاً', opts, async () => {
  const { page, errors, done } = await visit({ init: () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === 'webgl2' ? null : get.call(this, type, ...rest); }; } });
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('gl')), false);
  assert.equal(await page.locator('.woven').count(), 0);
  // الزربية نفسها مرسومة صورةً، وفيها الاسم بلون الصوف الأبيض
  assert.ok(await page.evaluate(() => {
    const c = document.getElementById('flat'), k = c.clientWidth / c.width, r = document.getElementById('name').getBoundingClientRect();
    const d = c.getContext('2d').getImageData(Math.round(r.left / k), Math.round(r.top / k), Math.round(r.width / k), Math.round(r.height / k)).data;
    let wool = 0; for (let i = 0; i < d.length; i += 4) wool += d[i] === 236; return wool > 400;
  }));
  assert.deepEqual(errors, []);
  await done();
});

test('الاسم كامل داخل الشاشة، بكل لغة ومقاس', opts, async () => {
  for (const [width, height] of [[1440, 860], [1024, 700], [360, 700], [844, 390]]) {
    const { page, done } = await visit({ context: { viewport: { width, height } } });
    for (const lang of ['ar', 'en']) {
      const [left, right] = await page.evaluate(() => { const r = [...document.querySelectorAll('#name span')].map((s) => s.getBoundingClientRect()); return [Math.min(...r.map((x) => x.left)), Math.max(...r.map((x) => x.right))]; });
      assert.ok(left >= 0 && right <= width, `${lang} ${width}: ${left} ${right}`);
      await page.evaluate(() => document.getElementById('lang').click());
    }
    await done();
  }
});

test('الوضع الهادئ: كل شيء منسوج وظاهر من البداية', opts, async () => {
  const { page, done } = await visit({ context: { reducedMotion: 'reduce' } });
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('[data-w]')].filter((n) => n.style.clipPath).length), 0);
  assert.equal(await page.locator('#tassels a').first().evaluate((n) => getComputedStyle(n).opacity), '1');
  await done();
});

test('النسج يتبع السكرول، وما نُسج لا ينحلّ', opts, async () => {
  const { page, done } = await visit();
  const hidden = () => page.evaluate(() => [...document.querySelectorAll('[data-w]')].filter((n) => n.style.clipPath).length);
  await page.waitForTimeout(300);
  const first = await hidden(); assert.ok(first > 3, `${first}`);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForFunction(() => ![...document.querySelectorAll('[data-w]')].some((n) => n.style.clipPath));
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(200);
  assert.equal(await hidden(), 0);
  await done();
});

test('فشل تحميل المحتوى يظهر للزائر برسالة', opts, async () => {
  const { page, done } = await visit({ content: null });
  assert.match(await page.locator('#problem').textContent(), /تعذّر تحميل الأعمال/);
  await done();
});

test('الهاتف: لا انزياح أفقياً في أي لغة', opts, async () => {
  const { page, done } = await visit({ context: { viewport: { width: 360, height: 700 }, isMobile: true, hasTouch: true } });
  for (const lang of ['ar', 'en']) {
    for (const part of [0, .3, .6, 1]) {
      await page.evaluate((p) => scrollTo({ top: p * document.documentElement.scrollHeight, behavior: 'instant' }), part);
      await page.waitForTimeout(120);
      assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, Math.round(visualViewport.width), Math.round(scrollX)]), [360, 360, 360, 0], `${lang} ${part}`);
    }
    await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); document.getElementById('lang').click(); });
  }
  await done();
});

test('تفاصيل المشروع تُفتح من رابطها، وتُغلق بـ Escape', opts, async () => {
  const { page, done } = await visit({ hash: '#project=fasl' });
  assert.ok(await page.locator('#sheet').evaluate((d) => d.open));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sheet').evaluate((d) => d.open), false);
  assert.equal(new URL(page.url()).hash, '');
  await done();
});

test('اللوحة: ربط، ثم مشروع جديد بصورة، ثم نشر', opts, async () => {
  const gh = fakeGitHub({ 'content.json': JSON.stringify(json), 'media/fasl/desk.jpg': 'x' });
  const { page, errors, done } = await visit({ hash: `#${WORD}`, gh, init: () => localStorage.setItem('studio-token', 'other-site') });
  const panel = page.locator('.studio');
  await panel.waitFor();

  await panel.getByLabel('المفتاح', { exact: true }).fill('bad');
  await panel.getByRole('button', { name: 'اربط', exact: true }).click();
  await panel.getByText('المفتاح غير صحيح').waitFor();
  await panel.getByLabel('المفتاح', { exact: true }).fill('good');
  await panel.getByRole('button', { name: 'اربط', exact: true }).click();

  await panel.getByRole('button', { name: 'أضف مشروعاً' }).waitFor();
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem('studio-token'), localStorage.getItem('zarbiya-token')]), ['other-site', 'good'], 'مفتاح الموقع الآخر لا يُمس');

  await panel.getByRole('button', { name: 'أضف مشروعاً' }).click();
  await panel.getByLabel('بالعربية').first().fill('مشروع التجربة');
  const pattern = () => panel.locator('.st-motif canvas').evaluate((c) => c.toDataURL());
  const before = await pattern();
  await panel.getByLabel('بالعربية').first().fill('مشروع التجربة الثاني');
  assert.notEqual(await pattern(), before, 'الزخرفة تتبع الاسم');
  await panel.getByLabel('بالعربية').first().fill('مشروع التجربة');
  assert.equal(await pattern(), before);
  await panel.getByLabel('رابط المشروع').fill('example.com');
  await panel.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
  await panel.locator('.st-images li').waitFor();
  await panel.getByRole('button', { name: 'تم', exact: true }).click();
  await page.locator('.project h3', { hasText: 'مشروع التجربة' }).waitFor(); // معاينة فورية
  assert.equal(gh.commits.size, 1, 'لا يُحفظ شيء قبل النشر');

  await panel.getByRole('button', { name: 'انشر' }).click();
  await panel.getByText('نُشر. يراه الزوار').waitFor();
  // الصورة الجديدة لم تصل إلى الموقع بعد، فتبقى معروضة من الجهاز بدل أن تظهر مكسورة
  await panel.getByRole('button', { name: 'أخفه' }).nth(1).click();
  await panel.getByRole('button', { name: 'أظهره' }).click();
  await page.waitForTimeout(100);
  assert.match(await page.locator('.project img').first().getAttribute('src'), /^blob:/);
  const saved = JSON.parse(gh.read('content.json').toString());
  assert.equal(saved.projects[0].title.ar, 'مشروع التجربة');
  assert.equal(saved.projects[0].link, 'https://example.com/');
  assert.ok(gh.read(saved.projects[0].images[0].src).length > 20);
  assert.equal(gh.commits.size, 2);
  assert.ok(await panel.getByRole('button', { name: 'انشر' }).isDisabled());

  // حذف ثم تراجع، ثم حذف ونشر: الصورة تُحذف أيضاً
  const image = saved.projects[0].images[0].src;
  await panel.getByRole('button', { name: 'عدّل' }).first().click();
  await panel.getByRole('button', { name: 'احذف المشروع' }).click();
  await panel.getByRole('button', { name: 'تراجع' }).click();
  assert.equal(await panel.locator('.st-list li').count(), json.projects.length + 1);
  await panel.getByRole('button', { name: 'عدّل' }).first().click();
  await panel.getByRole('button', { name: 'احذف المشروع' }).click();
  await panel.getByRole('button', { name: 'انشر' }).click();
  await panel.getByText('نُشر. يراه الزوار').waitFor();
  assert.ok(!gh.files().has(image));
  assert.deepEqual(errors, []);
  await done();
});
