// الداشبورد. لا يُحمَّل إلا بعد فتح الرابط الخفي، ولا ينشر إلا بمفتاح GitHub محفوظ في هذا الجهاز.
import { OWNER, REPO, BRANCH, CONTACTS, normalize, serialize, slugify, safeUrl, contactUrl, sha256, pick } from './model.js';
import { createRepo } from './github.js';
import { swatch } from './loom.js';

const KEY = `${REPO}-token`; // مواقع الحساب نفسه على GitHub Pages تتشارك ذاكرة المتصفح
const NEW_TOKEN = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'zarbiya dashboard', description: 'لوحة موقعي الشخصي', target_name: OWNER, contents: 'write' })}`;
const ERRORS = {
  offline: 'لا يوجد اتصال بالإنترنت. تغييراتك باقية هنا، أعد المحاولة حين يعود.',
  token: 'المفتاح غير صحيح أو انتهت مدته. أنشئ مفتاحاً جديداً ثم اربطه.',
  access: `المفتاح لا يستطيع الكتابة في ${REPO}. اختر هذا المستودع عند إنشاء المفتاح، واجعل Contents على Read and write.`,
  conflict: 'تغيّر المحتوى من جهاز آخر بعد فتح هذه اللوحة. أعد تحميل الصفحة لترى آخر نسخة، ثم أعد تعديلك.',
  limit: 'وصلت إلى حد طلبات GitHub. انتظر بضع دقائق ثم أعد المحاولة.',
  server: 'رفض GitHub العملية. أعد المحاولة بعد قليل.',
};
const NAMES = { telegram: 'تيليجرام', instagram: 'إنستغرام', email: 'البريد', github: 'GitHub' };

const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k in node) node[k] = v; else node.setAttribute(k, v);
  }
  node.append(...kids.flat().filter((k) => k != null && k !== false));
  return node;
};
const button = (label, onclick, className = '') => el('button', { type: 'button', className, onclick }, label);

let site, panel, view, bar, state, publishBtn, repo = null, base = null, draft, published, tab = 'work', open = false, busy = false, preview = 0;

const store = {
  get() { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''; } catch { return ''; } },
  set(token, keep) { try { (keep ? localStorage : sessionStorage).setItem(KEY, token); } catch { /* يبقى لهذه الزيارة */ } },
  clear() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch { /* لا شيء محفوظ */ } },
};
const connect = (token) => createRepo({ token, owner: OWNER, repo: REPO, branch: BRANCH });
const pending = () => draft.projects.some((p) => p.images.some((i) => i.blob)) || serialize(draft) !== published;

function say(text, bad = false) { state.textContent = text; state.classList.toggle('bad', bad); }
function refresh() {
  const p = pending();
  publishBtn.disabled = busy || !p;
  publishBtn.textContent = busy ? 'يُنشر الآن…' : 'انشر';
  return p;
}
/** بعد كل تعديل: يظهر في الموقع خلف اللوحة فوراً، ولا يراه الزوار قبل النشر. */
function changed(wait = 350) {
  clearTimeout(preview);
  preview = setTimeout(() => site.render(draft), wait);
  say(refresh() ? 'تغييرات لم تُنشر بعد' : '');
}

export async function openStudio(api) {
  if (open) return;
  open = true; site = api;
  const css = el('link', { rel: 'stylesheet', href: 'studio.css' });
  const styled = new Promise((r) => { css.onload = css.onerror = r; });
  document.head.append(css);
  draft = normalize(structuredClone(api.content)); published = serialize(draft);

  view = el('div', { className: 'st-view' });
  state = el('p', { role: 'status' });
  publishBtn = button('انشر', publish, 'st-main');
  bar = el('footer', { hidden: true }, state, publishBtn);
  const fold = button('أخفِ اللوحة', () => {
    const f = panel.classList.toggle('folded');
    fold.textContent = f ? 'أظهر اللوحة' : 'أخفِ اللوحة'; fold.setAttribute('aria-expanded', !f);
    dispatchEvent(new Event('resize')); // يُعاد قياس الموقع على العرض الجديد
  });
  fold.setAttribute('aria-expanded', 'true');
  panel = el('aside', { className: 'studio', lang: 'ar', dir: 'rtl', ariaLabel: 'لوحة التحكم' }, el('header', {}, el('strong', {}, 'لوحة التحكم'), fold), view, bar);
  await styled;
  document.body.append(panel); dispatchEvent(new Event('resize'));
  addEventListener('beforeunload', (e) => { if (pending()) e.preventDefault(); });

  const token = store.get();
  if (token) await start(token); else showConnect();
}

// ---- الربط

async function start(token) {
  view.replaceChildren(el('p', { className: 'st-note' }, 'يُحمَّل آخر محتوى…'));
  try {
    const r = connect(token);
    const { content, sha } = await r.load();
    repo = r; base = sha; draft = normalize(content); published = serialize(draft);
    site.render(draft); showTabs(); say('');
  } catch (e) {
    if (e.code === 'token' || e.code === 'access') store.clear();
    showConnect(ERRORS[e.code] || ERRORS.server);
  }
}

function showConnect(problem = '') {
  bar.hidden = true;
  const input = el('input', { type: 'password', id: 'st-token', name: 'token', autocomplete: 'off', spellcheck: false, required: true, dir: 'ltr' });
  const keep = el('input', { type: 'checkbox', checked: true });
  const note = el('p', { className: 'st-error', role: 'alert' }, problem);
  const go = el('button', { className: 'st-main' }, 'اربط');
  view.replaceChildren(
    el('h2', {}, 'اربط اللوحة بمستودعك'),
    el('p', {}, 'تُحفظ أعمالك في مستودع الموقع على GitHub. تحتاج مفتاحاً مرة واحدة لكل جهاز.'),
    el('ol', {},
      el('li', {}, 'افتح ', el('a', { href: NEW_TOKEN, target: '_blank', rel: 'noopener' }, 'صفحة إنشاء المفتاح'), '.'),
      el('li', {}, 'في Repository access اختر Only select repositories ثم ', el('bdi', {}, REPO), '.'),
      el('li', {}, 'في Permissions أضف Contents واجعلها Read and write.'),
      el('li', {}, 'اضغط Generate token، وانسخ المفتاح إلى هنا.')),
    el('form', { onsubmit: async (e) => {
      e.preventDefault(); note.textContent = ''; go.disabled = true; go.textContent = 'يُفحص المفتاح…';
      const token = input.value.trim();
      try { await connect(token).check(); store.set(token, keep.checked); await start(token); }
      catch (x) { note.textContent = ERRORS[x.code] || ERRORS.server; go.disabled = false; go.textContent = 'اربط'; input.focus(); }
    } },
    el('label', { htmlFor: 'st-token' }, 'المفتاح'), input,
    el('label', { className: 'st-check' }, keep, 'تذكّر المفتاح على هذا الجهاز'),
    note, go),
    el('p', { className: 'st-note' }, 'تريد أن ترى اللوحة أولاً؟ ', button('جرّبها دون ربط', () => { showTabs(); say('وضع التجربة: لن يُنشر شيء.'); }, 'st-link')));
  input.focus({ preventScroll: true });
}

// ---- الأقسام

function showTabs(next = tab) {
  tab = next; bar.hidden = false;
  const tabs = { work: 'الأعمال', about: 'عني والتواصل', settings: 'الإعدادات' };
  view.replaceChildren(
    el('nav', { ariaLabel: 'أقسام اللوحة' }, Object.entries(tabs).map(([k, label]) => {
      const b = button(label, () => showTabs(k)); if (k === tab) b.setAttribute('aria-current', 'page'); return b;
    })),
    ...({ work: listView, about: aboutView, settings: settingsView })[tab]());
  view.scrollTop = 0; refresh();
}

const title = (p) => p.title.ar || p.title.en || 'مشروع بلا اسم';
const thumb = (p) => (p.images[0] ? el('img', { src: p.images[0].url || p.images[0].src, alt: '', width: 84, height: 56 }) : el('span', { className: 'st-blank' }));

function move(list, i, by) { const [x] = list.splice(i, 1); list.splice(i + by, 0, x); }

function listView() {
  const again = (focus) => { changed(0); showTabs('work'); if (focus) view.querySelector(focus)?.focus(); };
  const arrows = (i) => ['↑', '↓'].map((sign, d) => {
    const by = d ? 1 : -1, b = button(sign, () => { move(draft.projects, i, by); again(`li:nth-child(${i + by + 1}) button:nth-of-type(${d + 1})`); });
    b.ariaLabel = `${d ? 'أنزل' : 'ارفع'} ${title(draft.projects[i])}`; b.disabled = i + by < 0 || i + by >= draft.projects.length; return b;
  });
  return [
    button('أضف مشروعاً', () => {
      const p = normalize({ projects: [{}] }).projects[0];
      p.id = ''; p.hidden = false; draft.projects.unshift(p); edit(0, true);
    }, 'st-main st-wide'),
    draft.projects.length
      ? el('ul', { className: 'st-list' }, draft.projects.map((p, i) => el('li', { className: p.hidden ? 'off' : '' },
        thumb(p),
        el('div', {}, el('b', {}, title(p)), p.hidden && el('small', {}, 'مخفي من الصفحة')),
        el('p', {}, ...arrows(i), button(p.hidden ? 'أظهره' : 'أخفه', () => { p.hidden = !p.hidden; again(); }), button('عدّل', () => edit(i))))))
      : el('p', { className: 'st-note' }, 'لا مشاريع بعد. أضف أول مشروع ليظهر في قسم الأعمال.'),
  ];
}

// ---- الحقول

let ids = 0;
function field(label, value, set, { area, hint, dir, type = 'text', check, max } = {}) {
  const id = `st-${++ids}`, bad = el('small', { className: 'st-error', id: `${id}-e` });
  const input = el(area ? 'textarea' : 'input', { id, name: id, value, ...(area ? { rows: area } : { type }), dir, maxLength: max || 4000, autocomplete: 'off' });
  input.setAttribute('aria-describedby', `${id}-e`);
  input.addEventListener('input', () => { set(input.value); if (bad.textContent) bad.textContent = ''; changed(); });
  if (check) input.addEventListener('change', () => { bad.textContent = input.value.trim() && !check(input.value) ? 'الرابط أو الاسم غير صحيح، ولن يظهر في الموقع.' : ''; });
  return el('div', { className: 'st-field' }, el('label', { htmlFor: id }, label), hint && el('small', {}, hint), input, bad);
}
const both = (label, value, opts) => el('fieldset', {}, el('legend', {}, label),
  field('بالعربية', value.ar, (v) => { value.ar = v; }, { ...opts, dir: 'rtl' }),
  field('بالإنجليزية، اختياري', value.en, (v) => { value.en = v; }, { ...opts, dir: 'ltr' }));

// ---- المشروع

function edit(i, fresh = false) {
  const p = draft.projects[i];
  const back = () => {
    if (!title(p) || title(p) === 'مشروع بلا اسم') {
      if (fresh && !p.images.length && !p.summary.ar) draft.projects.splice(i, 1);
    }
    changed(0); showTabs('work');
    if (fresh && draft.projects.includes(p)) setTimeout(() => site.reweave(p.id), 60); // يُنسج أمامك بعد عرضه
  };
  if (!p.id) p.id = slugify('project', draft.projects.map((x) => x.id));
  const remove = () => {
    draft.projects.splice(i, 1); changed(0); showTabs('work');
    say(`حُذف ${title(p)}. `); state.append(button('تراجع', () => { draft.projects.splice(i, 0, p); changed(0); showTabs('work'); }, 'st-link'));
  };
  view.replaceChildren(
    button('رجوع إلى الأعمال', back, 'st-link'),
    el('h2', {}, fresh ? 'مشروع جديد' : title(p)),
    imagesEditor(p),
    both('اسم المشروع', p.title, { max: 80 }), pattern(p),
    both('وصف في سطر أو سطرين', p.summary, { area: 3, max: 240 }),
    both('الشرح الكامل', p.body, { area: 7, hint: 'اترك سطراً فارغاً بين الفقرات.' }),
    field('رابط المشروع', p.link, (v) => { p.link = v; }, { dir: 'ltr', type: 'url', check: safeUrl, hint: 'اختياري. يظهر زر «زيارة المشروع».' }),
    field('رابط الكود', p.code, (v) => { p.code = v; }, { dir: 'ltr', type: 'url', check: safeUrl, hint: 'اختياري. يظهر زر «الكود».' }),
    field('الأدوات', p.tags.join('، '), (v) => { p.tags = v.split(/[,،]/).map((x) => x.trim()).filter(Boolean); }, { hint: 'افصل بينها بفاصلة، مثل: Flutter، Firebase' }),
    el('p', { className: 'st-row' }, button('تم', back, 'st-main'), button('احذف المشروع', remove, 'st-danger')));
  view.scrollTop = 0;
  if (fresh) view.querySelector('fieldset input')?.focus({ preventScroll: true });
  else document.getElementById(`p-${p.id}`)?.scrollIntoView({ block: 'center' });
}

/** الزخرفة تُحسب من الاسم وحده، فتتغيّر مع كل حرف يُكتب. */
function pattern(p) {
  const canvas = el('canvas', { ariaHidden: 'true' }), box = el('figure', { className: 'st-motif' }, canvas, el('figcaption', {}, 'زخرفة هذا المشروع. تتولد من اسمه العربي، وتتغيّر إذا غيّرته.'));
  const draw = () => { const name = pick(p.title, 'ar').trim(); box.hidden = !name; if (name) swatch(canvas, name, 1, 97, 11); };
  view.addEventListener('input', draw); draw();
  return box;
}

function imagesEditor(p) {
  const box = el('fieldset', { className: 'st-images' }), note = el('p', { className: 'st-error', role: 'alert' });
  const pickFiles = el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: () => { add([...pickFiles.files]); pickFiles.value = ''; } });
  const drop = el('label', { className: 'st-drop' }, pickFiles, el('b', {}, 'اختر صوراً'), el('span', {}, 'أو اسحبها إلى هنا. أول صورة هي الغلاف.'));
  const list = el('ul', {});
  const draw = () => list.replaceChildren(...p.images.map((im, i) => {
    const act = (label, name, fn, off) => { const b = button(label, () => { fn(); draw(); changed(0); }); b.ariaLabel = name; b.disabled = !!off; return b; };
    return el('li', {},
      el('img', { src: im.url || im.src, alt: '', width: im.w, height: im.h }),
      el('p', {}, i === 0 && el('small', {}, 'الغلاف'),
        act('→', `قدّم الصورة ${i + 1}`, () => move(p.images, i, -1), i === 0),
        act('←', `أخّر الصورة ${i + 1}`, () => move(p.images, i, 1), i === p.images.length - 1),
        act('احذف', `احذف الصورة ${i + 1}`, () => p.images.splice(i, 1))),
      field(`وصف الصورة ${i + 1}`, im.alt.ar, (v) => { im.alt.ar = v; }, { max: 200, hint: 'لمن لا يرى الصورة.' }));
  }));
  async function add(files) {
    note.textContent = '';
    for (const f of files) {
      try { p.images.push(await shrink(f, p.id)); draw(); changed(0); }
      catch { note.textContent = `تعذّرت قراءة ${f.name}. استعمل صورة JPG أو PNG أو WebP.`; }
    }
  }
  for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const type of ['dragleave', 'drop']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', (e) => add([...e.dataTransfer.files]));
  draw(); box.append(el('legend', {}, 'الصور'), drop, note, list);
  return box;
}

/** يصغّر الصورة قبل رفعها، ويحذف منها بيانات الهاتف مثل مكان التصوير. */
async function shrink(file, id) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), c = el('canvas', { width: w, height: h });
  c.getContext('2d').drawImage(bmp, 0, 0, w, h); bmp.close();
  const encode = (type) => new Promise((r) => { c.toBlob(r, type, .86); });
  let blob = await encode('image/webp');
  if (blob?.type !== 'image/webp') blob = await encode('image/jpeg'); // متصفحات لا تكتب WebP
  const name = (await sha256(`${file.name}${file.size}${file.lastModified}${Math.random()}`)).slice(0, 10);
  return { src: `media/${id}/${name}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, w, h, alt: { ar: '', en: '' }, blob, url: URL.createObjectURL(blob) };
}

// ---- عني، والإعدادات

const aboutView = () => [
  both('نبذة عني', draft.about, { area: 7, max: 1200 }),
  el('fieldset', {}, el('legend', {}, 'التواصل'), el('small', {}, 'اترك الخانة فارغة لإخفائها من الموقع.'),
    ...CONTACTS.map((k) => field(NAMES[k], draft.contact[k], (v) => { draft.contact[k] = v; }, { dir: 'ltr', check: (v) => contactUrl(k, v), max: 200 }))),
];

function settingsView() {
  const link = (w) => `${location.origin}${location.pathname}#${w}`;
  const input = el('input', { id: 'st-door', dir: 'ltr', autocomplete: 'off', spellcheck: false, maxLength: 80 });
  const note = el('p', { role: 'status' });
  return [
    el('fieldset', {}, el('legend', {}, 'الرابط الخفي'),
      el('p', {}, 'اكتب كلمة جديدة لتغيير الرابط الذي يفتح هذه اللوحة. 10 أحرف إنجليزية أو أرقام على الأقل، ويمكن استعمال الشَّرطة.'),
      el('label', { htmlFor: 'st-door' }, 'الكلمة الجديدة'), input,
      el('p', { className: 'st-row' },
        button('غيّر الرابط', async () => {
          const w = input.value.trim();
          if (!/^[A-Za-z0-9-]{10,80}$/.test(w)) { note.textContent = 'الكلمة قصيرة أو فيها رمز غير مسموح.'; input.focus(); return; }
          draft.door = await sha256(w); changed();
          note.replaceChildren('بعد النشر سيكون رابطك: ', el('bdi', { dir: 'ltr' }, link(w)), '. احفظه الآن، فالموقع لا يحتفظ إلا ببصمته.');
        }),
        button('اقترح كلمة', () => { input.value = [...crypto.getRandomValues(new Uint8Array(15))].map((b) => (b % 32).toString(32)).join('').replace(/^(.{5})(.{5})/, '$1-$2-'); input.focus(); })),
      note),
    el('fieldset', {}, el('legend', {}, 'هذا الجهاز'),
      el('p', {}, repo ? 'المفتاح محفوظ هنا. افصل الجهاز إن كان مشتركاً مع غيرك.' : 'الجهاز غير مربوط، فلا يمكن النشر.'),
      button(repo ? 'افصل هذا الجهاز' : 'اربط هذا الجهاز', () => { store.clear(); repo = null; showConnect(); })),
  ];
}

// ---- النشر

async function publish() {
  if (busy || !pending()) return;
  if (!repo) { showConnect('اربط اللوحة بمستودعك لتنشر.'); return; }
  busy = true; refresh(); say('');
  try {
    const next = normalize(draft), images = next.projects.flatMap((p) => p.images), used = new Set(images.map((i) => i.src));
    const before = JSON.parse(published).projects.flatMap((p) => p.images.map((i) => i.src));
    const files = images.filter((i) => i.blob).map((i) => ({ path: i.src, blob: i.blob }));
    const json = serialize(draft);
    const done = await repo.publish({ json, base, files, unused: before.filter((s) => !used.has(s)), message: 'تحديث الأعمال من لوحة التحكم' });
    base = done.sha; published = json;
    // الصور الجديدة تبقى معروضة من الجهاز حتى يكتمل نشر الموقع.
    draft.projects.forEach((p) => p.images.forEach((i) => { delete i.blob; }));
    say('نُشر. يراه الزوار خلال دقيقة أو دقيقتين.');
  } catch (e) { say(ERRORS[e.code] || ERRORS.server, true); }
  busy = false; refresh();
}
