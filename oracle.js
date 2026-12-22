// Agrippa’s Venus square, with 43 restored in row four.
export const square = [
  22, 47, 16, 41, 10, 35, 4, 5, 23, 48, 17, 42, 11, 29, 30, 6, 24, 49, 18, 36, 12, 13, 31, 7, 25, 43, 19, 37,
  38, 14, 32, 1, 26, 44, 20, 21, 39, 8, 33, 2, 27, 45, 46, 15, 40, 9, 34, 3, 28,
];

export function fit(lines, angle = 0) {
  const rad = (angle * Math.PI) / 180,
    c = Math.cos(rad),
    s = Math.sin(rad);
  const pts = lines.map((line) => line.map(([x, y]) => [x * c - y * s, x * s + y * c]));
  const box = [0, 1].map((axis) => {
    const values = pts.flat().map((p) => p[axis]);
    const lo = Math.min(...values),
      hi = Math.max(...values);
    return { center: (lo + hi) / 2, extent: hi - lo };
  });
  const scale = 630 / Math.max(...box.map((b) => b.extent));
  return pts.map((line) => line.map((p) => p.map((v, i) => +(350 + scale * (v - box[i].center)).toFixed(3))));
}

// Clip by splitting at grid crossings. Coordinates use 100 units per field.
export function measure(lines) {
  const lengths = Array(49).fill(0);
  for (const path of lines)
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1],
        dx = path[i][0] - x,
        dy = path[i][1] - y;
      const total = Math.hypot(dx, dy) / 100;
      const ts = [0, 1];
      for (let k = 100; k <= 600; k += 100) {
        if (dx) {
          const t = (k - x) / dx;
          if (t > 0 && t < 1) ts.push(t);
        }
        if (dy) {
          const t = (k - y) / dy;
          if (t > 0 && t < 1) ts.push(t);
        }
      }
      ts.sort((a, b) => a - b);
      for (let k = 1; k < ts.length; k++) {
        const dt = ts[k] - ts[k - 1];
        if (dt <= 1e-14) continue;
        const t = (ts[k] + ts[k - 1]) / 2;
        const col = Math.floor((x + t * dx) / 100),
          row = Math.floor((y + t * dy) / 100);
        const vertical = !dx && x % 100 === 0,
          horizontal = !dy && y % 100 === 0;
        const idx = 7 * row + col;
        const len = dt * total;
        if (vertical || horizontal) {
          lengths[idx] += len / 2;
          lengths[idx - (vertical ? 1 : 7)] += len / 2;
        } else lengths[idx] += len;
      }
    }
  return lengths;
}
export function oracle(lines, angle = 0) {
  const shape = fit(lines, angle);
  const cells = measure(shape).map((value, index) => ({
    number: square[index],
    value: +value.toFixed(6),
    index,
  }));
  const order = [...cells].sort((a, b) => b.value - a.value || a.number - b.number);
  order.forEach((v, i) => (v.rank = i + 1));
  const tip = order
    .slice(0, 6)
    .map((v) => v.number)
    .sort((a, b) => a - b);
  return { shape, cells, order, tip };
}
