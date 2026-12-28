import test from 'node:test';
import assert from 'node:assert/strict';
import { createRepo } from '../github.js';
import { fakeGitHub } from './fake-github.js';

const setup = (token = 'good') => {
  const gh = fakeGitHub({ 'content.json': '{"about":{"ar":"مرحبا"}}', 'index.html': 'x', 'media/a/1.jpg': 'old' });
  return { gh, repo: createRepo({ token, owner: 'o', repo: 'r', branch: 'main', fetch: gh.fetch }) };
};
const code = (c) => (e) => e.code === c;

test('يقرأ المحتوى العربي كما هو', async () => {
  const { content } = await setup().repo.load();
  assert.equal(content.about.ar, 'مرحبا');
});

test('النشر إيداع واحد: يضيف ويحذف، ولا يمس بقية الملفات', async () => {
  const { gh, repo } = setup();
  const { sha } = await repo.load(), before = gh.commits.size;
  await repo.publish({ json: '{"x":"جديد"}', base: sha, files: [{ path: 'media/b/2.webp', blob: new Blob(['صورة']) }], unused: ['media/a/1.jpg', 'media/ghost.jpg', 'index.html'], message: 'm' });
  assert.equal(gh.commits.size, before + 1);
  assert.equal(gh.read('content.json').toString(), '{"x":"جديد"}');
  assert.equal(gh.read('media/b/2.webp').toString(), 'صورة');
  assert.ok(!gh.files().has('media/a/1.jpg'));
  assert.ok(gh.files().has('index.html'), 'لا يُحذف شيء خارج media/');
});

test('لا يمحو تعديلاً نُشر من جهاز آخر', async () => {
  const { gh, repo } = setup();
  const { sha } = await repo.load();
  await repo.publish({ json: '{"n":1}', base: sha, message: 'm' });
  await assert.rejects(repo.publish({ json: '{"n":2}', base: sha, message: 'm' }), code('conflict'));
  assert.equal(gh.read('content.json').toString(), '{"n":1}');
});

test('المفتاح الخاطئ، ومفتاح القراءة فقط، وانقطاع الشبكة: لكل منها سبب واضح', async () => {
  await assert.rejects(setup('nope').repo.check(), code('token'));
  await assert.rejects(setup('readonly').repo.check(), code('access'));
  await assert.rejects(createRepo({ token: 'x', owner: 'o', repo: 'r', branch: 'main', fetch: () => Promise.reject(new TypeError()) }).check(), code('offline'));
  await setup().repo.check();
});
