// شكل المحتوى وقواعده. يستعمله الموقع والداشبورد والاختبارات معاً.

export const OWNER = 'MOUNIB213', REPO = 'zarbiya', BRANCH = 'main';
export const CONTACTS = ['telegram', 'instagram', 'email', 'github'];

const str = (v, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const pair = (v, max) => ({ ar: str(v?.ar, max), en: str(v?.en, max) });

/** يقبل الروابط الآمنة وحدها، ويعيد "" لغيرها (مثل ‎javascript:‎). */
export function safeUrl(value) {
  const s = str(value, 600);
  if (!s) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch { return ''; }
}

/** صور المشاريع ملفات داخل media/ فقط. */
export const safeImage = (src) => (/^media\/[\w./-]+\.(jpe?g|png|webp)$/i.test(src) && !src.includes('..') ? src : '');

export function contactUrl(kind, value) {
  const s = str(value, 200);
  if (!s) return '';
  if (kind === 'email') return /^[^\s@/?&]+@[^\s@/?&]+\.[^\s@/?&]+$/.test(s) ? `mailto:${s}` : '';
  const base = { telegram: 'https://t.me/', instagram: 'https://instagram.com/', github: 'https://github.com/' }[kind];
  const handle = s.replace(/^https?:\/\/[^/]+\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return base && /^[\w.-]+$/.test(handle) ? base + handle : '';
}

export function contactLabel(kind, value) {
  const url = contactUrl(kind, value);
  if (!url) return '';
  return kind === 'email' ? url.slice(7) : '@' + url.split('/').pop();
}

export function slugify(title, taken = []) {
  const base = str(title, 60).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** يرتّب أي محتوى قديم أو ناقص في الشكل الذي يعتمد عليه الموقع. */
export function normalize(raw) {
  const taken = [];
  const projects = (Array.isArray(raw?.projects) ? raw.projects : []).map((p) => {
    const id = slugify(p?.id || p?.title?.en || p?.title?.ar, taken);
    taken.push(id);
    return {
      id,
      title: pair(p?.title, 80), summary: pair(p?.summary, 240), body: pair(p?.body),
      tags: (Array.isArray(p?.tags) ? p.tags : []).map((t) => str(t, 30)).filter(Boolean).slice(0, 12),
      link: safeUrl(p?.link), code: safeUrl(p?.code), hidden: p?.hidden === true,
      images: (Array.isArray(p?.images) ? p.images : []).filter((i) => i?.blob || safeImage(i?.src)).map((i) => ({
        src: i.src, w: +i.w || 1600, h: +i.h || 1000, alt: pair(i.alt, 200), ...(i.blob && { blob: i.blob }), ...(/^blob:/.test(i.url) && { url: i.url }),
      })),
    };
  });
  return {
    door: /^[0-9a-f]{64}$/.test(raw?.door) ? raw.door : '',
    about: pair(raw?.about, 1200),
    services: (Array.isArray(raw?.services) ? raw.services : []).map((s) => ({ name: pair(s?.name, 40), text: pair(s?.text, 240) })),
    contact: Object.fromEntries(CONTACTS.map((k) => [k, str(raw?.contact?.[k], 200)])),
    projects,
  };
}

/** ما يُكتب في content.json: بلا صور معلّقة ولا روابط مؤقتة. */
export function serialize(content) {
  const clean = normalize(content);
  clean.projects.forEach((p) => p.images.forEach((i) => { delete i.blob; delete i.url; }));
  return JSON.stringify(clean, null, 2) + '\n';
}

export async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** نص باللغة المطلوبة، وبالأخرى إن لم يُكتب بها. */
export const pick = (v, lang) => v?.[lang] || v?.[lang === 'ar' ? 'en' : 'ar'] || '';
