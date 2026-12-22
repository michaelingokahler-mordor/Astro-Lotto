import test from 'node:test';
import assert from 'node:assert/strict';
import seals from './web/oracle/seals.json' with { type: 'json' };
import { square, measure, oracle } from './oracle.js';
import { skyAt } from './astro.js';

const sum = (arr) => arr.reduce((a, b) => a + b, 0);
const nearly = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);
test('Venusquadrat mit der 43 hat in jedem Durchgang die Summe 175', () => {
  assert.deepEqual(
    [...square].sort((a, b) => a - b),
    Array.from({ length: 49 }, (_, k) => k + 1),
  );
  for (let k = 0; k < 7; k++) {
    assert.equal(sum(square.slice(7 * k, 7 * k + 7)), 175);
    assert.equal(sum(square.filter((_, i) => i % 7 === k)), 175);
  }
  for (const step of [6, 8])
    assert.equal(sum(Array.from({ length: 7 }, (_, k) => square[24 + (k - 3) * step])), 175);
});
test('Strecken werden an Gitterlinien getrennt und auf Grenzen gleich aufgeteilt', () => {
  const values = measure([
    [
      [15, 186],
      [315, 186],
      [315, 218],
    ],
  ]);
  nearly(values[7], 0.85);
  nearly(values[8], 1);
  nearly(values[9], 1);
  nearly(values[10], 0.29);
  nearly(values[17], 0.18);
  for (const line of [
    [
      [100, 50],
      [100, 150],
    ],
    [
      [50, 100],
      [150, 100],
    ],
  ]) {
    const split = measure([line]);
    for (const i of [0, 1, 7, 8]) nearly(split[i], 0.25);
  }
  const diagonal = measure([
    [
      [30, 30],
      [670, 670],
    ],
  ]);
  diagonal.forEach((v, k) => nearly(v, k % 8 === 0 ? Math.SQRT2 * (k === 0 || k === 48 ? 0.7 : 1) : 0));
});
test('Die 72 Siegel liefern in Grundstellung 72 verschiedene Tipps und behalten ihre Linienlängen', () => {
  assert.equal(seals.length, 72);
  const combinations = new Set();
  for (const [index, seal] of seals.entries()) {
    assert.equal(seal.id, index + 1);
    assert.match(seal.stamp, /^M[\dMZl, -]+Z$/);
    for (const angle of [0, 37.123, 90, 180, 270, 359.999]) {
      const { shape, cells, order, tip } = oracle(seal.lines, angle);
      const pathLength = sum(
        shape.map((line) =>
          sum(line.slice(1).map(([x, y], i) => Math.hypot(x - line[i][0], y - line[i][1]) / 100)),
        ),
      );
      nearly(pathLength, sum(measure(shape)));
      assert.equal(cells.length, 49);
      assert.equal(tip.length, 6);
      assert.equal(new Set(tip).size, 6);
      assert.ok(tip.every((n) => n > 0 && n <= 49));
      assert.ok(order[5].value > 0);
      if (!angle) combinations.add(tip.join(','));
    }
  }
  assert.equal(combinations.size, 72);
});
test('Referenztipps und Drehwinkel stimmen mit dem Siegelorakel überein', () => {
  const sabnock = seals[42].lines;
  const { tip, order } = oracle(sabnock);
  assert.deepEqual(tip, [6, 11, 20, 23, 26, 44]);
  assert.deepEqual(
    order.slice(5, 7).map((c) => c.number),
    [23, 17],
  );
  assert.deepEqual(oracle(seals[28].lines).tip, [1, 2, 7, 8, 19, 31]);
  assert.deepEqual(oracle(seals[0].lines).tip, [1, 18, 23, 24, 25, 49]);
  const angle = +skyAt(new Date('2026-12-23T17:25:00Z')).moon.toFixed(3);
  assert.deepEqual(oracle(sabnock, angle).tip, [8, 18, 32, 40, 42, 43]);
  assert.deepEqual(oracle(sabnock, 360).tip, tip);
});
