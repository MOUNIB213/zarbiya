import test from 'node:test';
import assert from 'node:assert/strict';
import { motif, weave, DYES, YARN } from '../loom.js';

test('الاسم نفسه يعطي الزخرفة نفسها، والأسماء المختلفة لا تتشابه', () => {
  const names = ['فَصْل', 'أذكار ومواقيت', 'الكهف', 'متجر', 'متجر الواحة', 'Weather', 'Mounixshop', 'منيب خالدي', 'لعبة', 'دفتر'];
  const seen = names.map((n) => motif(n, 15).cells.join(''));
  assert.equal(new Set(seen).size, names.length);
  names.forEach((n, i) => assert.equal(motif(` ${n} `, 15).cells.join(''), seen[i]));
});

test('كل زخرفة متناظرة وتملأ مكانها', () => {
  for (const name of ['', 'أ', 'مشروع بلا اسم', '🙂', 'x'.repeat(80)]) {
    for (const n of [4, 9, 15, 34]) {
      const { size, cells } = motif(name, n), at = (x, y) => cells[y * size + x];
      let used = 0;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        used += at(x, y) > 0;
        assert.ok(at(x, y) === at(size - 1 - x, y) && at(x, y) === at(x, size - 1 - y) && at(x, y) <= 3);
      }
      assert.ok(used > size * size * .12, `${name} ${n}: ${used}`);
    }
  }
});

test('الخريطة كاملة: كل عقدة لها لون، والحروف فوق كل شيء', () => {
  const cols = 97, rows = 120, bits = new Uint8Array(12).fill(1);
  const map = weave({ cols, rows, border: 7, bands: [{ from: 0, to: 60, ground: 3, frieze: 'motif', name: 'فصل', n: 9 }, { from: 60, to: 120, ground: 0, frieze: 'teeth' }],
    medals: [{ name: 'س', n: 8, cx: 40, cy: 90, ground: 0 }], frames: [{ x0: 50, y0: 80, x1: 70, y1: 95, ground: 0 }], quiet: [{ x0: 20, y0: 40, x1: 60, y1: 50 }], letters: [{ x: 30, y: 45, w: 4, h: 3, bits, dye: YARN.wool }, { x: -2, y: -1, w: 4, h: 3, bits, dye: 0 }] });
  assert.equal(map.length, cols * rows * 2);
  for (let i = 0; i < map.length; i += 2) assert.ok(map[i] < DYES.length);
  assert.equal(map[(46 * cols + 31) * 2], YARN.wool);
  assert.equal(map[(45 * cols + 40) * 2 + 1], 255);
});
