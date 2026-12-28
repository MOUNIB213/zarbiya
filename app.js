// الصفحة: تعرض المحتوى، وتقيسه للنول، وتربط النسج بالسكرول وخيوط السدى بالماوس.
import { createWeaver } from './weaver.js';
import { weave, paint, swatch } from './loom.js';
import { normalize, pick, contactUrl, contactLabel, CONTACTS, sha256 } from './model.js';

const T = {
  ar: {
    title: 'منيب خالدي', name: 'منيب خالدي', other: 'English', nav: 'أقسام الصفحة', skip: 'إلى الأعمال',
    about: 'عني', work: 'أعمالي', contact: 'تواصل', calm: 'ثبّت الخيوط', lead: 'أبني مواقع وتطبيقات وبوتات تحل مشاكل الناس.',
    see: 'شاهد أعمالي', note: 'لكل مشروع زخرفة تتولد من اسمه.', ask: 'عندك فكرة؟ راسلني.', rise: 'إلى أول الزربية', write: 'راسلني', close: 'إغلاق',
    more: 'تفاصيل المشروع', visit: 'زيارة المشروع', code: 'الكود', knots: 'عقدة', empty: 'ستُنسج الأعمال هنا قريباً.',
    failed: 'تعذّر تحميل الأعمال. تحقّق من اتصالك ثم أعد تحميل الصفحة.',
    telegram: 'تيليجرام', instagram: 'إنستغرام', email: 'البريد', github: 'GitHub',
  },
  en: {
    title: 'Mounib Khaldi', name: 'Mounib Khaldi', other: 'العربية', nav: 'Page sections', skip: 'Skip to work',
    about: 'About', work: 'Work', contact: 'Contact', calm: 'Hold still', lead: 'I build websites, apps and bots that solve people’s problems.',
    see: 'See my work', note: 'Each project has a pattern grown from its name.', ask: 'Have an idea? Message me.', rise: 'Back to top', write: 'Message me', close: 'Close',
    more: 'Project details', visit: 'Visit the project', code: 'Code', knots: 'knots', empty: 'Work will be woven here soon.',
    failed: 'The work could not be loaded. Check your connection, then reload the page.',
    telegram: 'Telegram', instagram: 'Instagram', email: 'Email', github: 'GitHub',
  },
};
const GROUNDS = { services: [4, 1, 3, 0], projects: [1, 0, 4, 3] };

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const plain = (text) => text.replace(/[\u064B-\u0652]/g, ''); // بلا تشكيل
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const odd = (v) => 2 * Math.floor(v / 2) + 1;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const t = (key) => T[lang][key];

const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'data') Object.assign(node.dataset, v); else if (k in node) node[k] = v; else node.setAttribute(k, v);
  }
  node.append(...kids.filter((x) => x != null && x !== false));
  return node;
};

let content = normalize({}), lang = 'ar', rug = null, calm = reduced.matches, dirty = true;
let blocks = [], pics = [], tassels = [], strings = new Float32Array(2), pull = new Float32Array(1);
const size = { w: 0, h: 0, k: 7, cols: 1, rows: 1, end: 1, sea: 0 };
const ptr = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, press: 0, still: 9, live: false };
const again = { from: 0, to: 0, at: 0 }; // إعادة نسج مشروع واحد بعد إضافته

// ---- العرض

const external = { target: '_blank', rel: 'noopener' };
const light = (g) => (g === 0 || g === 4 ? ' light' : '');
const imageSrc = (i) => i.url || i.src;

function renderProjects() {
  const visible = content.projects.filter((p) => !p.hidden);
  $('projects').replaceChildren(...visible.map((p, n) => {
    const [cover] = p.images, ground = GROUNDS.projects[n % 4], name = pick(p.title, 'ar'), href = `#project=${p.id}`;
    return el('article', { className: `project${n % 2 ? ' flip' : ''}${cover?.w < cover?.h ? ' tall' : ''}${light(ground)}`, id: `p-${p.id}`, data: { ground, frieze: 'motif', name } },
      el('h3', { className: 'knit', data: { max: 2, lines: 3 } }, el('a', { href }, pick(p.title, lang))),
      cover ? el('a', { className: 'shot', href, tabIndex: -1, ariaHidden: 'true', style: `--r:${(cover.w / cover.h).toFixed(4)}` },
        el('img', { src: imageSrc(cover), width: cover.w, height: cover.h, alt: pick(cover.alt, lang), decoding: 'async', loading: 'lazy' }))
        : el('div', { className: 'shot medal', data: { name }, ariaHidden: 'true' }),
      el('div', { className: 'text', data: { w: '' } },
        el('p', {}, pick(p.summary, lang)),
        el('p', { className: 'links' },
          el('a', { className: 'btn', href, ariaLabel: `${t('more')}: ${pick(p.title, lang)}` }, t('more')),
          p.link && el('a', { className: 'quiet', href: p.link, ...external }, t('visit')),
          p.code && el('a', { className: 'quiet', href: p.code, ...external }, t('code')))));
  }));
  if (!visible.length) $('projects').append(el('p', { className: 'none', data: { ground: 1, w: '' } }, t('empty')));
}

function contactItems(cls, tassel) {
  return CONTACTS.map((kind, i) => {
    const url = contactUrl(kind, content.contact[kind]);
    return url && el('li', {}, el('a', { className: cls, href: url, ...(kind === 'email' ? {} : external) },
      el('span', {}, el('b', {}, t(kind)), el('bdi', { dir: 'ltr', translate: false }, contactLabel(kind, content.contact[kind]))), tassel && tassel(i)));
  }).filter(Boolean);
}

function skirt(i) { // خيوط الشرّابة
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 116'); svg.setAttribute('aria-hidden', 'true');
  for (let n = 0; n < 17; n++) {
    const path = document.createElementNS(NS, 'path'), x = 60 + (n - 8) * 2.1, out = 60 + (n - 8) * 5.6, y = 104 + ((n * 37 + i * 11) % 11);
    path.setAttribute('d', `M${x} 0C${x} 34 ${out} 40 ${out + ((n * 5) % 4) - 1.5} ${y}`); path.style.opacity = n % 2 ? 1 : .78;
    svg.append(path);
  }
  return svg;
}

function render(next = content) {
  content = normalize(next);
  root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('title');
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll('[data-l]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.l)));
  $('lang').textContent = t('other'); $('lang').lang = lang === 'ar' ? 'en' : 'ar';
  $('name').textContent = t('name');
  $('story').textContent = pick(content.about, lang);
  $('services').replaceChildren(...content.services.map((s, i) => {
    const ground = GROUNDS.services[i % 4];
    return el('li', { className: light(ground).trim(), data: { ground, frieze: i ? 'line' : 'teeth' } },
      el('strong', { className: 'knit', data: { max: 2, lines: 1 } }, pick(s.name, lang)), el('p', { data: { w: '' } }, pick(s.text, lang)));
  }));
  renderProjects();
  $('tassels').replaceChildren(...contactItems('tassel', skirt));
  $('quick-list').replaceChildren(...contactItems('mini'));
  $('problem').hidden = true;
  tassels = [...$('tassels').children].map((li, i) => ({ li, skirt: li.querySelector('svg'), i, a: 0, v: 0, b: 0, u: 0, held: false }));
  for (const s of tassels) for (const [on, held] of [['pointerenter', true], ['pointerleave', false], ['focusin', true], ['focusout', false]]) s.li.firstChild.addEventListener(on, () => { s.held = held; });

  document.querySelectorAll('.knit').forEach((n) => { // كل كلمة وحدة مستقلة، ليُعرف مكانها بالعقدة
    const box = n.querySelector('a') || n, words = box.textContent.split(/\s+/).filter(Boolean);
    box.replaceChildren(...words.flatMap((w, i) => (i ? [' ', el('span', {}, w)] : [el('span', {}, w)])));
  });
  rug?.clearImages();
  pics = [...document.querySelectorAll('.shot > img')].map((img) => ({ img, box: img.parentNode, clear: 0, x: 0, y: 0, top: 0, w: 0, h: 0 }));
  pics.forEach((p) => p.img.addEventListener('load', loadNear, { once: true }));
  layout();
  if (location.hash.startsWith('#project=')) route();
}

// ---- من الصفحة إلى النول: مرة عند كل تغيّر، لا في كل إطار

const ruler = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const FACE = 'Handjet, Plex, sans-serif', UNIT = 17; // وحدة شبكة الخط: 17 صفاً، أي عقدة لكل نقطة فيه
const weight = (m) => (m <= 1 ? 400 : m === 2 ? 480 : 680); // تفصل النقاط عن الحروف بصفّين على الأقل
const bare = (span) => plain(span.textContent); // التشكيل يلتصق بالنقاط في هذا المقاس

/** يختار أكبر مقاس يسع الكلمات بمضاعفات الشبكة، حتى تقع كل نقطة على عقدة. */
function fit(n) {
  const words = [...n.querySelectorAll('span')], lines = n.id === 'name' && size.w <= 820 ? 2 : +n.dataset.lines, room = n.clientWidth / size.k;
  let m = Math.min(+n.dataset.max, Math.max(1, Math.floor(size.h * .42 / size.k / UNIT)));
  for (; m > 1; m--) {
    ruler.font = `${weight(m)} ${UNIT * m}px ${FACE}`;
    const space = ruler.measureText(' ').width, widths = words.map((w) => ruler.measureText(bare(w)).width);
    let used = 1, x = 0;
    for (const w of widths) { if (x && x + space + w > room) { used++; x = 0; } x += (x ? space : 0) + w; }
    if (used <= lines && Math.max(0, ...widths) <= room) break;
  }
  if (m === 1) { // كلمة أطول من السطر كله: تصغر وتُكتب نصاً، فالحرف الأصغر من هذا لا يُنسج واضحاً
    ruler.font = `${weight(1)} ${UNIT}px ${FACE}`;
    m = Math.min(1, room / Math.max(1, ...words.map((w) => ruler.measureText(bare(w)).width)));
  }
  n.classList.toggle('printed', m < 1);
  n.style.cssText = `font-size:${UNIT * m * size.k}px;line-height:${Math.round(UNIT * m * 1.16) * size.k}px;font-weight:${weight(m)}`;
  return m;
}

function letter(span, m, dye) { // كلمة واحدة إلى عُقد
  const r = span.getBoundingClientRect(), S = 4, px = UNIT * m, font = `${weight(m)} ${px * S}px ${FACE}`;
  ruler.font = font;
  const box = ruler.measureText(bare(span)), up = box.fontBoundingBoxAscent / S, down = box.fontBoundingBoxDescent / S;
  const pad = 2 * m, w = Math.ceil(box.width / S) + pad * 2, h = Math.ceil(up + down) + 2, base = Math.round(up);
  ruler.canvas.width = w * S; ruler.canvas.height = h * S;
  ruler.font = font; ruler.textAlign = 'left'; ruler.direction = root.dir; ruler.fillText(bare(span), pad * S + 1, base * S); // ربع عقدة: بعض حروف الخط مُزاحة نصف خطوة
  const data = ruler.getImageData(0, 0, w * S, h * S).data, bits = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) sum += data[((y * S + j) * w * S + x * S + i) * 4 + 3];
    bits[y * w + x] = sum > 127 * S * S ? 1 : 0;
  }
  return { x: Math.round(r.left / size.k) - pad, y: Math.round((r.top + scrollY + (r.height - (up + down) * size.k) / 2) / size.k), w, h, bits, dye };
}

function layout() {
  size.w = root.clientWidth; size.h = innerHeight;
  const main = document.querySelector('main').getBoundingClientRect(), phone = main.width <= 820;
  // عدد العُقد ثابت مهما اتسعت الشاشة، فيبقى توزيع الحروف والزخارف كما هو.
  size.cols = odd(size.w / (phone ? Math.min(5.2, main.width / 97) : clamp(main.width / 255, 4, 8))); size.k = size.w / size.cols;
  const { k, cols } = size, border = phone ? 7 : 11, n = phone ? 9 : 15;
  root.style.setProperty('--k', `${k}px`); root.style.setProperty('--pad', border + (phone ? 2 : 7)); root.style.setProperty('--frieze', 2 * n + 12);
  const sizes = [...document.querySelectorAll('.knit')].map((e) => [e, fit(e)]);

  const y0 = scrollY, rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + y0, w: r.width, h: r.height }; };
  const knots = (r, more = 0) => ({ x0: Math.floor(r.x / k) - more, y0: Math.floor(r.y / k) - more, x1: Math.ceil((r.x + r.w) / k) + more, y1: Math.ceil((r.y + r.h) / k) + more });
  const ground = (e) => +e.closest('[data-ground]').dataset.ground, dye = (g) => (g === 0 || g === 4 ? 5 : 0);
  const sea = rect($('fringe')); size.sea = sea.y; size.end = Math.round(sea.y / k); size.rows = Math.ceil(size.end) + 2;

  const bands = [...document.querySelectorAll('[data-ground]')].map((e) => {
    const r = rect(e); e.band = { from: Math.round(r.y / k), to: Math.round((r.y + r.h) / k), ground: +e.dataset.ground, frieze: e.dataset.frieze || '', name: e.dataset.name, n };
    return e.band;
  });
  const medals = [...document.querySelectorAll('.medal')].map((e) => { const r = rect(e), m = Math.max(4, Math.floor(Math.min(r.w, r.h) / k / 2) - 1); return { name: e.dataset.name, n: Math.min(m, 34), cx: (r.x + r.w / 2) / k, cy: (r.y + r.h / 2) / k, ground: ground(e) }; });
  for (const p of pics) { const r = rect(p.box); Object.assign(p, { x: r.x, y: r.y, top: r.y, w: r.w, h: r.h, ground: ground(p.box) }); }
  const texts = [...document.querySelectorAll('[data-w], .printed')];
  blocks = texts.map((e) => { const r = rect(e); e.style.clipPath = ''; return { e, top: r.y, h: r.h, seen: false, band: e.closest('[data-ground]').band }; });
  const letters = sizes.filter(([, m]) => m >= 1).flatMap(([e, m]) => [...e.querySelectorAll('span')].map((s) => letter(s, m, dye(ground(e)))));
  const map = weave({ cols, rows: size.rows, border, bands, medals, frames: pics.map((p) => ({ ...knots(p), ground: p.ground })), quiet: texts.map((e) => knots(rect(e), 2)), letters });

  if (rug) { rug.setMap(map, cols, size.rows, k); $('flat').width = 1; } else { paint($('flat'), map, cols, size.rows); $('flat').style.height = `${size.rows * k}px`; }
  if (pull.length !== cols) { strings = new Float32Array(cols * 2); pull = new Float32Array(cols); }
  for (const s of tassels) { const r = s.li.getBoundingClientRect(); s.x = r.left + r.width / 2; }
  size.doc = root.scrollHeight; dirty = true;
  loadNear();
}

function loadNear() {
  if (!rug) return;
  for (const p of pics) {
    if (rug.has(p.img) || !p.img.complete || !p.img.naturalWidth || Math.abs(p.top + p.h / 2 - scrollY - size.h / 2) > size.h * 1.7 + p.h / 2) continue;
    try { rug.addImage(p.img); p.box.classList.add('woven'); dirty = true; } catch { /* تبقى الصورة العادية ظاهرة */ }
  }
}

// ---- الحركة

let past = 0, lastY = 0, speed = 0, lean = 0, time = 10, woven = 0, started = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min((now - past) / 1000, .1); past = now;
  if (document.hidden || $('sheet').open) return;
  const y = scrollY, dy = y - lastY; lastY = y;
  if (calm && !dirty && !dy) return;
  const forced = dirty; dirty = false;
  const dt = calm ? 0 : raw, ease = (rate) => 1 - Math.exp(-rate * raw);
  time += dt; started += raw;
  speed += (clamp(raw ? dy / raw : 0, -4000, 4000) - speed) * ease(9);
  lean += (clamp(-speed / 1500, -.75, .75) - lean) * ease(6); // الوبرة تميل عكس السكرول ثم تعود

  const px = ptr.x;
  ptr.x += (ptr.tx - ptr.x) * ease(16); ptr.y += (ptr.ty - ptr.y) * ease(16);
  ptr.vx = raw ? (ptr.x - px) / raw : 0;
  ptr.still += raw; ptr.press += ((ptr.still < .6 && !calm ? 1 : 0) - ptr.press) * ease(5);

  // النسج يتبع السكرول، وما نُسج لا ينحلّ.
  const target = Math.min((y + size.h * .82) / size.k, size.end + 9);
  if (calm || !rug) woven = size.end + 9;
  else if (target > woven) woven = Math.min(target, woven + ((target - woven) * (started < 2.6 ? 1.7 : 3 + (target - woven) / 60) + 5) * raw);
  const cut = clamp((woven - size.end - 2) / 6);
  let redo = 1e6;
  if (again.at) { redo = again.from + (again.to - again.from + 12) * ((again.at += raw) / 2.8); if (redo > again.to + 12) { again.at = 0; redo = 1e6; } }

  root.classList.toggle('done', cut > .6);
  if (y < size.h * .12 || dy < -1) root.classList.remove('diving'); else if (dy > 1) root.classList.add('diving');
  root.classList.toggle('off', y > size.h * .3);
  $('rise').hidden = y < size.h * .6;
  $('count').textContent = `${new Intl.NumberFormat(lang === 'ar' ? 'fr' : 'en').format(Math.round(Math.min(woven, size.end) * size.cols))} ${t('knots')}`;
  $('quick').classList.toggle('away', y + size.h > size.sea + size.h * .25); // وسائل التواصل نفسها ظاهرة هناك

  for (const b of blocks) { // النص يظهر مع الصف الذي نُسج تحته
    const line = (b.band.from >= again.from && again.at && b.band.from < again.to ? Math.min(woven, redo) : woven) - 5;
    const show = line * size.k - b.top;
    if (show >= b.h + 8) { if (!b.seen) { b.seen = true; b.e.style.clipPath = ''; } continue; }
    b.seen = false; b.e.style.clipPath = `inset(-12px -12px ${Math.min(b.h, b.h - show).toFixed(1)}px)`;
  }
  pluck(dt); swing(raw, y);

  if (!rug) return;
  const list = [];
  let moving = forced || dy || again.at || Math.abs(lean) > .002 || ptr.press > .01 || Math.hypot(ptr.tx - ptr.x, ptr.ty - ptr.y) > .3 || y + size.h > Math.min(woven, size.end) * size.k - 60;
  for (const p of pics) {
    if (p.top - y > size.h + 40 || p.top + p.h - y < -40) continue;
    const want = calm || p.box.matches(':hover') ? 1 : 0; if (Math.abs(want - p.clear) > .01) moving = true;
    p.clear += (want - p.clear) * (calm ? 1 : ease(5));
    list.push(p);
  }
  if (!moving) return; // كل ما في الشاشة منسوج وساكن، فلا داعي للرسم
  rug.frame({ time, dt, scroll: y, w: woven, end: size.end, cut, lean, win: [again.at ? again.from : -1, again.at ? again.to : -1, redo], ptr, strings, pics: list });
}

// خيوط السدى أوتار: يزيحها الماوس، ثم تهتز حتى تسكن.
function pluck(dt) {
  if (!dt) return;
  const step = Math.min(dt, 1 / 30) / 2, kick = speed * .0016;
  for (let i = 0; i < pull.length; i++) {
    let a = strings[i * 2], v = pull[i] + kick * (i % 2 ? 1 : -1);
    for (let s = 0; s < 2; s++) { v += (-a * 760 - v * 3.4) * step; a += v * step; }
    strings[i * 2] = clamp(a, -size.k * 2.8, size.k * 2.8); pull[i] = v;
  }
}
function touchStrings(x0, x1, y) {
  const a = Math.floor(Math.min(x0, x1) / size.k), b = Math.floor(Math.max(x0, x1) / size.k), way = Math.sign(x1 - x0) || 1;
  for (let i = Math.max(0, a); i <= Math.min(size.cols - 1, b); i++) { strings[i * 2] = way * size.k * 2.4; strings[i * 2 + 1] = y; pull[i] = 0; }
}

// الشرّابات: بندولات معلّقة في آخر الزربية.
function swing(dt, y) {
  if (y + size.h < size.sea - 60 || !tassels.length) return;
  const step = Math.min(dt, 1 / 30);
  for (const s of tassels) {
    if (calm) { s.a = s.b = 0; } else {
      const near = Math.exp(-((s.x - ptr.x) ** 2) / 26000) * (ptr.ty + y > size.sea ? 1 : 0);
      s.v += (-s.a * 15 - s.v * (s.held ? 9 : 1.5) + (s.held ? 0 : ptr.vx * near * .0052 - speed * .0007 * (s.i % 2 ? 1 : -1) + Math.sin(time * .9 + s.i * 1.7) * .16)) * step;
      s.a = clamp(s.a + s.v * step, -.3, .3);
      s.u += ((s.a - s.b) * 60 - s.u * 5) * step; s.b += s.u * step;
    }
    s.li.style.transform = `rotate(${(-s.a).toFixed(4)}rad)`; s.skirt.style.transform = `rotate(${((s.a - s.b) * 1.6).toFixed(4)}rad)`;
  }
}

/** يعيد نسج مشروع أمامك، من أول صف فيه إلى آخره. */
function reweave(id) {
  const box = $(`p-${id}`); if (!box) return;
  box.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  if (calm || !rug) return;
  woven = Math.max(woven, box.band.to + 12); again.from = box.band.from; again.to = box.band.to; again.at = .001;
}

// ---- تفاصيل المشروع

let opener = null;
function openSheet(p) {
  const sheet = $('sheet');
  sheet.replaceChildren(
    swatch(el('canvas', { className: 'swatch', ariaHidden: 'true' }), pick(p.title, 'ar'), 1, odd(Math.max(80, innerWidth / 5)), 9),
    el('div', { className: 'sheet-in' },
      el('header', {}, el('h2', { id: 'sheet-title' }, plain(pick(p.title, lang))), el('button', { type: 'button', className: 'btn', onclick: () => sheet.close(), autofocus: true }, t('close'))),
      el('div', { className: 'sheet-text' },
        el('p', { className: 'big' }, pick(p.summary, lang)),
        ...pick(p.body, lang).split(/\n{2,}/).filter(Boolean).map((x) => el('p', {}, x)),
        p.tags.length > 0 && el('ul', { className: 'tags' }, ...p.tags.map((x) => el('li', {}, el('bdi', {}, x)))),
        (p.link || p.code) && el('p', { className: 'links' },
          p.link && el('a', { className: 'btn', href: p.link, ...external }, t('visit')),
          p.code && el('a', { className: p.link ? 'quiet' : 'btn', href: p.code, ...external }, t('code')))),
      el('div', { className: 'gallery' }, ...p.images.map((i) => el('img', { className: i.w < i.h ? 'tall' : '', src: imageSrc(i), width: i.w, height: i.h, alt: pick(i.alt, lang), decoding: 'async', loading: 'lazy' })))));
  if (!sheet.open) { opener = document.activeElement; sheet.showModal(); }
  sheet.scrollTop = 0;
}
$('sheet').addEventListener('close', () => {
  if (location.hash.startsWith('#project=')) history.replaceState(null, '', location.pathname + location.search);
  opener?.focus?.({ preventScroll: true }); dirty = true;
});

async function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  const project = hash.startsWith('project=') && content.projects.find((p) => p.id === hash.slice(8) && !p.hidden);
  if (project) return openSheet(project);
  if ($('sheet').open) $('sheet').close();
  // الرابط الخفي: لا يوجد هنا إلا بصمته، فلا يُعرف من قراءة الكود.
  if (hash.length >= 10 && content.door && globalThis.crypto?.subtle && await sha256(hash) === content.door) {
    const { openStudio } = await import('./studio.js');
    openStudio({ get content() { return content; }, render, reweave });
  }
}

// ---- الأحداث

function setLang(next) {
  lang = next === 'en' ? 'en' : 'ar';
  try { localStorage.setItem('lang', lang); } catch { /* وضع التصفح الخاص */ }
  const p = scrollY / Math.max(1, size.doc - size.h);
  render(); scrollTo({ top: p * (size.doc - size.h), behavior: 'instant' }); lastY = scrollY;
}
function setCalm(on) { calm = on; $('calm').setAttribute('aria-pressed', on); root.classList.toggle('calm', on); strings.fill(0); pull.fill(0); dirty = true; }

$('lang').addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar'));
$('calm').addEventListener('click', () => setCalm(!calm));
reduced.addEventListener('change', () => setCalm(reduced.matches));
$('rise').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); history.replaceState(null, '', location.pathname + location.search); });

const quick = (open) => { $('quick-list').hidden = !open; $('quick-open').setAttribute('aria-expanded', open); };
$('quick-open').addEventListener('click', () => quick($('quick-list').hidden));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('quick-list').hidden) { quick(false); $('quick-open').focus(); } });
addEventListener('pointerdown', (e) => {
  if (!$('quick').contains(e.target)) quick(false);
  if (calm || !rug) return;
  const y = e.clientY + scrollY;
  if (y > woven * size.k) touchStrings(e.clientX - 30, e.clientX + 30, y); else { rug.brush(e.clientX, y, e.clientX, y, 9); dirty = true; }
}, { passive: true });
addEventListener('pointermove', (e) => {
  const x0 = ptr.live ? ptr.tx : e.clientX, y0 = ptr.live ? ptr.ty : e.clientY;
  ptr.tx = e.clientX; ptr.ty = e.clientY; ptr.live = true; ptr.still = 0;
  if (calm || !rug) return;
  if (e.clientY + scrollY > woven * size.k) { if (x0 !== e.clientX) touchStrings(x0, e.clientX, e.clientY + scrollY); } else rug.brush(x0, y0 + scrollY, e.clientX, e.clientY + scrollY);
}, { passive: true });
addEventListener('hashchange', route);

let waiting = 0;
const remeasure = () => { // خط يصل متأخراً أو شاشة تدور: يُعاد القياس مرة واحدة بعد أن تهدأ
  clearTimeout(waiting);
  waiting = setTimeout(() => { if (root.clientWidth !== size.w || Math.abs($('fringe').offsetTop + $('fringe').parentNode.offsetTop - size.sea) > 1) { rug?.resize(); layout(); } }, 120);
};
addEventListener('resize', () => { size.h = innerHeight; dirty = true; remeasure(); });
new ResizeObserver(remeasure).observe(document.querySelector('main'));
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; setTimeout(() => { ticking = false; loadNear(); }, 100); } }, { passive: true });

// ---- البداية

function dry() { rug = null; root.classList.remove('gl'); document.querySelectorAll('.woven').forEach((n) => n.classList.remove('woven')); }

try { lang = (new URLSearchParams(location.search).get('lang') || localStorage.getItem('lang')) === 'en' ? 'en' : 'ar'; } catch { /* العربية */ }
setCalm(calm);
ptr.x = ptr.tx = innerWidth * .5; ptr.y = ptr.ty = innerHeight * .4;
const [loaded] = await Promise.all([
  fetch('content.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  Promise.race([Promise.all([700, 900].map((w) => document.fonts.load(`${w} 100px Handjet`, 'منيب Mo'))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]),
]);
root.classList.add('gl'); // قبل الإنشاء، لأن اللوحة المخفية مقاسها صفر
rug = createWeaver($('rug'), { onLost: () => { dry(); layout(); } });
if (!rug) dry();
render(loaded || {});
if (!loaded) { $('projects').replaceChildren(); $('problem').hidden = false; $('problem').textContent = t('failed'); layout(); }
if (scrollY > 0) woven = (scrollY + size.h * .5) / size.k; // عودة إلى منتصف الصفحة: لا يُعاد نسج ما فوقها
past = performance.now(); lastY = scrollY;
requestAnimationFrame(frame);
document.fonts.ready.then(layout);
root.classList.add('ready');
route();
