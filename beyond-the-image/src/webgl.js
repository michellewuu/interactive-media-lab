import { buildSite } from './geometry.js';
import { sites } from './records.js';
import { cameraPosition } from './runtime.js';
import { bindOrbit } from './controls.js';

const $ = (id) => document.getElementById(id);
export function loadEngine() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => {
      script.remove();
      reject(new Error('3D library timed out'));
    }, 10000);
    script.src = new URL('../assets/aframe.min.js', import.meta.url).href;
    script.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Could not load A-Frame'));
    };
    document.head.append(script);
  });
}

export async function webglViewer(stage, controls) {
  const { THREE } = window.AFRAME;
  let model, scene, camera, label, backdrop, current;
  let markers = [],
    xrMode = '',
    playing = true;
  const target = new THREE.Vector3(0, 0.47, 0);
  const matrix = new THREE.Matrix4();
  const ray = new THREE.Raycaster();
  function add(tag, attributes, parent = model) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      el.setAttribute(key, Array.isArray(value) ? value.join(' ') : value);
    }
    parent.append(el);
    return el;
  }
  function build(site) {
    model.replaceChildren();
    buildSite(site, add);
    markers = sites[site].records.map(({ id, position }) => {
      const [x, y, z] = position;
      add('a-cylinder', {
        position: [x, y - 0.25, z],
        radius: 0.022,
        height: 0.48,
        color: '#d29a4c',
        'segments-radial': 12,
      });
      const marker = add('a-sphere', {
        position,
        radius: 0.145,
        color: '#d29a4c',
        'segments-width': 16,
        'segments-height': 12,
        class: 'hotspot',
        material: 'emissive: #b47833; emissiveIntensity: .48',
      });
      marker.addEventListener('click', () => controls.select(id));
      return marker;
    });
  }
  function render(orbit) {
    if (xrMode) return;
    const position = cameraPosition(orbit, stage.clientWidth, stage.clientHeight);
    if (!position) return;
    const orb = camera.object3D;
    orb.position.set(...position);
    orb.quaternion.setFromRotationMatrix(matrix.lookAt(orb.position, target, orb.up));
  }
  function select(next) {
    if (current?.site !== next.site) build(next.site);
    current = next;
    markers.forEach((marker, i) =>
      marker.setAttribute('color', i === next.index ? '#ffe0a1' : '#d29a4c'),
    );
    const rec = next.record;
    label?.setAttribute(
      'text',
      'value',
      rec.id + ' / ' + rec.title + '\n' + rec.observation + '\n\nEvidence limit: ' + rec.limit,
    );
  }
  function active(running) {
    if (playing === running || xrMode) return;
    playing = running;
    if (running) {
      scene.play();
      if (stage.clientWidth) scene.resize();
      scene.renderer.setAnimationLoop(scene.render);
    } else {
      scene.pause();
      scene.renderer.setAnimationLoop(null);
    }
  }
  scene = add(
    'a-scene',
    {
      embedded: '',
      renderer: 'antialias: true; colorManagement: true; alpha: true; maxCanvasWidth: 1800',
      'xr-mode-ui': 'enabled: false',
      'loading-screen': 'enabled: false',
      webxr:
        'referenceSpaceType: local; requiredFeatures: local; optionalFeatures: hit-test, dom-overlay; overlayElement: #ar-overlay;',
      'ar-hit-test': 'target: #scene-model; type: map; src: url(assets/reticle.svg);',
    },
    document.createDocumentFragment(),
  );
  scene.style.touchAction = 'none';
  add('a-entity', { light: 'type: ambient; color: #e4e2cc; intensity: 1.64' }, scene);
  add(
    'a-entity',
    { light: 'type: directional; color: #ffddad; intensity: 2.55', position: [-3, 7, 3] },
    scene,
  );
  add(
    'a-entity',
    { light: 'type: directional; color: #b1c7c4; intensity: .72', position: [3, 5, -2] },
    scene,
  );
  model = add('a-entity', { id: 'scene-model' }, scene);
  camera = add(
    'a-entity',
    { id: 'orbit-camera', camera: 'active: true; fov: 42; near: .04; far: 90' },
    scene,
  );
  backdrop = add('a-sky', { color: '#242d26', visible: false }, scene);

  try {
    // A-Frame scans for cameras when the scene connects to the document.
    // Mounting the scene first injects a second camera at eye height.
    stage.append(scene);
    if (!scene.renderStarted)
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Renderer startup timed out')), 10000);
        scene.addEventListener(
          'renderstart',
          () => {
            clearTimeout(timeout);
            resolve();
          },
          { once: true },
        );
      });
  } catch (error) {
    scene.renderer?.setAnimationLoop(null);
    scene.remove();
    throw error;
  }
  bindOrbit(scene.canvas, {
    ...controls,
    blocked: () => Boolean(xrMode),
    pick(x, y, rect) {
      ray.setFromCamera(
        { x: (x / rect.width) * 2 - 1, y: 1 - (y / rect.height) * 2 },
        scene.camera,
      );
      const hit = ray.intersectObjects(
        markers.map((marker) => marker.getObject3D('mesh')).filter(Boolean),
        false,
      )[0];
      const i = hit ? markers.findIndex((marker) => marker.getObject3D('mesh') === hit.object) : -1;
      if (i >= 0) controls.select(sites[current.site].records[i].id);
    },
  });
  scene.addEventListener('enter-vr', () => {
    if (!scene.xrSession) return;
    xrMode = scene.is('ar-mode') ? 'ar' : 'vr';
    controls.move();
    camera.object3D.position.set(0, 0, 0);
    camera.object3D.rotation.set(0, 0, 0);
    const ar = xrMode === 'ar';
    model.setAttribute('scale', ar ? '.13 .13 .13' : '.30 .30 .30');
    model.setAttribute('position', ar ? '0 -.5 -1.4' : '0 -.9 -2.65');
    model.setAttribute('visible', !ar);
    backdrop.setAttribute('visible', !ar);
    if (!ar && !label) {
      // Only a headset needs controller raycasters and their scene observers.
      for (const hand of ['left', 'right']) {
        add(
          'a-entity',
          { 'laser-controls': 'hand: ' + hand, raycaster: 'objects: .hotspot; far: 20;' },
          scene,
        );
      }
      label = add(
        'a-text',
        {
          position: [0, 0.16, -1.9],
          align: 'center',
          width: 2.4,
          color: '#fff2d3',
          'wrap-count': 45,
        },
        scene,
      );
      select(current);
    }
    label?.setAttribute('visible', !ar);
    scene.setAttribute('ar-hit-test', 'enabled', true);
    if (ar) updateOverlay();
  });
  scene.addEventListener('ar-hit-test-select', () => {
    scene.setAttribute('ar-hit-test', 'enabled', false);
    $('ar-instructions').textContent = 'Placement set. Select a field record below.';
  });
  scene.addEventListener('exit-vr', () => {
    xrMode = '';
    model.setAttribute('scale', '1 1 1');
    model.setAttribute('position', '0 0 0');
    model.setAttribute('visible', true);
    backdrop.setAttribute('visible', false);
    label?.setAttribute('visible', false);
    render(controls.orbit);
  });
  function updateOverlay() {
    $('ar-instructions').textContent =
      'Point the camera at a surface, then tap to place the model.';
    $('ar-records').replaceChildren(
      ...sites[current.site].records.map((record, index) => {
        const button = document.createElement('button');
        button.textContent = record.title;
        button.onclick = () => {
          controls.select(record.id);
          $('ar-instructions').textContent =
            record.observation + ' Evidence limit: ' + record.limit;
        };
        return button;
      }),
    );
  }
  async function enter(mode) {
    try {
      if (
        !scene?.hasLoaded ||
        !navigator.xr ||
        !(await navigator.xr.isSessionSupported('immersive-' + mode))
      ) {
        $('status').textContent =
          mode === 'vr'
            ? 'VR requires a WebXR headset and compatible browser.'
            : 'Surface placement requires WebXR AR with hit-test and a compatible device.';
        return;
      }
      await (mode === 'vr' ? scene.enterVR() : scene.enterAR());
    } catch {
      $('status').textContent =
        'The XR session could not start. Check device permissions and browser support.';
    }
  }
  $('vr').onclick = () => enter('vr');
  $('ar').onclick = () => enter('ar');
  $('ar-exit').onclick = () => scene?.exitVR();
  $('ar-overlay').addEventListener('beforexrselect', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });
  (async () => {
    const available = await Promise.all(
      ['immersive-vr', 'immersive-ar'].map((mode) =>
        navigator.xr?.isSessionSupported(mode).catch(() => false),
      ),
    );
    $('status').textContent = available.some(Boolean)
      ? 'Detected: ' +
        available
          .map((ok, i) => (ok ? ['VR', 'AR'][i] : ''))
          .filter(Boolean)
          .join(' and ')
      : 'Desktop 3D active. Immersive modes need compatible hardware.';
  })();

  document.querySelector('.xr').hidden = false;
  scene.canvas.addEventListener('webglcontextlost', () => {
    $('help').textContent = '3D interrupted. Use Field Notes or switch to the lightweight model.';
    $('lite').scrollIntoView({ block: 'nearest' });
  });
  return { render, select, active };
}
