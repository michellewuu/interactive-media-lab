import { buildSite } from './geometry.js';
import { sites } from './records.js';

// Cache invariant vertices and shading once per site. Only projection and
// depth ordering depend on the orbit angle.
const cache = new Map();
function shapes(site) {
  if (!cache.has(site)) {
    const shapes = [];
    buildSite(site, (_, obj) => {
      const [x, y, z] = obj.position;
      const a = (obj.width || obj.radius * 1.5) / 2,
        b = (obj.height || obj.radius * 1.6) / 2,
        d = (obj.depth || obj.radius * 1.5) / 2;
      const ring = (dy) =>
        [
          [-a, -d],
          [a, -d],
          [a, d],
          [-a, d],
        ].map(([i, k]) => [x + i, y + dy, z + k]);
      const hi = ring(b),
        lo = ring(-b);
      const sides = lo.map((v, i) => [v, lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]]);
      const colors = [1.03, 0.71, 1.32].map((gain) => tint(obj.color, gain));
      shapes.push({ position: obj.position, sides, hi, colors, bias: -0.6 * (a + d) + b * 0.1 });
    });
    cache.set(site, shapes);
  }
  return cache.get(site);
}
const tint = (color, gain) => {
  const n = parseInt(color.slice(1), 16);
  return (
    'rgb(' +
    [16, 8, 0].map((k) => Math.min(255, Math.round(((n >> k) & 255) * gain))).join(',') +
    ')'
  );
};
export function drawSite(
  canvas,
  site = 'yarchen',
  detail = -1,
  angle = -0.48,
  zoom = 1,
  selected = -1,
) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const [ox, oy, oz, span] = sites[site].records[detail]?.framing || [0, 0.48, 0, 12.9];
  const scale = (Math.min(w, h * 1.65) / span) * zoom;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const project = ([x, y, z]) => [
    w / 2 + ((x - ox) * c - (z - oz) * s) * scale,
    h / 2 + (((z - oz) * c + (x - ox) * s) * 0.56 - (y - oy) * 0.83) * scale,
  ];
  const depth = ([x, y, z]) => x * s * 0.83 + z * c * 0.83 + y * 0.56;
  const bg = ctx.createRadialGradient(w * 0.47, h * 0.32, 0, w * 0.5, h * 0.5, w * 0.76);
  bg.addColorStop(0, '#455245');
  bg.addColorStop(1, '#141c18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#c2bc9021';
  ctx.lineWidth = 0.75;
  for (let i = -18; i <= 18; i++) {
    for (const endpoints of [
      [
        [i, 0, -18],
        [i, 0, 18],
      ],
      [
        [-18, 0, i],
        [18, 0, i],
      ],
    ]) {
      ctx.beginPath();
      ctx.moveTo(...project(endpoints[0]));
      ctx.lineTo(...project(endpoints[1]));
      ctx.stroke();
    }
  }
  const front = c >= 0 ? 2 : 0,
    side = s < 0 ? 3 : 1;
  const ordered = shapes(site).map((shape, index) => ({
    shape,
    depth: index < 2 ? -300 + index : depth(shape.position) + shape.bias,
  }));
  ordered.sort((a, b) => a.depth - b.depth);
  for (const { shape } of ordered) {
    const { hi, sides, colors } = shape;
    [sides[front], sides[side], hi].forEach((points, i) => {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      points.forEach((pt) => ctx.lineTo(...project(pt)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#23261744';
      ctx.stroke();
    });
  }
  const markers = [];
  if (detail < 0)
    for (const {
      position: [x, y, z],
    } of sites[site].records) {
      const [u, v] = project([x, y, z]);
      ctx.strokeStyle = '#f8cb78';
      ctx.lineWidth = w * 0.002;
      ctx.beginPath();
      ctx.moveTo(u, v + 0.065 * h);
      ctx.lineTo(u, v);
      ctx.stroke();
      ctx.fillStyle = selected === markers.length ? '#fff1cc' : '#ffc671';
      ctx.beginPath();
      ctx.arc(u, v, w * 0.011, 0, Math.PI * 2);
      ctx.fill();
      if (selected === markers.length) {
        ctx.beginPath();
        ctx.arc(u, v, w * 0.017, 0, Math.PI * 2);
        ctx.stroke();
      }
      markers.push([u, v]);
    }
  return markers;
}
