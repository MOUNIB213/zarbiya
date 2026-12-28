// النول: يحوّل الصفحة إلى خريطة عُقد. كل خانة رقم لون، ولا يعرف هذا الملف شيئاً عن الشاشة أو WebGL.

// ألوان الصوف: عاجي ونيلة وبنّي طبيعي.
export const YARN = { wool: 0, indigo: 1, sky: 2, brown: 3, camel: 4, black: 5 };
export const DYES = [[236, 228, 214], [30, 61, 122], [140, 174, 208], [58, 39, 28], [163, 125, 88], [27, 18, 13]];
/** لكل أرضية ثلاثة خيوط تظهر فوقها، ثم لون الحروف. */
export const ON = { 0: [1, 3, 4], 1: [0, 4, 2], 3: [0, 2, 4], 4: [5, 0, 1] };

function seeded(text) {
  let h = 2166136261;
  for (const c of text.normalize('NFC').trim()) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (n) => { // mulberry32
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

/**
 * زخرفة من اسم: معيّنات متداخلة وقرون وأمشاط، متناظرة من الجهات الأربع.
 * الاسم نفسه يعطي الزخرفة نفسها دائماً. الخانات: 0 أرضية، و1 إلى 3 خيوط.
 */
export function motif(name, n) {
  const r = seeded(name || '؟'), N = 2 * n + 1, cells = new Uint8Array(N * N);
  const step = 1 + r(3), tall = r(2), diagonal = r(3) === 0, a = 1 + r(3), b = 1 + (a + r(2)) % 3, c = 6 - a - b;
  const core = Math.max(2, Math.round(n * (.18 + r(3) * .07))), kind = r(4), hook = 1 + r(3), every = 3 + r(2), corner = Math.max(1, Math.round(n * (.12 + r(3) * .06)));
  const rings = [];
  for (let d = n, prev = 0; d > core;) {
    const w = 1 + r(d > n * .55 ? 3 : 2), dye = prev === 0 ? [a, b, c][r(3)] : r(5) < 2 ? 0 : [a, b, c].filter((x) => x !== prev)[r(2)];
    for (let i = 0; i < w && d > core; i++, d--) rings[d] = dye;
    prev = dye;
  }
  if (!rings[n]) rings[n] = a;
  const stair = (v) => Math.floor(v / step) * step;
  const at = (x, y) => {
    if (diagonal && y > x) [x, y] = [y, x];
    const d = tall ? stair(x) + y : x + stair(y);
    if (n - x + (n - y) < corner) return c;
    if (d > n) { // خارج المعيّن: قرون وأمشاط على حافته
      const out = d - n, along = tall ? stair(x) : stair(y);
      if (along % every === 0 && out <= hook && (tall ? x % step === 0 : y % step === 0)) return a;
      return 0;
    }
    if (d > core) return rings[d];
    if (kind === 0) return x === 0 || y === 0 ? a : d === core ? b : 0;
    if (kind === 1) return ((x >> 1) + (y >> 1)) % 2 ? b : a; // مربعات من عقدتين: عقدة واحدة تختلط على العين فتصير رمادية
    if (kind === 2) return d === 0 || d === core ? a : d === core - 1 ? c : 0;
    return x === y ? a : d === core ? b : c;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cells[y * N + x] = at(Math.abs(x - n), Math.abs(y - n));
  return { size: N, cells };
}

// ---- نسج الخريطة

const TEETH = 13; // ارتفاع الشريط المسنّن بين قسمين

/**
 * يملأ خريطة العُقد. في كل خانة رقمان: لون الخيط، ثم هدوء الملمس تحت النص (0 إلى 255).
 * bands: [{ from, to, ground, frieze: 'teeth'|'motif'|'', name, n }]
 */
export function weave({ cols, rows, border, bands, medals = [], frames = [], quiet = [], letters = [] }) {
  const map = new Uint8Array(cols * rows * 2), mid = (cols - 1) / 2;
  const put = (x, y, dye) => { if (x >= 0 && x < cols && y >= 0 && y < rows) map[(y * cols + x) * 2] = dye; };
  const row = (y, dye) => { for (let x = 0; x < cols; x++) put(x, y, dye); };
  const stamp = (m, cx, cy, ground) => {
    const h = (m.size - 1) / 2;
    m.cells.forEach((v, i) => { if (v) put(Math.round(cx) - h + (i % m.size), Math.round(cy) - h + Math.floor(i / m.size), ON[ground][v - 1]); });
  };

  for (const b of bands) {
    for (let y = b.from; y < b.to; y++) row(y, b.ground);
    const [one, two, three] = ON[b.ground];
    let y = b.from;
    if (b.frieze) {
      row(y++, YARN.black); row(y++, YARN.wool); row(y++, YARN.black);
      if (b.frieze === 'teeth') {
        const t = TEETH - 6;
        for (let k = 0; k < t; k++, y++) for (let x = 0; x < cols; x++) {
          const d = Math.abs(((Math.abs(x - mid) + t) % (2 * t)) - t);
          put(x, y, d <= k ? b.ground : d === k + 1 ? two : one);
        }
        row(y++, one); row(y++, b.ground); row(y++, two);
      } else if (b.frieze === 'motif') {
        const m = motif(b.name, b.n), pitch = m.size + 7, cy = y + b.n + 3;
        for (let k = 0; k * pitch <= mid + m.size; k++) for (const s of k ? [-1, 1] : [1]) {
          stamp(m, mid + s * k * pitch, cy, b.ground);
          const gx = Math.round(mid + s * (k + .5) * pitch); // معيّن صغير بين كل زخرفتين
          for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const d = Math.abs(i) + Math.abs(j); if (d === 3 || d === 0) put(gx + i, cy + j, d ? three : one); }
        }
        y = cy + b.n + 3;
        row(y++, YARN.black); row(y++, YARN.wool); row(y++, YARN.black);
      }
    }
  }
  for (const m of medals) stamp(motif(m.name, m.n), m.cx, m.cy, m.ground);
  for (const f of frames) {
    const [one, two] = ON[f.ground];
    for (let y = f.y0 - 5; y < f.y1 + 5; y++) for (let x = f.x0 - 5; x < f.x1 + 5; x++) {
      const e = Math.max(f.x0 - x, x - f.x1 + 1, f.y0 - y, y - f.y1 + 1);
      if (e === 1 || e === 5) put(x, y, one); else if (e > 1) put(x, y, (x + y) % 4 < 2 ? two : f.ground);
    }
  }
  // حاشية واحدة من أول الزربية إلى آخرها، فتبقى قطعة واحدة مهما تغيّرت الأرضيات
  const t = border - 4;
  for (let y = 0; y < rows; y++) for (let x = 0; x < border; x++) {
    const d = Math.abs((y % (2 * t)) - t), dye = x === 0 || x === border - 1 ? YARN.black : x === border - 2 ? YARN.wool : x - 1 < t - d ? YARN.wool : YARN.indigo;
    put(x, y, dye); put(cols - 1 - x, y, dye);
  }
  // يهدأ النسيج تحت النصوص، ثم يعود إلى خشونته بالتدريج
  for (const q of quiet) for (let y = Math.max(0, q.y0 - 9); y < Math.min(rows, q.y1 + 9); y++) for (let x = Math.max(0, q.x0 - 9); x < Math.min(cols, q.x1 + 9); x++) {
    const d = Math.hypot(Math.max(q.x0 - x, x - q.x1 + 1, 0), Math.max(q.y0 - y, y - q.y1 + 1, 0)), at = (y * cols + x) * 2 + 1;
    map[at] = Math.max(map[at], 255 * (1 - d / 10));
  }
  for (const l of letters) for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) if (l.bits[j * l.w + i]) put(l.x + i, l.y + j, l.dye);
  return map;
}

/** يرسم الخريطة صورةً مسطحة: لمن لا يدعم جهازه WebGL، ولعينات الزخرفة الصغيرة. */
export function paint(canvas, map, cols, rows) {
  canvas.width = cols; canvas.height = rows;
  const g = canvas.getContext('2d'), out = g.createImageData(cols, rows);
  for (let i = 0; i < cols * rows; i++) { const d = DYES[map[i * 2]]; out.data.set([d[0], d[1], d[2], 255], i * 4); }
  g.putImageData(out, 0, 0);
  return canvas;
}

/** شريط من زخرفة اسم واحد. */
export function swatch(canvas, name, ground = YARN.brown, cols = 121, n = 9) {
  const rows = 2 * n + 12;
  return paint(canvas, weave({ cols, rows, border: 0, bands: [{ from: 0, to: rows, ground, frieze: 'motif', name, n }] }), cols, rows);
}
