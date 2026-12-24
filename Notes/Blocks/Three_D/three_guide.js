// three_guide.js — 3D examples for the "?" box's 3D tab (owner, 2026-12-24; like the TikZ tab): what each
// shows, a Copy button (copies its code; the code itself isn't shown — owner, 2026-12-24) and a ready-made picture: Guide_Pictures/<threeCodeKey(code)>.webp (no code
// runs in the Help box). After changing an example, make its picture again: Tools/make_three_guide_pictures.js.

import { threeCodeKey } from './three_block.js';

// [name, what it shows, code]
export const THREE_GUIDE = [
  ['A first object', 'Quick code: a shape + a look = an object; scene.add puts it in. Drag to turn, wheel to zoom.',
    "const cube = new THREE.Mesh(\n  new THREE.BoxGeometry(2, 2, 2),\n  new THREE.MeshStandardMaterial({ color: 'steelblue' })\n);\nscene.add(cube);\nscene.add(new THREE.AxesHelper(2));"],
  ['Moving: onFrame', 'onFrame(fn) runs fn every frame with the time t (seconds).',
    "const ring = new THREE.Mesh(\n  new THREE.TorusGeometry(1.4, 0.35, 32, 96),\n  new THREE.MeshStandardMaterial({ color: 'tomato', metalness: 0.3, roughness: 0.4 })\n);\nscene.add(ring);\nonFrame((t) => { ring.rotation.x = t * 0.7; ring.rotation.y = t * 0.4; });"],
  ['A surface z = f(x, y)', 'Bend a flat grid: set each point\'s height, then recompute the shading.',
    "const geo = new THREE.PlaneGeometry(6, 6, 80, 80);\nconst p = geo.attributes.position;\nfor (let i = 0; i < p.count; i++) {\n  const x = p.getX(i), y = p.getY(i);\n  p.setZ(i, Math.sin(x) * Math.cos(y));\n}\ngeo.computeVertexNormals();\nconst surf = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#7c3aed', side: THREE.DoubleSide }));\nsurf.rotation.x = -Math.PI / 2;\nscene.add(surf);\ncamera.position.set(6, 5, 6);"],
  ['Sliders', 'ui.slider / ui.checkbox / ui.button draw small controls over the view.',
    "const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 'seagreen' }));\nscene.add(ball);\nui.slider('Size', { min: 0.3, max: 2, step: 0.1, value: 1 }, v => ball.scale.setScalar(v));\nui.checkbox('Wireframe', false, on => { ball.material.wireframe = on; });"],
  ['A curve: helix', 'Points along a path, joined into a tube.',
    "class Helix extends THREE.Curve {\n  getPoint(u) { const a = u * Math.PI * 8; return new THREE.Vector3(Math.cos(a), u * 4 - 2, Math.sin(a)); }\n}\nscene.add(new THREE.Mesh(new THREE.TubeGeometry(new Helix(), 300, 0.08, 12), new THREE.MeshStandardMaterial({ color: 'darkorange' })));\nscene.add(new THREE.GridHelper(4, 8));"],
  ['Many points', 'Points with colours: thousands at once.',
    "const n = 4000, pos = [], col = [];\nfor (let i = 0; i < n; i++) {\n  const v = new THREE.Vector3().randomDirection().multiplyScalar(2 * Math.cbrt(Math.random()));\n  pos.push(v.x, v.y, v.z);\n  const c = new THREE.Color().setHSL(v.length() / 2.5, 0.8, 0.5);\n  col.push(c.r, c.g, c.b);\n}\nconst g = new THREE.BufferGeometry();\ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));\ng.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));\nscene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.05, vertexColors: true })));"],
  ['A whole web page', 'Code that starts with “<” is a page: import three.js yourself and do anything a page can.',
    "<script type=\"module\">\nimport * as THREE from 'three';\nimport { OrbitControls } from 'three/addons/controls/OrbitControls.js';\n\nconst renderer = new THREE.WebGLRenderer({ antialias: true });\nrenderer.setSize(innerWidth, innerHeight);\ndocument.body.appendChild(renderer.domElement);\nconst scene = new THREE.Scene();\nscene.background = new THREE.Color('#fff7ed');\nconst camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);\ncamera.position.set(3, 2, 4);\nnew OrbitControls(camera, renderer.domElement);\nscene.add(new THREE.Mesh(new THREE.TorusKnotGeometry(1, 0.3, 160, 20), new THREE.MeshNormalMaterial()));\nrenderer.setAnimationLoop(() => renderer.render(scene, camera));\n</script>"],
];

export const THREE_GUIDE_CSS = `
  .t3g-out { display: flex; justify-content: center; }
  .t3g-pic { display: block; width: 100%; max-width: 480px; height: auto; border-radius: 8px; background: #f8fafc; }
`;

function t3gEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Copy buttons carry data-three-copy="<index>"
export function threeGuideHtml() {
  return `<div class="tg-box">${THREE_GUIDE.map(([name, what, code], i) => {
    const src = new URL(`Notes/Blocks/Three_D/Guide_Pictures/${threeCodeKey(code)}.webp`, document.baseURI).href;
    return `<div class="tg-item">
      <div class="tg-head"><b>${t3gEscape(name)}</b><button type="button" data-three-copy="${i}">Copy</button></div>
      <div class="tg-what">${t3gEscape(what)}</div>
      <div class="t3g-out"><img class="t3g-pic" src="${src}" alt="Example picture" loading="lazy" draggable="false"
        onerror="this.outerHTML='<span class=&quot;tkg-wait&quot;>Picture shown on the website</span>'"></div></div>`;
  }).join('')}</div>`;
}
