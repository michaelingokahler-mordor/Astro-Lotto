// Optional, offline import of the specific CC0 vector sprite described in README.md.
// Only the features used by that file are supported. This is not a general SVG reader.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const S = 600;
const src = fs.readFileSync(process.argv[2], 'utf8');
assert.equal(
  createHash('sha256').update(src).digest('hex'),
  '45d3b12e7a5034bfb8ee8057769895ed3f220dd620ae75eccf6558148bbd92f9',
);
const seals = Array.from(
  src.matchAll(
    /<symbol id="sigil-([a-z]+)" viewBox="0 0 ([\d.]+) ([\d.]+)"><g transform="translate\(([^,]+),([^)]+)\) scale\(0.100000,-0.100000\)"\s+fill="currentColor" stroke="none">([\s\S]*?)<\/g>\s*<\/symbol>/g,
  ),
  (m, i) => ({
    id: i + 1,
    key: m[1],
    w: +m[2],
    h: +m[3],
    tx: +m[4],
    ty: +m[5],
    paths: Array.from(m[6].matchAll(/<path d="([\s\S]+?)"\s*\/>/g), (q) => q[1]),
  }),
);
assert.equal(seals.length, 72);
assert.equal(
  seals.reduce((t, s) => t + s.paths.length, 0),
  805,
);
// Convert the cubic Beziers of the public-domain outlines into scanline crossings.
// Nonzero winding rule, evaluated at the centers of a 600 x 600 sampling grid.
function occupancy(seal, outlines) {
  const { w, h, tx, ty, paths } = seal;
  const sc = S / Math.max(w, h),
    u = sc / 10,
    ox = (S - sc * w) / 2 + tx * sc,
    oy = (S - sc * h) / 2 + ty * sc;
  const g = new Uint8Array(S * S);
  for (const d of paths) {
    const events = Array.from({ length: S }, () => []);
    let x = 0,
      y = 0,
      startX = 0,
      startY = 0,
      contour;
    function edge(x1, y1, x2, y2) {
      contour.push([x2, y2]);
      if (y1 === y2) return;
      const start = Math.max(0, Math.ceil(Math.min(y1, y2) - 0.5)),
        end = Math.min(S, Math.ceil(Math.max(y1, y2) - 0.5));
      for (let j = start; j < end; j++) {
        const a = x1 + ((x2 - x1) * (j + 0.5 - y1)) / (y2 - y1);
        events[j].push([Math.ceil(a - 0.5), y1 < y2 ? 1 : -1]);
      }
    }
    const toks = d.match(/[mMcz]|-?\d+/g);
    let i = 0;
    while (i < toks.length) {
      const code = toks[i++];
      if (code === 'M' || code === 'm') {
        x = startX = (code === 'M' ? ox : x) + +toks[i++] * u;
        y = startY = (code === 'M' ? oy : y) - +toks[i++] * u;
        contour = [[x, y]];
      } else if (code === 'z') {
        edge(x, y, startX, startY);
        x = startX;
        y = startY;
        // Keep the outside lettering for the source preview only.
        const path = simplify(contour, 0.48).map((p) => p.map((v) => Math.round(v * 3)));
        if (path.length > 3) {
          const deltas = path.slice(1, -1).map(([a, b], k) => [a - path[k][0], b - path[k][1]]);
          outlines.push('M' + path[0] + 'l' + deltas.join(' ') + 'Z');
        }
      } else {
        assert.equal(code, 'c');
        while (i < toks.length && !isNaN(+toks[i])) {
          const ax = x + +toks[i++] * u,
            ay = y - +toks[i++] * u,
            bx = x + +toks[i++] * u,
            by = y - +toks[i++] * u,
            cx = x + +toks[i++] * u,
            cy = y - +toks[i++] * u;
          const count = Math.max(
            2,
            Math.ceil(
              (Math.hypot(ax - x, ay - y) + Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by)) /
                1.3,
            ),
          );
          let X = x,
            Y = y;
          for (let j = 1; j <= count; j++) {
            const t = j / count,
              a = 1 - t,
              aa = a * a * a,
              ab = 3 * t * a * a,
              ac = 3 * a * t * t,
              ad = t * t * t;
            const Xn = aa * x + ab * ax + ac * bx + ad * cx,
              Yn = aa * y + ab * ay + ac * by + ad * cy;
            edge(X, Y, Xn, Yn);
            X = Xn;
            Y = Yn;
          }
          x = cx;
          y = cy;
        }
      }
    }
    for (let j = 0; j < S; j++) {
      let winding = 0,
        last = 0;
      for (const [a, step] of events[j].sort((a, b) => a[0] - b[0])) {
        if (winding !== 0) g.fill(1, j * S + Math.max(0, last), j * S + Math.min(S, a));
        last = a;
        winding += step;
      }
    }
  }
  return g;
}
function innerRing(g) {
  const dirs = Array.from({ length: 360 }, (_, i) => [
    Math.cos((i * Math.PI) / 180),
    Math.sin((i * Math.PI) / 180),
  ]);
  let best = 0,
    ring;
  function test(x, y, r) {
    let sum = 0;
    for (let i = 0; i < dirs.length; i += 3) {
      const [c, s] = dirs[i];
      sum += g[Math.floor(y + r * s) * S + Math.floor(x + r * c)];
    }
    if (sum > best) {
      best = sum;
      ring = { x, y, r };
    }
  }
  for (let r = 185; r <= 252; r += 2) test(300, 300, r);
  if (best < 108) {
    for (let y = 285; y <= 315; y += 3)
      for (let x = 285; x <= 315; x += 3) for (let r = 178; r <= 249; r += 2) test(x, y, r);
  }
  const { x, y, r } = ring;
  const bounds = [];
  for (let [c, s] of dirs) {
    for (let a = r + 1; a > r - 15; a -= 0.5) {
      if (!g[Math.floor(y + a * s) * S + Math.floor(x + a * c)]) {
        bounds.push(a);
        break;
      }
    }
  }
  bounds.sort((a, b) => a - b);
  const rr = bounds[Math.floor(bounds.length * 0.035)] ?? r - 7;
  return { ...ring, best, rr: Math.min(rr, r - 3) };
}
const offset = [-S, 1 - S, 1, S + 1, S, S - 1, -1, -S - 1];
function skeleton(seal, outlines) {
  const g = occupancy(seal, outlines),
    fit = innerRing(g);
  const points = new Set();
  const radius = Math.min(fit.rr - 1, fit.r - 5);
  for (let i = 0; i < g.length; i++) {
    if (!g[i]) continue;
    if (((i % S) + 0.5 - fit.x) ** 2 + (Math.floor(i / S) + 0.5 - fit.y) ** 2 < radius ** 2) points.add(i);
    else g[i] = 0;
  }
  // Zhang-Suen thinning with a lookup table of the two removal conditions.
  const canDrop = Array.from({ length: 2 }, (_, p) =>
    Array.from({ length: 256 }, (_, mask) => {
      const a = offset.map((v, k) => (mask >> k) & 1);
      const count = a.reduce((s, n) => s + n, 0);
      if (count < 2 || count > 6 || a.filter((n, k) => n === 0 && a[(k + 1) % 8]).length !== 1) return false;
      return p
        ? (!a[0] || !a[6] || !a[2]) && (!a[0] || !a[6] || !a[4])
        : (!a[0] || !a[2] || !a[4]) && (!a[2] || !a[4] || !a[6]);
    }),
  );
  let modified;
  do {
    modified = false;
    for (let p = 0; p < 2; p++) {
      let drop = [];
      for (const i of points) {
        let m = 0;
        for (let k = 0; k < 8; k++) m += g[i + offset[k]] << k;
        if (canDrop[p][m]) drop.push(i);
      }
      for (const i of drop) {
        points.delete(i);
        g[i] = 0;
        modified = true;
      }
    }
  } while (modified);
  const neighbors = (i) =>
    offset.flatMap((v, k) =>
      g[i + v] && (!(k % 2) || (!g[i + offset[k - 1]] && !g[i + offset[(k + 1) % 8]])) ? [i + v] : [],
    );
  const edges = new Map([...points].map((i) => [i, neighbors(i)]));
  const used = new Set();
  const mark = (a, b) => Math.min(a, b) * S * S + Math.max(a, b);
  const coordinate = (i) => [i % S, Math.floor(i / S)];
  const lengths = (path) =>
    path.reduce((r, [x, y], i) => (i ? r + Math.hypot(x - path[i - 1][0], y - path[i - 1][1]) : 0), 0);
  const paths = [];
  function trace(i) {
    for (const n of edges.get(i)) {
      if (used.has(mark(i, n))) continue;
      const path = [i, n];
      let prev = i,
        j = n;
      used.add(mark(prev, j));
      while (edges.get(j).length === 2) {
        const next = edges.get(j).find((a) => a !== prev);
        if (used.has(mark(j, next))) break;
        used.add(mark(j, next));
        path.push(next);
        prev = j;
        j = next;
      }
      const line = path.map(coordinate);
      const distance = lengths(line);
      if (distance < 3 || (distance < 8 && (edges.get(i).length === 1 || edges.get(j).length === 1)))
        continue;
      const simplified = simplify(line, 1.35);
      if (lengths(simplified) > 1) paths.push(simplified);
    }
  }
  for (const i of points) if (edges.get(i).length !== 2) trace(i);
  for (const i of points) trace(i);
  return paths;
}
function simplify(path, epsilon) {
  const [x, y] = path[0],
    [endX, endY] = path.at(-1),
    dx = endX - x,
    dy = endY - y;
  const norm = dx * dx + dy * dy || 1;
  let best = epsilon,
    index;
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i][0] - x,
      b = path[i][1] - y;
    const t = Math.max(0, Math.min(1, (a * dx + b * dy) / norm));
    const dist = Math.hypot(a - t * dx, b - t * dy);
    if (dist > best) {
      best = dist;
      index = i;
    }
  }
  if (!index) return [path[0], path.at(-1)];
  return [
    ...simplify(path.slice(0, index + 1), epsilon).slice(0, -1),
    ...simplify(path.slice(index), epsilon),
  ];
}

const output = seals.map((s) => {
  const preview = [];
  const lines = skeleton(s, preview);
  return JSON.stringify({ id: s.id, key: s.key, lines, stamp: preview.join('') });
});
fs.writeFileSync('web/oracle/seals.json', '[\n' + output.join(',\n') + '\n]\n');
