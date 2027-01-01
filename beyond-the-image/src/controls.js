import { zoom } from './runtime.js';

// Keep pointer ownership explicit. A pinch must never end as a marker click.
export function bindOrbit(canvas, { orbit, move, pick, blocked = () => false, flat = false }) {
  const pointers = new Map();
  let moved = false;
  const span = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (blocked() || pointers.size >= 2 || event.button !== 0) return;
    moved = pointers.size > 0;
    pointers.set(event.pointerId, event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const last = pointers.get(event.pointerId);
    if (!last || blocked()) return;
    const dx = event.clientX - last.clientX,
      dy = event.clientY - last.clientY;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    if (pointers.size === 2) {
      const before = span();
      pointers.set(event.pointerId, event);
      orbit.distance = zoom(orbit.distance, (before - span()) * 0.025);
    } else {
      pointers.set(event.pointerId, event);
      orbit.angle -= dx * 0.008;
      if (!flat) orbit.elevation = Math.max(0.16, Math.min(1.35, orbit.elevation + dy * 0.008));
    }
    move();
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!pointers.delete(event.pointerId) || moved || blocked()) return;
    const box = canvas.getBoundingClientRect();
    pick(event.clientX - box.left, event.clientY - box.top, box);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, (event) => pointers.delete(event.pointerId));
  }
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (blocked() || event.ctrlKey) return;
      const distance = zoom(orbit.distance, event.deltaY * 0.01);
      if (distance === orbit.distance) return;
      event.preventDefault();
      orbit.distance = distance;
      move();
    },
    { passive: false },
  );
}
