/* ISO v2: shared 3D engine (Three.js). Stage, glass crystals, credits scroll, labels, gallery, page chrome. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE };
const V3 = THREE.Vector3;
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fine = matchMedia('(pointer: fine)').matches;
export const isMobile = () => innerWidth < 760;
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = x => x * x * (3 - 2 * x);
export const COL = { void: 0x04070a, teal: 0x0a1f22, cyan: 0x3ff5e0, aqua: 0xa8fff4, crimson: 0xc8161d };

/* ---------- page chrome: fade-in, page transitions, cursor ---------- */
export function chrome() {
  requestAnimationFrame(() => document.body.classList.add('ready'));
  addEventListener('pageshow', e => { if (e.persisted) document.body.classList.remove('leaving'); });
  menu();
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || a.target || e.metaKey || e.ctrlKey || !/\.html(\?|#|$)/.test(a.getAttribute('href'))) return;
    e.preventDefault();
    go(a.href);
  });
  if (fine && !reduce) {
    const c = document.querySelector('.cursor');
    let x = -99, y = -99, cx = x, cy = y;
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
    const f = () => { cx += (x - cx) * .2; cy += (y - cy) * .2; c.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(f); };
    f();
    document.addEventListener('pointerover', e => document.body.classList.toggle('hot-ui', !!e.target.closest('a,button,input,textarea,select')));
  }
}
/* phone menu: the three-line button opens the page list full screen */
function menu() {
  const nav = document.querySelector('.nav'), list = nav?.querySelector('nav');
  if (!list) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'menu-btn';
  b.setAttribute('aria-label', 'Open menu'); b.setAttribute('aria-expanded', 'false');
  b.innerHTML = '<i></i><i></i><i></i>';
  nav.append(b);
  list.id = 'site-menu'; b.setAttribute('aria-controls', 'site-menu');
  const set = open => {
    nav.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) list.querySelector('a')?.focus();
  };
  b.addEventListener('click', () => set(!nav.classList.contains('open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); b.focus(); } });
  list.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
}

export function go(href) {
  document.body.classList.add('leaving');
  if (window.ISO_INTRO) { window.ISO_INTRO.leave(() => { location.href = href; }); return; }
  setTimeout(() => { location.href = href; }, reduce ? 0 : 420);
}

/* ---------- stage: renderer, bloom, picking, loop ---------- */
export function stage(canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { return null; }
  document.body.classList.add('has-gl');
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // phones run without bloom, so lift exposure and glow to keep them bright
  if (isMobile()) { renderer.toneMappingExposure = 1.7; crystalMat.uniforms.uGain.value = 2.1; }
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.void);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 220);
  const bloomOn = !isMobile();
  let composer, bloom;
  if (bloomOn) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .55, .5, .62);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  const pointer = new THREE.Vector2(0, 0), smooth = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const ticks = [], targets = [];
  let over = false, hovered = null, hit = null, w = 1, h = 1;
  const S = { renderer, scene, camera, pointer, smooth, ray, get w() { return w; }, get h() { return h; }, bloom };

  const resize = () => {
    w = innerWidth; h = innerHeight;
    // phones get a sharp, smooth image (no jagged edges); bloom is off there, so this stays affordable
    renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile() ? 2 : 1.6));
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  addEventListener('pointermove', e => {
    pointer.set(e.clientX / w * 2 - 1, -(e.clientY / h) * 2 + 1);
    over = e.target === canvas;
  }, { passive: true });
  canvas.addEventListener('pointerleave', () => { over = false; });
  canvas.addEventListener('click', e => {
    pointer.set(e.clientX / w * 2 - 1, -(e.clientY / h) * 2 + 1);
    const t = pickNow();
    if (t) t.target.onClick?.(t.hit);
  });

  function pickNow() {
    const live = targets.filter(t => t.enabled());
    if (!live.length) return null;
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(live.map(t => t.object), true);
    if (!hits.length) return null;
    for (const hh of hits) {
      const t = live.find(t => t.object === hh.object || t.object.getObjectById(hh.object.id));
      if (t) return { target: t, hit: hh };
    }
    return null;
  }

  /* register a 3D object as interactive */
  S.interact = (object, o = {}) => targets.push({ object, enabled: o.enabled || (() => true), onHover: o.onHover, onClick: o.onClick });
  S.onTick = f => ticks.push(f);
  S.pickAt = (x, y) => { pointer.set(x / w * 2 - 1, -(y / h) * 2 + 1); return pickNow(); };

  const clock = new THREE.Clock();
  let t = 0, visible = true, frames = 0;
  const html = document.documentElement;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) clock.getDelta(); });
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    // while the intro's void covers the page, draw nothing (two frames first, to compile shaders up front)
    if (frames > 1 && !window.ISO_GL_READY) { window.ISO_GL_READY = true; dispatchEvent(new Event('iso:gl')); }
    if (frames > 1 && html.classList.contains('ii-cover')) { clock.getDelta(); return; }
    frames++;
    const dt = Math.min(clock.getDelta(), .05);
    if (!reduce) t += dt;
    smooth.lerp(pointer, Math.min(1, dt * 4));
    const p = over && fine ? pickNow() : null;
    const nt = p?.target || null;
    if (nt !== hovered) { hovered?.onHover?.(null); hovered = nt; }
    if (nt) nt.onHover?.(p.hit);
    hit = p;
    document.body.classList.toggle('hot', !!nt || document.body.classList.contains('hot-ui'));
    canvas.style.cursor = nt && !fine ? 'pointer' : '';
    for (const f of ticks) f(t, dt);
    composer ? composer.render() : renderer.render(scene, camera);
  });
  return S;
}

/* ---------- glass crystal material (instanced, faceted, fresnel rim, glow) ---------- */
const crystalMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uDeep: { value: new THREE.Color(0x05181a) }, uCyan: { value: new THREE.Color(COL.cyan) },
    uAqua: { value: new THREE.Color(COL.aqua) }, uRed: { value: new THREE.Color(COL.crimson) }, uGain: { value: 1 } },
  vertexShader: `
    attribute float aGlow; attribute float aHover; attribute float aRed;
    varying vec3 vW; varying vec3 vL; varying float vG; varying float vH; varying float vR; varying float vD;
    void main(){
      vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.);
      vW = wp.xyz; vL = position; vG = aGlow; vH = aHover; vR = aRed;
      vec4 mv = viewMatrix * wp; vD = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float uTime,uGain; uniform vec3 uDeep,uCyan,uAqua,uRed;
    varying vec3 vW,vL; varying float vG,vH,vR,vD;
    void main(){
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      vec3 v = normalize(cameraPosition - vW);
      float fr = pow(1. - abs(dot(n, v)), 2.2);
      float facet = .5 + .5 * dot(n, normalize(vec3(.4,.8,.5)));
      float core = pow(clamp(1. - length(vL) * .9, 0., 1.), 1.6);
      float g = vG * (.8 + .2 * sin(uTime * (1.2 + vG * 2.) + vG * 37.)) + vH * 1.4 + (uGain - 1.) * .2;
      vec3 tint = mix(uCyan, uRed, vR);
      vec3 col = uDeep * (.6 + facet * .6) * uGain + (tint * (core * .75 + facet * .12) * g + uAqua * fr * (.18 + g * .6)) * uGain;
      col = mix(col, vec3(.016,.027,.039), 1. - exp(-vD * vD * .00045));
      gl_FragColor = vec4(col, 1.);
    }`
});
export const crystalMaterial = crystalMat;

export const GEO = {
  cell: (() => { const g = new THREE.DodecahedronGeometry(1, 0); g.scale(1, 1, .42); return g; })(),
  ico: new THREE.IcosahedronGeometry(1, 0),
  oct: new THREE.OctahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(.72, .28, 6, 14),
  cone: new THREE.ConeGeometry(.9, 1.6, 5),
  box: (() => { const g = new THREE.BoxGeometry(1.4, 1.4, 1.4); return g.toNonIndexed(); })(),
  knot: new THREE.TorusKnotGeometry(.6, .2, 48, 6),
};

/**
 * Instanced glass crystals with spring physics.
 * items: [{ p:Vector3, s:Vector3|number, r:Euler, glow, red }]
 */
export function crystals(geo, items, o = {}) {
  const n = items.length, g = geo.clone();
  const attr = () => new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  const aGlow = attr(), aHover = attr(), aRed = attr();
  g.setAttribute('aGlow', aGlow); g.setAttribute('aHover', aHover); g.setAttribute('aRed', aRed);
  const mesh = new THREE.InstancedMesh(g, crystalMat, n);
  mesh.frustumCulled = false;
  const st = items.map((it, i) => {
    aGlow.array[i] = it.glow ?? .6; aRed.array[i] = it.red || 0;
    return { home: it.p.clone(), off: new V3(), vel: new V3(), rot: it.r ? it.r.clone() : new THREE.Euler(),
      s: it.s instanceof V3 ? it.s.clone() : new V3(1, 1, 1).multiplyScalar(it.s ?? 1),
      h: 0, ht: 0, ph: Math.random() * 6.28, spin: 0, boost: 0 };
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new V3(), sc = new V3();
  const bob = o.bob ?? .05, spinRate = o.spin ?? 0;
  function update(t, dt) {
    for (let i = 0; i < n; i++) {
      const s = st[i];
      s.vel.addScaledVector(s.off, -38 * dt);
      s.vel.multiplyScalar(Math.exp(-3.6 * dt));
      s.off.addScaledVector(s.vel, dt);
      s.h += (s.ht - s.h) * Math.min(1, dt * 7);
      s.spin += dt * spinRate * (.35 + s.h * 2.4 + s.boost);
      s.boost *= Math.exp(-dt * 2);
      aHover.array[i] = s.h;
      e.set(s.rot.x + Math.sin(t * .5 + s.ph) * .1 + s.vel.y * .08, s.rot.y + s.spin + Math.cos(t * .4 + s.ph) * .1 + s.vel.x * .08, s.rot.z);
      q.setFromEuler(e);
      pos.copy(s.home).add(s.off);
      pos.y += Math.sin(t * .7 + s.ph) * bob;
      sc.copy(s.s).multiplyScalar(1 + s.h * .14);
      m.compose(pos, q, sc);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    aHover.needsUpdate = true;
  }
  update(0, 0);
  mesh.computeBoundingSphere();
  const local = new V3();
  return {
    mesh, st, update,
    hover(id) { st.forEach((s, i) => { s.ht = i === id ? 1 : 0; }); },
    burst(worldPoint, power = 6) {
      mesh.worldToLocal(local.copy(worldPoint));
      st.forEach(s => {
        const d = s.home.clone().add(s.off).sub(local);
        const len = d.length() + .7;
        d.normalize(); d.z += .9;
        s.vel.addScaledVector(d, power / len);
      });
    },
    glow(i, v) { aGlow.array[i] = v; aGlow.needsUpdate = true; },
  };
}

/* single interactive crystal (a "glyph"). An invisible sphere covers it, so pointing at a hole
   (the ring, the knot) still counts as pointing at the shape and the hover does not drop. */
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
export function glyph(geo, size, glow = .9) {
  const g = crystals(geo, [{ p: new V3(), s: size, glow }], { spin: 1, bob: .12 });
  geo.computeBoundingSphere();
  g.mesh.add(new THREE.Mesh(new THREE.SphereGeometry(geo.boundingSphere.radius * size * 1.05, 16, 12), hitMat));
  return g;
}

/* phyllotaxis disc of cells, slightly domed (the hero "stack") */
export function discItems(n, R, dome = .1) {
  const out = [], cell = R * Math.sqrt(Math.PI / n) * .44;
  for (let i = 0; i < n; i++) {
    const r = R * Math.sqrt((i + .5) / n), a = i * 2.39996;
    const p = new V3(Math.cos(a) * r + rand(-.05, .05), Math.sin(a) * r * 1.1 + rand(-.05, .05), -r * r * dome);
    out.push({ p, s: new V3(cell * rand(.8, 1.15), cell * rand(.8, 1.15), cell * rand(.8, 1.3)),
      r: new THREE.Euler(rand(-.25, .25), rand(-.25, .25), rand(0, 6.28)), glow: Math.pow(Math.random(), 1.8) * .95 + .08, red: Math.random() < .02 ? 1 : 0 });
  }
  return out;
}

/* ambient field of dim cells, kept clear of a set of points */
export function fieldItems(n, box, avoid = [], clear = 4) {
  const out = [], p = new V3();
  let guard = 0;
  while (out.length < n && guard++ < n * 30) {
    p.set(rand(box[0], box[1]), rand(box[2], box[3]), rand(box[4], box[5]));
    if (avoid.some(a => a.distanceTo(p) < clear)) continue;
    const s = rand(.12, .38);
    out.push({ p: p.clone(), s: new V3(s, s, s * rand(.6, 1.2)), r: new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)), glow: rand(.03, .2) });
  }
  return out;
}

/* dust motes (the "stars"). Stars near a hovered item on screen gather and orbit it.
   S.gather(worldVec3 | null) sets the 3D target; hovering a button or label gathers them there too. */
export function dust(S, count = 1400, spread = [60, 24, 120], zOff = -40) {
  const mob = isMobile();
  count = Math.round(count * 1.3);
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = rand(-.5, .5) * spread[0];
    pos[i * 3 + 1] = rand(-.5, .5) * spread[1];
    pos[i * 3 + 2] = rand(-.5, .5) * spread[2] + zOff;
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uA: { value: new V3() }, uK: { value: 0 }, uAsp: { value: 1 }, uScale: { value: 400 }, uTight: { value: 0 },
      uSize: { value: mob ? .075 : .05 }, uAlpha: { value: mob ? .9 : .6 }, uC: { value: new THREE.Color(COL.aqua) } },
    vertexShader: `
      attribute float aSeed; uniform float uT,uK,uAsp,uScale,uSize,uTight; uniform vec3 uA; varying float vW;
      void main(){
        vec4 wp = modelMatrix * vec4(position,1.);
        mat4 vp = projectionMatrix * viewMatrix;
        vec4 ca = vp * vec4(uA,1.), cp = vp * wp;
        vec2 d = (cp.xy / cp.w - ca.xy / ca.w) * vec2(uAsp, 1.);
        float w = uK * exp(-dot(d, d) * mix(2.2, 4.5, uTight)) * step(0., cp.w) * step(0., ca.w);
        w = smoothstep(.04, .9, w * (1.15 - aSeed * .3));
        float ang = uT * (.5 + aSeed * .9) + aSeed * 40.;
        float rad = mix(.55 + aSeed * 1.5, .07 + aSeed * .4, uTight);
        vec3 o = vec3(cos(ang) * rad, sin(ang * 1.3 + aSeed * 6.) * rad * .55, sin(ang) * rad);
        vec3 p = mix(wp.xyz, uA + o, w);
        vec4 mv = viewMatrix * vec4(p, 1.);
        vW = w;
        gl_PointSize = uSize * uScale / -mv.z * (1. + w * mix(1.6, .5, uTight));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uC; uniform float uAlpha; varying float vW;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .1, d) * (uAlpha + vW * .6);
        gl_FragColor = vec4(uC * a * (1. + vW), 1.);
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  S.scene.add(pts);

  /* gather targets: a 3D object set by the page, or the DOM control under the pointer */
  let target3 = null, dom = null, hold = null;
  const goal = new V3(), tmp = new V3();
  S.gather = v => { target3 = v ? (target3 || new V3()).copy(v) : null; };
  document.addEventListener('pointerover', e => { dom = e.target.closest?.('.btn,.lbl,.nav ul a') || null; });
  document.addEventListener('pointerleave', () => { dom = null; });
  /* press on empty space: stars bunch at the pointer; drag: they follow; release: they go home */
  const canvas = S.renderer.domElement;
  canvas.addEventListener('pointerdown', e => {
    if (S.dragLock || S.pickAt(e.clientX, e.clientY)) return;
    hold = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  addEventListener('pointermove', e => { if (hold && e.pointerId === hold.id) { hold.x = e.clientX; hold.y = e.clientY; } }, { passive: true });
  const release = e => { if (hold && (!e || e.pointerId === hold.id)) hold = null; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', () => release());
  const screenAt = (x, y, depth) => {
    tmp.set(x / S.w * 2 - 1, -(y / S.h) * 2 + 1, .5).unproject(S.camera);
    return goal.copy(S.camera.position).add(tmp.sub(S.camera.position).normalize().multiplyScalar(depth));
  };
  /* short trail of sparks left behind a dragged cluster */
  const TN = 90, tPos = new Float32Array(TN * 3), tLife = new Float32Array(TN);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tg.setAttribute('aLife', new THREE.BufferAttribute(tLife, 1));
  const tMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uScale: mat.uniforms.uScale, uSize: mat.uniforms.uSize, uC: mat.uniforms.uC },
    vertexShader: `attribute float aLife; uniform float uScale,uSize; varying float vL;
      void main(){ vL = aLife; vec4 mv = viewMatrix * vec4(position,1.);
        gl_PointSize = uSize * uScale / -mv.z * (.4 + aLife * 1.3); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; varying float vL;
      void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uC * smoothstep(.5, .1, d) * vL * vL * .9, 1.); }`,
  });
  const trail = new THREE.Points(tg, tMat);
  trail.frustumCulled = false;
  S.scene.add(trail);
  let head = 0, prevSet = false;
  const prev = new V3();
  function trailStep(anchor, dt) {
    for (let i = 0; i < TN; i++) tLife[i] = Math.max(0, tLife[i] - dt * 1.7);
    if (anchor) {
      if (!prevSet) { prev.copy(anchor); prevSet = true; }
      const moved = prev.distanceTo(anchor), n = reduce ? 0 : Math.min(8, Math.ceil(moved / .07));
      if (moved > .015) for (let j = 0; j < n; j++) {
        const f = (j + 1) / n;
        tPos[head * 3] = prev.x + (anchor.x - prev.x) * f + rand(-.07, .07);
        tPos[head * 3 + 1] = prev.y + (anchor.y - prev.y) * f + rand(-.07, .07);
        tPos[head * 3 + 2] = prev.z + (anchor.z - prev.z) * f + rand(-.07, .07);
        tLife[head] = 1; head = (head + 1) % TN;
      }
      prev.copy(anchor);
    } else prevSet = false;
    tg.attributes.position.needsUpdate = true;
    tg.attributes.aLife.needsUpdate = true;
  }
  let k = 0, tight = 0, first = true;
  S.onTick((t, dt) => {
    pts.rotation.y = t * .006; pts.position.y = Math.sin(t * .1) * .3;
    pts.updateMatrixWorld();
    const u = mat.uniforms;
    u.uT.value = t; u.uAsp.value = S.w / S.h;
    u.uScale.value = S.h * S.renderer.getPixelRatio() / 2;
    let want = 0, follow = 5;
    if (hold) { screenAt(hold.x, hold.y, 8); want = 1; follow = 9; }
    else if (target3) { goal.copy(target3); want = 1; }
    else if (dom && dom.isConnected && getComputedStyle(dom).visibility !== 'hidden') {
      const r = dom.getBoundingClientRect();
      screenAt(r.left + r.width / 2, r.top + r.height / 2, 9);
      want = .85;
    }
    if (want) { if (first || k < .02) u.uA.value.copy(goal); else u.uA.value.lerp(goal, Math.min(1, dt * follow)); first = false; }
    k += (want - k) * Math.min(1, dt * (want > k ? 2.6 : 1.8));
    u.uK.value = k;
    // a pressed cluster is small; hover gathers stay wide. On release it keeps its size while the stars go home
    if (want) tight += ((hold ? 1 : 0) - tight) * Math.min(1, dt * 8);
    u.uTight.value = tight;
    trailStep(hold ? u.uA.value : null, dt);
  });
  return pts;
}

/* light beams rising behind an object */
export function beams(S, center, count = 16, radius = 2.6, height = 9) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uC: { value: new THREE.Color(COL.cyan) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aSeed;varying vec2 vUv;varying float vS;void main(){vUv=uv;vS=aSeed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uTime;uniform vec3 uC;varying vec2 vUv;varying float vS;
      void main(){float edge=1.-abs(vUv.x-.5)*2.;float fade=pow(1.-vUv.y,1.6)*smoothstep(0.,.08,vUv.y);
      float pulse=.55+.45*sin(vUv.y*14.-uTime*(1.2+vS)+vS*20.);
      gl_FragColor=vec4(uC*edge*edge*fade*pulse*.55,1.);}`
  });
  const grp = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const g = new THREE.PlaneGeometry(rand(.04, .16), height * rand(.6, 1));
    g.translate(0, g.parameters.height / 2, 0);
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(4).fill(Math.random()), 1));
    const b = new THREE.Mesh(g, mat);
    const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * radius;
    b.position.set(Math.cos(a) * r, Math.sin(a) * r * .8 - 1, rand(-1.2, -.3));
    grp.add(b);
  }
  grp.position.copy(center);
  S.scene.add(grp);
  S.onTick(t => { mat.uniforms.uTime.value = t; });
  return grp;
}

/* glowing line through points */
export function wire(S, points, radius = .018, color = COL.cyan) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, radius, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .75 }));
  S.scene.add(mesh);
  return { mesh, curve };
}


/* camera-path sample points (to keep ambient cells off the flight path) */
export function pathPoints(defs, steps = 40) {
  const out = defs.map(d => d.focal);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps * (defs.length - 1), a = defs[Math.floor(f)], b = defs[Math.min(Math.floor(f) + 1, defs.length - 1)];
    out.push(new V3().lerpVectors(a.cam, b.cam, f % 1));
  }
  return out;
}

/* portal: ring of cells around a glowing core; the way into the brief builder */
export function portal(S, pos, R = 2.6) {
  const group = new THREE.Group(); group.position.copy(pos); S.scene.add(group);
  const items = [];
  const k = Math.round(R * 21);
  for (let i = 0; i < k; i++) {
    const a = i / k * Math.PI * 2;
    items.push({ p: new V3(Math.cos(a) * R, Math.sin(a) * R, 0), s: new V3(.26, .26, .2), r: new THREE.Euler(0, 0, a), glow: .5 + (i % 3) * .2, red: i % 9 === 0 ? 1 : 0 });
  }
  const ring = crystals(GEO.cell, items, { bob: .02 });
  const core = crystals(GEO.cell, discItems(Math.round(R * 15), R * .62, .05), { bob: .02 });
  group.add(ring.mesh, core.mesh);
  let hot = 0, tgt = 0;
  S.onTick((t, dt) => {
    hot += (tgt - hot) * Math.min(1, dt * 6);
    ring.update(t, dt); core.update(t, dt);
    ring.mesh.rotation.z = t * .12 + hot * t * .4;
    ring.st.forEach(s => { s.ht = hot * .8; });
    core.st.forEach(s => { s.ht = hot; });
    group.rotation.y = S.smooth.x * .3;
  });
  return {
    group, meshes: [ring.mesh, core.mesh],
    hover(on) { tgt = on ? 1 : 0; },
    burst(p) { core.burst(p, 9); ring.burst(p, 5); },
  };
}

/* ---------- composition: place a focal point on a rule-of-thirds intersection ---------- */
const _f = new V3(), _r = new V3(), _u = new V3(), _up = new V3(0, 1, 0), _t = new V3(), _c = new V3();
export function aim(S, camPos, focal, sx, sy, parallax = .35) {
  const cam = S.camera;
  // pull back on narrow screens so the subject still fits
  const k = clamp(1.25 / cam.aspect, 1, 2.1);
  _c.subVectors(camPos, focal).multiplyScalar(k).add(focal);
  _f.subVectors(focal, _c).normalize();
  _r.crossVectors(_f, _up).normalize();
  _u.crossVectors(_r, _f);
  _c.addScaledVector(_r, S.smooth.x * parallax).addScaledVector(_u, S.smooth.y * parallax * .6);
  const d = _c.distanceTo(focal);
  const H = d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), W = H * cam.aspect;
  _t.copy(focal).addScaledVector(_r, -sx * W / 3).addScaledVector(_u, -sy * H / 3);
  cam.position.copy(_c);
  cam.lookAt(_t);
}

/* world point that shows at screen fraction (sx, sy) when the camera rests on a pose,
   on the plane through the pose's focal point. Used to lay out phones by screen position. */
export function screenPoint(S, pose, sx, sy, out = new V3()) {
  const keep = S.smooth.clone();
  S.smooth.set(0, 0);
  aim(S, pose.cam, pose.focal, pose.third[0], pose.third[1]);
  S.smooth.copy(keep);
  const cam = S.camera;
  cam.updateMatrixWorld();
  const dir = cam.getWorldDirection(new V3());
  const ray = new V3(sx * 2 - 1, -(sy * 2 - 1), .5).unproject(cam).sub(cam.position).normalize();
  const d = _t.copy(pose.focal).sub(cam.position).dot(dir) / ray.dot(dir);
  return out.copy(cam.position).addScaledVector(ray, d);
}

/* ---------- scroll "credits": one scene per section, camera flies between ---------- */
export function credits(S, defs) {
  const els = [...document.querySelectorAll('.credit')];
  const hudN = document.querySelector('[data-scene]'), hudBar = document.querySelector('.hud .bar');
  const cue = document.querySelector('.scroll-cue'), hint = document.querySelector('.hint');
  let p = 0, pp = 0;
  const P = new V3(), F = new V3();
  const read = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    p = max > 0 ? scrollY / max * (defs.length - 1) : 0;
  };
  addEventListener('scroll', read, { passive: true });
  read(); pp = p;
  snap(defs.length);
  const api = { get p() { return pp; }, near: i => clamp(1 - Math.abs(pp - i) * 1.6, 0, 1) };
  S.onTick((t, dt) => {
    pp = reduce ? p : pp + (p - pp) * Math.min(1, dt * 3.2);
    const i0 = Math.floor(pp), i1 = Math.min(i0 + 1, defs.length - 1), f = ease(pp - i0);
    const a = defs[i0], b = defs[i1], mob = isMobile();
    P.lerpVectors(a.cam, b.cam, f);
    F.lerpVectors(a.focal, b.focal, f);
    const ta = mob ? [0, 1] : a.third, tb = mob ? [0, 1] : b.third;
    aim(S, P, F, ta[0] + (tb[0] - ta[0]) * f, ta[1] + (tb[1] - ta[1]) * f);
    els.forEach((el, i) => {
      const o = clamp(1 - Math.abs(pp - i) * 2.4, 0, 1);
      el.style.opacity = o;
      el.style.visibility = o < .02 ? 'hidden' : 'visible';
      el.style.transform = `translateY(${(i - pp) * 60}px)`;
    });
    if (hudN) hudN.textContent = String(Math.round(pp) + 1).padStart(2, '0');
    hudBar?.style.setProperty('--p', pp / (defs.length - 1));
    const co = clamp(1 - pp * 3, 0, 1);
    if (cue) cue.style.opacity = co;
    if (hint) hint.style.opacity = co;
  });
  return api;
}

/* ---------- scene snapping: one gesture moves exactly one scene ----------
   Wheel, swipe and keys each step to the next or previous scene and the page glides there.
   Trackpad and touch momentum that arrives after the step is ignored, so a scene cannot be skipped. */
function snap(n) {
  if (n < 2) return;
  const max = () => document.documentElement.scrollHeight - innerHeight;
  const at = () => clamp(Math.round(scrollY / Math.max(1, max()) * (n - 1)), 0, n - 1);
  let cur = at(), anim = null, quietUntil = 0, lastWheel = 0, acc = 0;
  const free = () => document.body.classList.contains('menu-open') || document.querySelector('.viewer.open');
  function goTo(i) {
    i = clamp(i, 0, n - 1);
    if (i === cur && !anim) return;
    cur = i;
    const from = scrollY, to = max() * i / (n - 1), t0 = performance.now(), dur = reduce ? 0 : 1100;
    cancelAnimationFrame(anim);
    const step = now => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      scrollTo(0, from + (to - from) * e);
      if (k < 1) anim = requestAnimationFrame(step);
      else { anim = null; quietUntil = performance.now() + 450; }
    };
    anim = requestAnimationFrame(step);
  }
  addEventListener('wheel', e => {
    if (free() || e.ctrlKey) return;
    e.preventDefault();
    const now = performance.now(), gap = now - lastWheel;
    lastWheel = now;
    // still gliding, or momentum from the last gesture still arriving: ignore it
    if (anim || now < quietUntil) { if (gap < 220) quietUntil = Math.max(quietUntil, now + 160); return; }
    if (gap > 220) acc = 0;
    acc += e.deltaY;
    if (Math.abs(acc) > 24) { goTo(cur + Math.sign(acc)); acc = 0; }
  }, { passive: false });
  let ty = null, tx = 0;
  addEventListener('touchstart', e => { if (!free()) { ty = e.touches[0].clientY; tx = e.touches[0].clientX; } }, { passive: true });
  addEventListener('touchmove', e => { if (ty !== null && !free() && e.cancelable && e.touches.length === 1) e.preventDefault(); }, { passive: false });
  addEventListener('touchend', e => {
    if (ty === null) return;
    const dy = ty - e.changedTouches[0].clientY, dx = tx - e.changedTouches[0].clientX;
    ty = null;
    if (!anim && Math.abs(dy) > 44 && Math.abs(dy) > Math.abs(dx)) goTo(cur + Math.sign(dy));
  });
  addEventListener('keydown', e => {
    if (free() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const d = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(n - 1); }
    else if (d) { e.preventDefault(); if (!anim) goTo(cur + d); }
  });
  // scrollbar drags or anchor jumps: settle on the nearest scene once scrolling stops
  let idle;
  addEventListener('scroll', () => {
    if (anim) return;
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (anim) return;
      const i = at();
      if (Math.abs(scrollY - max() * i / (n - 1)) < 2) { cur = i; return; }
      cur = -1; goTo(i);
    }, 160);
  }, { passive: true });
  addEventListener('resize', () => { if (!anim) scrollTo(0, max() * cur / (n - 1)); });
}

/* ---------- HTML labels pinned to 3D points ---------- */
const _v = new V3();
export function pin(S, el, getWorld, visible = () => 1, off = [18, -18]) {
  let bw = 0, frame = 0;
  S.onTick(() => {
    getWorld(_v); _v.project(S.camera);
    const o = _v.z < 1 ? visible() : 0;
    el.style.opacity = o;
    el.style.visibility = o < .05 ? 'hidden' : 'visible';
    if (o < .05) return;
    // keep every label fully on screen (centred labels use translate -50%)
    if (!bw || frame++ % 30 === 0) bw = el.offsetWidth;
    const centred = el.classList.contains('pick'), m = 10;
    let x = (_v.x * .5 + .5) * S.w + off[0];
    x = centred ? clamp(x, bw / 2 + m, S.w - bw / 2 - m) : clamp(x, m, S.w - bw - m);
    el.style.transform = `translate(${x}px,${(-_v.y * .5 + .5) * S.h + off[1]}px)`;
  });
}

/* ---------- 3D gallery ring of sample screens ---------- */
export function gallery(S, samples, center, o = {}) {
  const R = o.radius ?? 5.2, n = samples.length, step = Math.PI * 2 / Math.max(n, 3);
  const grp = new THREE.Group(); grp.position.copy(center); S.scene.add(grp);
  const loader = new THREE.TextureLoader();
  const side = new THREE.MeshBasicMaterial({ color: 0x0a1f22 });
  const slabs = samples.map((s, i) => {
    const tex = loader.load(s.img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const front = new THREE.MeshBasicMaterial({ map: tex, color: 0xb4bcbc, toneMapped: false, transparent: true });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.25, .09), [side, side, side, side, front, side]);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: COL.cyan, transparent: true, opacity: .35 }));
    mesh.add(edge);
    const holder = new THREE.Group(); holder.add(mesh); grp.add(holder);
    return { holder, mesh, edge, front, h: 0, ht: 0, i };
  });
  let theta = 0, target = 0, active = 0, vel = 0, drag = null;
  const listeners = [];
  const norm = i => ((i % n) + n) % n;
  const api = {
    group: grp, get active() { return active; },
    onChange: f => listeners.push(f),
    go(i) { target = -i * step; },
    next() { api.go(Math.round(-target / step) + 1); },
    prev() { api.go(Math.round(-target / step) - 1); },
  };
  const enabled = o.enabled || (() => true);
  slabs.forEach(sl => S.interact(sl.mesh, {
    enabled,
    onHover: hit => { slabs.forEach(x => { x.ht = x === sl && hit ? 1 : 0; }); },
    onClick: () => {
      if (sl.i === active) o.onOpen?.(samples[sl.i], sl.i);
      else {
        // rotate the shortest way to the clicked screen
        const cur = Math.round(-target / step);
        let d = norm(sl.i - norm(cur)); if (d > n / 2) d -= n;
        api.go(cur + d);
      }
    },
  }));
  const canvas = S.renderer.domElement;
  canvas.addEventListener('pointerdown', e => { if (enabled()) { drag = { x: e.clientX, t: target, moved: 0 }; S.dragLock = true; } });
  addEventListener('pointerup', () => { S.dragLock = false; });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x; drag.moved = Math.abs(dx);
    target = drag.t + dx / S.w * Math.PI * 1.6;
  });
  addEventListener('pointerup', () => { if (drag && drag.moved > 4) target = Math.round(target / step) * step; drag = null; });

  S.onTick((t, dt) => {
    const shown = o.reveal ? o.reveal() : 1;
    grp.visible = shown > .02;
    const k = reduce ? 1 : Math.min(1, dt * 5);
    vel = (target - theta) * k; theta += vel;
    const a = norm(Math.round(-theta / step));
    if (a !== active) { active = a; listeners.forEach(f => f(active)); }
    slabs.forEach((sl, i) => {
      const ang = i * step + theta;
      sl.holder.position.set(Math.sin(ang) * R, Math.sin(t * .6 + i) * .06, Math.cos(ang) * R - R);
      sl.holder.rotation.y = ang * .85;
      sl.h += (sl.ht - sl.h) * Math.min(1, dt * 8);
      const front = Math.max(0, Math.cos(ang));
      sl.mesh.rotation.x = -S.smooth.y * .12 * sl.h;
      sl.mesh.rotation.y = S.smooth.x * .18 * sl.h - vel * 2;
      sl.mesh.scale.setScalar(.82 + front * .2 + sl.h * .05);
      sl.front.opacity = (.35 + front * .65) * shown;
      sl.edge.material.opacity = (.15 + front * .35 + sl.h * .5) * shown;
    });
  });
  return api;
}

/* ---------- full-screen live viewer for samples ---------- */
export function viewer() {
  const v = document.createElement('div');
  v.className = 'viewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Live sample');
  v.innerHTML = `<header><span class="mono" data-v-title></span><div class="row" style="margin:0;gap:10px">
    <a class="btn" data-v-open target="_blank" rel="noopener">New tab<span class="ico">&#8599;</span></a>
    <button class="x" data-v-close aria-label="Close">&#10005;</button></div></header><iframe title="Live sample"></iframe>`;
  document.body.append(v);
  const f = v.querySelector('iframe');
  let last = null;
  const close = () => { v.classList.remove('open'); setTimeout(() => { f.src = 'about:blank'; }, 450); last?.focus(); };
  v.querySelector('[data-v-close]').onclick = close;
  addEventListener('keydown', e => { if (e.key === 'Escape' && v.classList.contains('open')) close(); });
  return s => {
    last = document.activeElement;
    v.querySelector('[data-v-title]').textContent = s.name;
    v.querySelector('[data-v-open]').href = s.url;
    f.src = s.url;
    v.classList.add('open');
    v.querySelector('[data-v-close]').focus();
  };
}
