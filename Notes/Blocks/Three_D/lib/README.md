# three.js (our copy)

three.js r188 (npm `three@0.188.0`, MIT licence in `LICENSE`) by the three.js authors.
<https://threejs.org>

- `three.min.js`: `build/three.module.js` bundled with `three.core.js` and minified with esbuild,
  with nothing changed.
- `addons/`: a few of `examples/jsm/`, minified. Their `../x.js` imports are renamed to `three/addons/x.js`
  so the 3D view's import map can find them.

Kept here so 3D views don't depend on a CDN. To update, repeat these steps with a newer npm version
and change `THREE_ADDONS` in `../three_frame.js` if you add addons.
