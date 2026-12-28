import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { normalize, serialize, safeUrl, safeImage, contactUrl, contactLabel, slugify, pick } from '../model.js';

test('الروابط الخطيرة تُرفض، والرابط بلا https يُكمَّل', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,x'), '');
  assert.equal(safeUrl('example.com/a'), 'https://example.com/a');
  assert.equal(safeUrl('  '), '');
});

test('الصور من media/ فقط', () => {
  assert.equal(safeImage('media/fasl/desk.jpg'), 'media/fasl/desk.jpg');
  for (const bad of ['media/../x.jpg', 'https://x.com/a.jpg', 'media/a.svg', '/media/a.jpg']) assert.equal(safeImage(bad), '');
});

test('التواصل يقبل الاسم أو الرابط، ويرفض ما يحقن البريد', () => {
  assert.equal(contactUrl('telegram', '@mounibkhaldi'), 'https://t.me/mounibkhaldi');
  assert.equal(contactUrl('instagram', 'https://instagram.com/mounib_kh4ldi/?hl=ar'), 'https://instagram.com/mounib_kh4ldi');
  assert.equal(contactUrl('email', 'a@b.co'), 'mailto:a@b.co');
  assert.equal(contactUrl('email', 'a@b.co?bcc=x@y.z'), '');
  assert.equal(contactLabel('telegram', 'mounibkhaldi'), '@mounibkhaldi');
  assert.equal(contactUrl('github', ''), '');
});

test('المعرّفات فريدة حتى للأسماء العربية', () => {
  assert.equal(slugify('الكهف'), 'project');
  assert.equal(slugify('الكهف', ['project']), 'project-2');
  const ids = normalize({ projects: [{ id: 'a' }, { id: 'a' }, { title: { ar: 'س' } }] }).projects.map((p) => p.id);
  assert.deepEqual(ids, ['a', 'a-2', 'project']);
});

test('المحتوى التالف لا يكسر الموقع', () => {
  for (const bad of [null, 5, { projects: 'x' }, { projects: [null, { images: [null, {}] }] }]) assert.ok(normalize(bad).projects);
});

test('الملف المنشور بلا روابط مؤقتة، واللغة الناقصة تُعوَّض', () => {
  const out = serialize({ projects: [{ title: { ar: 'س' }, images: [{ src: 'media/a/b.webp', blob: {}, url: 'blob:x' }] }] });
  assert.ok(!out.includes('blob'));
  assert.equal(pick({ ar: 'س', en: '' }, 'en'), 'س');
});

test('content.json سليم، وكل صورة فيه موجودة', async () => {
  const text = await readFile(new URL('../content.json', import.meta.url), 'utf8');
  const content = normalize(JSON.parse(text));
  assert.equal(content.door.length, 64);
  for (const i of content.projects.flatMap((p) => p.images)) await access(new URL(`../${i.src}`, import.meta.url));
});
