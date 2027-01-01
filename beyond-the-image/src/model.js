import { sites } from './records.js';
import { frameLoop, rendererLoader, closestMarker } from './runtime.js';
import { drawSite } from './illustration.js';
import { bindOrbit } from './controls.js';

const start = { angle: -0.35, elevation: 0.63, distance: 10 };
const byId = (id) => document.getElementById(id);

export function createViewer(select, lite) {
  const stage = byId('stage');
  const orbit = { ...start };
  let renderer,
    selection,
    rotating = false,
    inModel = false,
    onScreen = true;
  const frames = frameLoop((seconds) => {
    orbit.angle += seconds * 0.24;
    renderer?.render(orbit);
  });
  function rotate(value) {
    rotating = value;
    frames.rotate(value);
    byId('rotate').textContent = value ? 'Pause rotation' : 'Rotate model';
  }
  const controls = { orbit, move: () => rotate(false), select };
  const load = rendererLoader({
    lite,
    load: async () => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) throw new Error('WebGL 2 unavailable');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      const { loadEngine } = await import('./webgl.js');
      await loadEngine();
    },
    mount: async () => {
      const { webglViewer } = await import('./webgl.js');
      return webglViewer(stage, controls);
    },
    fallback: (error) => {
      if (error) console.warn('Using the lightweight renderer.', error);
      return canvasViewer(stage, controls);
    },
  });
  function visibility() {
    const running = inModel && onScreen && !document.hidden;
    frames.visible(running);
    renderer?.active(running);
  }
  document.addEventListener('visibilitychange', visibility);
  new ResizeObserver(frames.schedule).observe(stage);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    visibility();
  }).observe(stage);
  byId('rotate').onclick = () => rotate(!rotating);
  byId('reset').onclick = () => {
    Object.assign(orbit, start);
    rotate(false);
  };
  byId('lite').onclick = () => {
    const url = new URL(location.href);
    if (lite) url.searchParams.delete('lite');
    else url.searchParams.set('lite', '');
    location.assign(url);
  };
  byId('lite').textContent = lite ? 'Try full 3D →' : 'Open lightweight model →';
  let started = false;
  return (next, showModel) => {
    if (selection?.site !== next.site || !showModel) {
      rotate(false);
      if (selection?.site !== next.site) Object.assign(orbit, start);
    }
    selection = next;
    inModel = showModel;
    visibility();
    if (!inModel) return;
    if (!started) {
      started = true;
      stage.setAttribute('aria-busy', 'true');
      load().then((viewer) => {
        renderer = viewer;
        stage.setAttribute('aria-busy', 'false');
        // Read the latest selection, never the one captured at load time.
        renderer.select(selection);
        visibility();
      });
    } else if (renderer) renderer.select(selection);
  };
}

function canvasViewer(stage, controls) {
  const canvas = document.createElement('canvas');
  stage.replaceChildren(canvas);
  byId('help').textContent = 'Drag to rotate · Select a gold marker';
  document.querySelector('.xr').hidden = true;
  document.querySelector('[data-view=model]').textContent = 'Spatial Model';
  let current,
    points = [];
  bindOrbit(canvas, {
    ...controls,
    flat: true,
    pick(x, y, rect) {
      const ratio = canvas.width / rect.width;
      const index = closestMarker(points, x * ratio, y * ratio, 24 * ratio);
      if (index >= 0) controls.select(sites[current.site].records[index].id);
    },
  });
  return {
    active() {},
    select(selection) {
      current = selection;
    },
    render(orbit) {
      const ratio = Math.min(devicePixelRatio, 2);
      const w = Math.round(canvas.clientWidth * ratio),
        h = Math.round(canvas.clientHeight * ratio);
      if (!w || !h || !current) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      points = drawSite(canvas, current.site, -1, orbit.angle, 10 / orbit.distance, current.index);
    },
  };
}
