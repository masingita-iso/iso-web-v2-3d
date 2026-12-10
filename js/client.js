/* Client pages (websites, follow-up, crm, integrations): signature 3D object, sample gallery, portal. */
import { THREE, stage, chrome, crystals, glyph, fieldItems, dust, credits, pin, portal, reveal, pathPoints, gallery, viewer, wire, GEO, crystalMaterial, go, isMobile } from './core.js';

chrome();
const D = JSON.parse(document.getElementById('data').textContent);
const S = stage(document.getElementById('gl'));
if (!S) document.documentElement.classList.remove('js');
else build();

function build() {
  const V3 = THREE.Vector3;
  const hasWork = D.samples.length > 0;
  const F0 = new V3(0, 0, 0), G = new V3(-14, 0, -22), F2 = new V3(12, 0, hasWork ? -44 : -24);
  const defs = [{ cam: new V3(0, .3, 12.5), focal: F0, third: [1, .2] }];
  if (hasWork) defs.push({ cam: new V3(-14, .7, -10.5), focal: G, third: [1, 0] });
  defs.push({ cam: new V3(F2.x - 5, .6, F2.z + 12), focal: F2, third: [1, 0] });
  const C = credits(S, defs);
  const labels = document.querySelector('.labels');
  const upd = [];
  const featEl = document.querySelector('[data-feat]');
  const featName = document.querySelector('[data-feat-name]');

  /* ---------- signature object: a core crystal with one satellite per feature ---------- */
  const hub = new THREE.Group(); S.scene.add(hub);
  const coreGeo = { websites: GEO.box, followup: GEO.torus, crm: GEO.oct, integrations: GEO.knot }[D.key];
  const core = glyph(coreGeo, D.key === 'integrations' ? 1.1 : 1.05, 1);
  hub.add(core.mesh); upd.push(core);

  const n = D.features.length;
  const layout = i => {
    const a = i / n * Math.PI * 2;
    if (D.key === 'websites') return new V3((i - (n - 1) / 2) * 1.25, Math.abs(i - (n - 1) / 2) * -.35 + 2.3, -Math.abs(i - (n - 1) / 2) * .6);
    if (D.key === 'crm') return new V3(Math.sin(i * 1.3) * .5 + 2.4, 2.4 - i * 1.2, 0);
    return new V3(Math.cos(a) * 3, Math.sin(a) * 2.4, Math.sin(a * 2) * .6);
  };
  const satGeo = { websites: (() => { const g = new THREE.BoxGeometry(1, .62, .06); return g.toNonIndexed(); })(), followup: GEO.cell, crm: GEO.cell, integrations: null }[D.key];
  const intGeos = [GEO.box, GEO.oct, GEO.cell, GEO.ico, GEO.cone, GEO.torus];
  const orbit = new THREE.Group(); hub.add(orbit);
  let sel = -1;
  const sats = D.features.map((f, i) => {
    const g = glyph(satGeo || intGeos[i % intGeos.length], D.key === 'websites' ? .95 : .42, .55);
    g.mesh.position.copy(layout(i));
    orbit.add(g.mesh); upd.push(g);
    const w = wire(S, [new V3(), g.mesh.position.clone().multiplyScalar(.5).add(new V3(0, .25, .2)), g.mesh.position.clone()], .01);
    w.mesh.material.opacity = .25; orbit.add(w.mesh);
    const b = document.createElement('button');
    b.className = 'lbl sat'; b.type = 'button'; b.textContent = f.name; b.setAttribute('aria-pressed', 'false');
    labels.append(b);
    const pick = () => select(i);
    b.addEventListener('click', pick);
    b.addEventListener('pointerenter', () => g.hover(0));
    b.addEventListener('pointerleave', () => { if (sel !== i) g.hover(-1); });
    S.interact(g.mesh, {
      enabled: () => C.near(0) > .4,
      onHover: h => { if (sel !== i) g.hover(h ? 0 : -1); b.classList.toggle('on', !!h); },
      onClick: pick,
    });
    if (isMobile()) { b.classList.add('pick'); pin(S, b, v => g.mesh.getWorldPosition(v), () => C.near(0), [0, 30]); }
    else pin(S, b, v => g.mesh.getWorldPosition(v), () => C.near(0), [14, -14]);
    return { g, b, w };
  });
  function select(i) {
    sel = i;
    sats.forEach((s, j) => {
      const on = j === i;
      s.b.setAttribute('aria-pressed', on);
      s.g.hover(on ? 0 : -1);
      s.w.mesh.material.opacity = on ? .9 : .25;
    });
    sats[i].g.st[0].boost = 5;
    core.st[0].boost = 3;
    featEl.classList.add('out');
    setTimeout(() => { featName.textContent = D.features[i].name; featEl.querySelector('p').textContent = D.features[i].desc; featEl.classList.remove('out'); }, 200);
  }
  S.interact(core.mesh, { enabled: () => C.near(0) > .4, onHover: h => core.hover(h ? 0 : -1), onClick: () => select((sel + 1) % n) });
  // phones show only the picked feature's label, so start with the first one picked
  if (isMobile()) select(0);

  /* ---------- sample gallery ---------- */
  if (hasWork) {
    const open = viewer();
    const gal = gallery(S, D.samples, G, { enabled: () => C.near(1) > .5, reveal: () => Math.min(1, Math.max(0, (C.p - .35) / .45)), onOpen: s => open(s) });
    const el = q => document.querySelector(q);
    const box = el('[data-g]');
    const show = i => {
      const s = D.samples[i];
      box.classList.add('out');
      setTimeout(() => {
        el('[data-g-idx]').innerHTML = `${String(i + 1).padStart(2, '0')}<small> / ${String(D.samples.length).padStart(2, '0')}</small>`;
        el('[data-g-name]').textContent = s.name;
        el('[data-g-desc]').textContent = s.desc;
        el('[data-g-tags]').innerHTML = s.tags.map(t => `<span>${t}</span>`).join('');
        box.classList.remove('out');
      }, 180);
    };
    gal.onChange(show); show(0);
    el('[data-g-prev]').onclick = () => gal.prev();
    el('[data-g-next]').onclick = () => gal.next();
    el('[data-g-open]').onclick = () => open(D.samples[gal.active]);
    addEventListener('keydown', e => {
      if (C.near(1) < .5 || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') gal.next();
      if (e.key === 'ArrowLeft') gal.prev();
    });
    // a small floor under the ring of samples only, fading out at its edge
    const R = 5, base = new THREE.GridHelper(R * 2, 10);
    const grid = new THREE.LineSegments(base.geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Color(0x3ff5e0) }, uR: { value: R } },
      vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 uC;uniform float uR;varying vec2 vP;void main(){float f=1.-smoothstep(uR*.35,uR,length(vP));gl_FragColor=vec4(uC*f*.16,1.);}',
    }));
    grid.position.set(G.x, -2.2, G.z - 5.2); S.scene.add(grid);
    S.onTick(() => { grid.visible = C.p > .5; }); // from the first scene it reads as a streak across the text
  }

  /* ---------- ambient + portal ---------- */
  const field = crystals(GEO.cell, fieldItems(isMobile() ? 120 : 260, [-34, 30, -11, 11, F2.z - 18, 14], pathPoints(defs), 4.5), { bob: .2 });
  S.scene.add(field.mesh); upd.push(field);
  dust(S, isMobile() ? 600 : 1300, [70, 26, 90], -18);

  const P = portal(S, F2, 2.3);
  S.onTick(() => reveal(P.group, (C.p - (defs.length - 2) - .35) / .45));
  const pLbl = document.createElement('a');
  pLbl.className = 'lbl'; pLbl.href = `start.html?need=${D.key}`; pLbl.textContent = 'Enter: build your brief';
  labels.append(pLbl);
  const last = defs.length - 1;
  P.meshes.forEach(m => S.interact(m, {
    enabled: () => C.near(last) > .4,
    onHover: h => { P.hover(!!h); pLbl.classList.toggle('on', !!h); },
    onClick: h => { P.burst(h.point); go(pLbl.href); },
  }));
  pin(S, pLbl, v => v.copy(F2).add(new V3(-1.1, -2.9, 0)), () => C.near(last), [0, 0]);

  S.onTick((t, dt) => {
    crystalMaterial.uniforms.uTime.value = t;
    upd.forEach(u => u.update(t, dt));
    hub.rotation.y = S.smooth.x * .35;
    hub.rotation.x = -S.smooth.y * .2;
    if (D.key === 'followup') orbit.rotation.z = t * .12;
    if (D.key === 'integrations') orbit.rotation.y = Math.sin(t * .2) * .25;
  });
}
