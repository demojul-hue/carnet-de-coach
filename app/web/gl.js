// Tempo — moteur 3D partagé (un seul renderer, déplacé d'écran en écran)
import * as THREE from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';

const INK = 0x151515, ACCENT = 0xD23A14;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);
renderer.domElement.className = 'gl-canvas';

// Environnement « studio » : dégradé graphite → orange, quelques panneaux lumineux.
function makeEnv() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const top = new THREE.Color(0x5d605f), mid = new THREE.Color(0x8a6a58), bot = new THREE.Color(0xe2602c);
  const col = [];
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    const c = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(bot, Math.min(1, -y * 1.4));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  panel(6, 2, 0, 7, 3, 3.2);
  panel(2, 5, -7, 1, 2, 1.6);
  panel(3, 3, 6, 2, -4, 1.2);
  const tex = pmrem.fromScene(env, 0.02).texture;
  pmrem.dispose();
  return tex;
}
const envTex = makeEnv();

let speed = 1;
let current = null;
const clock = new THREE.Clock();

/* L'objet ne se dessine que s'il se voit : rien sous l'onboarding, une fiche ou une page plein écran, ni une fois sorti
   de l'écran en défilant. Sinon la carte graphique travaille pour rien (batterie, et CI sans carte graphique bloquée). */
function visible() {
  const c = renderer.domElement; if (!c.isConnected || c.closest('[inert]')) return false;
  const ob = document.getElementById('ob'); if (ob && !ob.hidden) return false;
  const r = c.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
}

// 30 images par seconde suffisent à une rotation lente ; animations réduites = une seule image, l'objet posé
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let dernier = 0, aDessiner = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (!current || (RM && !aDessiner) || now - dernier < 30 || !visible()) return;
  dernier = now; aDessiner = false;
  const dt = Math.min(clock.getDelta(), 0.05);
  current.t = RM ? 8 : current.t + dt / speed;
  current.update(current.t, dt / speed);
  renderer.render(current.scene, current.camera);
}
requestAnimationFrame(frame);

const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const easeOutBack = (x) => { x = Math.min(1, Math.max(0, x)); const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

/* ---------- Signature : la Foulée ---------- */
function strideCurve() {
  const pts = [];
  const N = 220;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    pts.push(new THREE.Vector3(
      Math.sin(t) * 1.15 + Math.sin(2 * t) * 0.16,
      Math.sin(2 * t) * 0.62 + Math.cos(t) * 0.14,
      Math.cos(t) * 0.78 - Math.cos(2 * t) * 0.28
    ));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

// maillage à la taille d'affichage (72 px) : l'ancien en 560 × 220 faisait 246 000 triangles par image, pour rien
function buildStride(U = 180, V = 48) {
  const curve = strideCurve();
  const frames = curve.computeFrenetFrames(U, true);
  const pos = new Float32Array((U + 1) * (V + 1) * 3);
  const P = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Vector3();
  let k = 0;
  for (let i = 0; i <= U; i++) {
    const u = i / U;
    curve.getPointAt(u % 1, P);
    const N = frames.normals[i % U], B = frames.binormals[i % U];
    const a = u * Math.PI * 2 * 2 + 0.6;
    D.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
    E.copy(N).multiplyScalar(-Math.sin(a)).addScaledVector(B, Math.cos(a));
    const s = Math.sin(u * Math.PI * 4 + 1.1);
    const w = 0.2 + 0.22 * s * s;
    const h = 0.05 + 0.05 * (1 - s * s);
    for (let j = 0; j <= V; j++) {
      const v = (j / V) * Math.PI * 2;
      Q.copy(P).addScaledVector(D, Math.cos(v) * w).addScaledVector(E, Math.sin(v) * h);
      pos[k++] = Q.x; pos[k++] = Q.y; pos[k++] = Q.z;
    }
  }
  const idx = [];
  for (let i = 0; i < U; i++) {
    for (let j = 0; j < V; j++) {
      const a = i * (V + 1) + j, b = (i + 1) * (V + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
let strideGeo = null;

function sceneStride(opts) {
  const scene = new THREE.Scene();
  scene.environment = envTex;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.2, opts.hero ? 7.4 : 7.8);
  if (!strideGeo) strideGeo = buildStride();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x8a8f93, metalness: 1, roughness: 0.22, envMapIntensity: 1.35, clearcoat: 0.4, clearcoatRoughness: 0.2 });
  const mesh = new THREE.Mesh(strideGeo, mat);
  const group = new THREE.Group();
  group.add(mesh);
  scene.add(group);
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(2, 4, 3); scene.add(key);
  const rim = new THREE.PointLight(ACCENT, 30, 12); rim.position.set(-2.5, -2, 1.5); scene.add(rim);
  const total = strideGeo.index.count;
  const reveal = opts.reveal !== false;
  const target = { x: 0, y: 0 }, tilt = { x: 0, y: 0 };
  return {
    scene, camera,
    pointer(nx, ny) { target.x = ny * 0.35; target.y = nx * 0.55; },
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); const f = w / h < 0.9 ? 1.25 : 1; camera.position.z = (opts.hero ? 7.4 : 7.8) * f; },
    update(t) {
      if (reveal) {
        const p = easeOut((t - 0.15) / 2.4);
        const c = Math.floor(total * p / 6) * 6;
        strideGeo.setDrawRange(0, Math.max(0, c));
      } else strideGeo.setDrawRange(0, total);
      tilt.x += (target.x - tilt.x) * 0.06; tilt.y += (target.y - tilt.y) * 0.06;
      const breathe = opts.tension != null ? opts.tension : 0.5;
      group.rotation.y = t * (0.16 + breathe * 0.12) + tilt.y;
      group.rotation.x = -0.35 + Math.sin(t * 0.4) * 0.12 + tilt.x;
      group.rotation.z = 0.25 + Math.sin(t * 0.27) * 0.08;
      const s = 1 + Math.sin(t * 1.3) * 0.012;
      group.scale.setScalar(s);
    },
    dispose() { mat.dispose(); strideGeo.setDrawRange(0, Infinity); }
  };
}

/* ---------- Ouverture : typographie en volume ---------- */
let font = null;
function getFont() { if (!font && window.TEMPO_FONT) font = new FontLoader().parse(window.TEMPO_FONT); return font; }

function sceneType() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const f = getFont();
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xe7e3d9, roughness: 0.92, metalness: 0 });
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.7 });
  const accMat = new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.65 });
  const hemi = new THREE.HemisphereLight(0xfff8ee, 0x8f8a80, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-6, 9, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  sun.shadow.bias = -0.0006; sun.shadow.radius = 4;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const items = [];
  const geos = [];
  const mk = (txt, size, depth, mat, x, y, z, rx, ry, delay, standing) => {
    if (!f) return;
    const g = new TextGeometry(txt, { font: f, size, height: depth, curveSegments: 6, bevelEnabled: true, bevelThickness: size * 0.03, bevelSize: size * 0.02, bevelSegments: 2 });
    g.computeBoundingBox();
    const bb = g.boundingBox;
    g.translate(-(bb.max.x + bb.min.x) / 2, 0, -depth / 2);
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(m);
    if (!standing) { m.rotation.x = -Math.PI / 2; m.position.y = depth / 2; }
    holder.position.set(x, y, z); holder.rotation.y = ry; holder.rotation.x = rx;
    scene.add(holder);
    items.push({ holder, base: holder.position.clone(), delay, standing });
  };
  // Le mot, lettre par lettre, posé debout
  const word = ['T', 'E', 'M', 'P', 'O'];
  const adv = [0, 1.02, 2.06, 3.32, 4.38];
  word.forEach((ch, i) => mk(ch, 1.35, 0.9, paperMat, -2.7 + adv[i] * 1.18, 0, 0.4, 0, 0, 0.25 + i * 0.12, true));
  // Le champ de chiffres couchés
  const field = [
    ['37,3', 1.1, 0.35, inkMat, -1.6, 0, 3.6, 0.15], ['4:05', 0.8, 0.5, paperMat, 2.4, 0, 3.1, -0.3],
    ['168', 0.7, 0.6, paperMat, -3.2, 0, -2.2, 0.4], ['3:14', 1.4, 0.4, paperMat, 1.8, 0, -2.8, -0.12],
    ['12,0', 0.6, 0.7, accMat, -0.6, 0, 1.9, 0.5], ['54,8', 0.75, 0.45, paperMat, 3.6, 0, 0.9, 1.4],
    ['186', 0.55, 0.8, inkMat, -3.9, 0, 1.4, -1.1], ['61', 1.6, 0.3, paperMat, -1.2, 0, -4.8, 0.2],
    ['1000', 0.5, 0.6, paperMat, 3.2, 0, 5.2, 0.6], ['-12', 0.9, 0.5, inkMat, 0.8, 0, 5.6, -0.4]
  ];
  field.forEach((a, i) => mk(a[0], a[1], a[2], a[3], a[4], a[5], a[6], 0, a[7], 0.05 + i * 0.07, false));

  const tgt = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  return {
    scene, camera,
    pointer(nx, ny) { tgt.x = nx; tgt.y = ny; },
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    update(t) {
      cur.x += (tgt.x - cur.x) * 0.04; cur.y += (tgt.y - cur.y) * 0.04;
      const dolly = easeOut(t / 6);
      const r = (camera.aspect < 0.8 ? 27 : 17) - dolly * 3.5;
      const ang = 1.0 + cur.y * 0.08;
      camera.position.set(Math.sin(t * 0.05 + cur.x * 0.3) * 2.6 + 0.4, Math.sin(ang) * r, Math.cos(ang) * r + 1.2);
      camera.lookAt(0.3, 0, 2.6);
      items.forEach((it) => {
        const p = easeOutBack((t - it.delay) / 1.1);
        it.holder.position.y = it.base.y + (1 - p) * (it.standing ? 6 : 3.5);
        it.holder.visible = t > it.delay;
        if (it.standing) it.holder.rotation.x = (1 - p) * -0.6;
      });
    },
    dispose() { geos.forEach((g) => g.dispose()); paperMat.dispose(); inkMat.dispose(); accMat.dispose(); }
  };
}

/* ---------- Progression : l'empreinte en volume ---------- */
function sceneFootprint(opts) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a958a, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-5, 10, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  sun.shadow.bias = -0.0005; sun.shadow.radius = 3;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.2 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const group = new THREE.Group(); scene.add(group);
  const night = (document.querySelector('.viewport') || {}).dataset && document.querySelector('.viewport').dataset.bg === 'nuit';
  const inkM = new THREE.MeshStandardMaterial({ color: night ? 0xD8D5CC : 0x1b1b1b, roughness: 0.62 });
  const accM = new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.55 });
  const restM = new THREE.MeshStandardMaterial({ color: 0xcfcbc0, roughness: 0.95 });
  const hiM = new THREE.MeshStandardMaterial({ color: 0x6e6a62, roughness: 0.5 });
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const cells = [];
  const data = opts.data || [];
  const W = 16, D = 7, step = 0.56, size = 0.42;
  data.forEach((c) => {
    const h = c.km ? Math.max(0.06, (c.km / 32) * 3.1) : 0.035;
    const m = new THREE.Mesh(box, c.km ? (c.q ? accM : inkM) : restM);
    m.castShadow = !!c.km; m.receiveShadow = true;
    m.position.set((c.w - (W - 1) / 2) * step, 0, (c.d - (D - 1) / 2) * step);
    m.scale.set(size, 0.0001, size);
    m.userData = { ...c, h, base: m.material };
    group.add(m); cells.push(m);
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let drag = null, rotY = -0.62, rotV = 0, hovered = null, idle = 0;
  return {
    scene, camera,
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    pointer(nx, ny, e, type) {
      if (type === 'down') { drag = { x: e.clientX, r: rotY }; idle = 0; }
      if (type === 'up' || type === 'leave') { drag = null; if (type === 'leave' && hovered) { hovered.material = hovered.userData.base; hovered = null; opts.onHover && opts.onHover(null); } }
      if (type === 'move') {
        if (drag) { rotY = drag.r + (e.clientX - drag.x) * 0.012; idle = 0; }
        ndc.set(nx, -ny);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(cells, false)[0];
        const o = hit ? hit.object : null;
        if (o !== hovered) {
          if (hovered) hovered.material = hovered.userData.base;
          hovered = o;
          if (o) o.material = hiM;
          opts.onHover && opts.onHover(o ? o.userData : null, e);
        } else if (o && opts.onHover) opts.onHover(o.userData, e);
      }
    },
    update(t, dt) {
      idle += dt;
      if (!drag && idle > 2.5) rotY += dt * 0.08;
      group.rotation.y += (rotY - group.rotation.y) * 0.12;
      const r = 20;
      camera.position.set(0, r * 0.7, r * 0.72);
      camera.lookAt(0, 0.3, 0);
      cells.forEach((m) => {
        const c = m.userData;
        const p = easeOutBack((t - 0.2 - c.w * 0.07 - c.d * 0.03) / 0.9);
        m.scale.y = Math.max(0.0001, c.h * p);
      });
    },
    dispose() { box.dispose(); inkM.dispose(); accM.dispose(); restM.dispose(); hiM.dispose(); }
  };
}

const builders = { stride: sceneStride, type: sceneType, footprint: sceneFootprint };
let ro = null, slotEl = null, handlers = null;

function snapshotInto(slot) {
  try {
    const c = document.createElement('canvas');
    c.width = renderer.domElement.width; c.height = renderer.domElement.height;
    c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    c.className = 'gl-canvas gl-snap';
    slot.appendChild(c);
  } catch (e) { /* rien */ }
}

function unmount() {
  if (!current) return;
  if (slotEl) {
    snapshotInto(slotEl);
    if (handlers) Object.entries(handlers).forEach(([k, fn]) => slotEl.removeEventListener(k, fn));
  }
  ro && ro.disconnect();
  current.scene.traverse((o) => { if (o.geometry && o.geometry !== strideGeo) o.geometry.dispose(); });
  current.dispose && current.dispose();
  current = null; slotEl = null; handlers = null;
}

function mount(slot, kind, opts = {}) {
  unmount();
  slot.querySelectorAll('.gl-snap').forEach((n) => n.remove());
  const built = builders[kind](opts);
  current = { ...built, t: 0 };
  slotEl = slot;
  slot.appendChild(renderer.domElement);
  const size = () => {
    const w = slot.clientWidth, h = slot.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    current && current.resize(w, h); aDessiner = true;
  };
  ro = new ResizeObserver(size); ro.observe(slot); size();
  const rel = (e) => { const r = slot.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1]; };
  handlers = {
    pointermove: (e) => { const [x, y] = rel(e); current && current.pointer && current.pointer(x, y, e, 'move'); },
    pointerdown: (e) => { const [x, y] = rel(e); current && current.pointer && current.pointer(x, y, e, 'down'); },
    pointerup: (e) => { const [x, y] = rel(e); current && current.pointer && current.pointer(x, y, e, 'up'); },
    pointerleave: (e) => { const [x, y] = rel(e); current && current.pointer && current.pointer(x, y, e, 'leave'); }
  };
  Object.entries(handlers).forEach(([k, fn]) => slot.addEventListener(k, fn));
}

window.TempoGL = { mount, unmount, setSpeed(s) { speed = s; }, ready: true };
window.dispatchEvent(new Event('tempo-gl-ready'));
