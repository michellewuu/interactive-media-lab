# Interactive Media Lab

Two browser projects by [Michelle Wu](https://michellewuu.github.io/portfolio/). One lets you explore a place through field notes. The other takes a portrait apart and puts it back together, one particle at a time.

| Project | Try it | Start in the code |
| --- | --- | --- |
| **Beyond the Image** · JavaScript, A-Frame, WebXR | [Explore the archive](https://michellewuu.github.io/interactive-media-lab/beyond-the-image/) · [Lightweight viewer](https://michellewuu.github.io/interactive-media-lab/beyond-the-image/?lite&record=DH-03) | [Record index and navigation](beyond-the-image/src/catalog.js) · [Rendering lifecycle](beyond-the-image/src/model.js) |
| **Reverse Diffusion** · p5.js, Canvas | [Scrub through a portrait](https://michellewuu.github.io/interactive-media-lab/reverse-diffusion/) | [Sampling and noise schedule](reverse-diffusion/particles.js) · [Playback and camera](reverse-diffusion/sketch.js) |

## Beyond the Image

Start with [field notes from a Burmese Buddhist temple](https://michellewuu.github.io/interactive-media-lab/beyond-the-image/?view=notes&record=DH-02). Choose **Locate in model** on a card, rotate the scene, then press Back to return to the notes. Switch to Yarchen Gar to explore a second site.

The six records distinguish observation, interpretation and limits of the evidence. The scenes are interpretive reconstructions built from geometric primitives. Original field photographs are excluded from this edition.

- **Data consistency.** [Each record](beyond-the-image/src/records.js) has one ID, marker position and illustration framing. A single pass validates required fields and builds a `Map` keyed by ID. The selected record determines the site, so a shared URL cannot pair a marker with notes from another place.
- **Startup and recovery.** The reading views and `?lite` skip the 1,277,800-byte A-Frame file (uncompressed). The full viewer shares one pending initialization and applies the latest selection when ready. Missing WebGL 2, failed downloads and startup timeouts lead to a [Canvas projection](beyond-the-image/src/illustration.js). It keeps the markers and rotation, with a fixed elevation and no immersive mode.
- **Rendering cost.** [The frame scheduler](beyond-the-image/src/runtime.js) folds repeated pointer and resize events into one pending update. Rotation uses elapsed time. Leaving the model view or hiding the tab suspends desktop rendering.
- **A regression worth testing.** Connecting an empty A-Frame scene let it inject a default camera. The controls moved another camera, leaving the viewer stuck inside the model. [The viewer](beyond-the-image/src/webgl.js) now mounts the scene with its camera already attached. The [browser test](tests/browser.html) verifies which camera is active, alongside the selected marker.

## Reverse Diffusion

A luminance filter samples a portrait on a five-pixel grid. Up to 5,000 particles follow 140 steps of accumulated Gaussian noise. Drag **Noise** to pause at a step or choose **Restart** to watch the portrait reform. The reverse motion follows precomputed targets with damping and drift. It is a visual simulation with no model training or inference.

Two step-major `Float32Array` buffers hold x and y coordinates. Their maximum combined size is `2 × 140 × 5,000 × 4 = 5,600,000` bytes, excluding canvas and other application memory. Keeping the history makes it possible to seek directly without replaying earlier steps.

The sample works without permissions. **Use camera** requests video only, processes frames in the tab and stops the stream when you switch back to the sample or hide the page.

## Run and verify

From the repository root, serve the files over HTTP so the browser can load ES modules.

```sh
python3 -m http.server 8467 --bind 127.0.0.1
```

Open [the project gallery](http://127.0.0.1:8467/) or [the browser checks](http://127.0.0.1:8467/tests/browser.html) in a WebGL 2 browser. The checks exercise both renderers, rapid site changes during startup, history navigation and playback with camera access disabled. [Run them on the live site](https://michellewuu.github.io/interactive-media-lab/tests/browser.html).

Run the unit tests with Node.js 22 or newer. No package installation or build step is required.

```sh
node --test tests/*.test.js
```

The [tests](tests/) use synthetic pixel data, a controlled frame clock and simulated renderer failures. Immersive VR, AR placement and live capture require separate device checks. Camera and WebXR features require a secure context such as HTTPS or localhost.

### Dependencies

The browser libraries are included locally. [A-Frame 1.7.0](https://aframe.io/) ships with its [MIT license](beyond-the-image/assets/AFRAME-LICENSE.txt) and [p5.js 1.11.13](https://p5js.org/) with its [LGPL license](vendor/P5-LICENSE.txt).
