export const STEPS = 140;
export const LIMIT = 5000;

export function samplePixels(pixels, width, height) {
  const candidates = [];
  for (let y = 0; y < height; y += 5)
    for (let x = 0; x < width; x += 5) {
      const i = (y * width + x) * 4;
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2];
      if (0.299 * r + 0.587 * g + 0.114 * b > 80) {
        candidates.push({ x, y, vx: 0, vy: 0, color: 'rgb(' + [r, g, b].join(',') + ')' });
      }
    }
  // Sample every part of the frame, even when nearly all pixels pass the threshold.
  const n = Math.min(LIMIT, candidates.length);
  return Array.from(
    { length: n },
    (_, i) => candidates[Math.floor(((i + 0.5) * candidates.length) / n)],
  );
}

// Step-major storage lets a seek use two contiguous reads per particle.
export function noiseSchedule(points, gaussian) {
  const n = points.length;
  const xs = new Float32Array(STEPS * n),
    ys = new Float32Array(STEPS * n);
  points.forEach(({ x, y }, i) => {
    xs[i] = x;
    ys[i] = y;
  });
  for (let t = 1; t < STEPS; t++) {
    const beta = 0.25 + (4.75 * (t - 1)) / (STEPS - 2);
    for (let k = t * n; k < (t + 1) * n; k++) {
      xs[k] = xs[k - n] + gaussian() * beta;
      ys[k] = ys[k - n] + gaussian() * beta;
    }
  }
  return { xs, ys };
}
