// One pending frame regardless of pointer or resize event frequency.
// Integrate real elapsed time rather than rotating faster on high-refresh displays.
export function frameLoop(paint, request = requestAnimationFrame, cancel = cancelAnimationFrame) {
  let frame = null,
    previous = null,
    rotating = false,
    active = true;
  function schedule() {
    if (active && frame === null) frame = request(tick);
  }
  function tick(now) {
    frame = null;
    const seconds = previous === null ? 0 : Math.min(50, now - previous) / 1000;
    previous = rotating ? now : null;
    paint(rotating ? seconds : 0);
    if (rotating) schedule();
  }
  return {
    schedule,
    rotate(value) {
      rotating = value;
      previous = null;
      schedule();
    },
    visible(value) {
      active = value;
      previous = null;
      if (active) schedule();
      else if (frame !== null) {
        cancel(frame);
        frame = null;
      }
    },
  };
}

// One shared load even when several view changes race. Fail closed to Canvas.
export function rendererLoader({ lite, load, mount, fallback }) {
  let pending;
  return () =>
    (pending ??= Promise.resolve().then(async () => {
      if (lite) return fallback();
      try {
        await load();
        return await mount();
      } catch (error) {
        return fallback(error);
      }
    }));
}

export function cameraPosition({ angle, elevation, distance }, width, height) {
  if (width <= 0 || height <= 0) return null;
  const radius = distance * Math.max(1, (1.28 * height) / width);
  return [
    radius * Math.sin(angle) * Math.cos(elevation),
    1 + radius * Math.sin(elevation),
    radius * Math.cos(angle) * Math.cos(elevation),
  ];
}
export function zoom(distance, delta) {
  return Math.max(5, Math.min(19, distance + delta));
}
export function closestMarker(points, x, y, radius = 24) {
  let closest = -1,
    best = radius ** 2;
  points.forEach(([u, v], i) => {
    const d = (u - x) ** 2 + (v - y) ** 2;
    if (d < best) {
      closest = i;
      best = d;
    }
  });
  return closest;
}
