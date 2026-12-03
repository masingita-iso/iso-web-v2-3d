import { THREE, stage, chrome, crystals, glyph, discItems, fieldItems, dust, beams, credits, pin, portal, pathPoints, GEO, crystalMaterial, go, isMobile } from './core.js';

chrome();
const S = stage(document.getElementById('gl'));
if (!S) document.documentElement.classList.remove('js');
else build();

function build() {
  const V3 = THREE.Vector3;
  const F0 = new V3(0, 0, 0), F1 = new V3(-12, .5, -20), F2 = new V3(11, 0, -40);
  const defs = [
    { cam: new V3(0, .3, 14), focal: F0, third: [1, .25] },
    { cam: new V3(-6.5, 1.6, -11.5), focal: F1, third: [-1, 0] },
    { cam: new V3(5.5, .6, -27.5), focal: F2, third: [1, 0] },
  ];
  const C = credits(S, defs);
  const labels = document.querySelector('.labels');
  const upd = [];

  /* hero stack: cells light up around the cursor, scatter on click */
  const stack = crystals(GEO.cell, discItems(isMobile() ? 70 : 110, 2.7), { bob: .02 });
  S.scene.add(stack.mesh);
  upd.push(stack);
  beams(S, new V3(0, -.6, -.7), 14, 2.2, 9);
  const lp = new V3();
  S.interact(stack.mesh, {
    enabled: () => C.near(0) > .3,
    onHover: h => {
      if (!h) { stack.st.forEach(s => { s.ht = 0; }); return; }
      stack.mesh.worldToLocal(lp.copy(h.point));
      stack.st.forEach(s => { const d = s.home.distanceTo(lp); s.ht = Math.exp(-d * d * 1.4); });
    },
    onClick: h => stack.burst(h.point, 8),
  });

  /* ambient field, kept clear of the camera path */
  const avoid = pathPoints(defs);
  const field = crystals(GEO.cell, fieldItems(isMobile() ? 150 : 320, [-32, 32, -11, 11, -62, 14], avoid, 4.2), { bob: .2 });
  S.scene.add(field.mesh);
  upd.push(field);
  dust(S, isMobile() ? 700 : 1500, [70, 26, 100], -22);

  /* the four systems: 3D links to each client page */
  const sys = [
    { name: 'Websites', href: 'websites.html', geo: GEO.box, off: [-1.7, 1.3, 0], s: .7 },
    { name: 'Follow-up systems', href: 'follow-up.html', geo: GEO.torus, off: [1.8, 1.2, .6], s: .95 },
    { name: 'CRM', href: 'crm.html', geo: GEO.oct, off: [-1.3, -1.5, .8], s: .9 },
    { name: 'Integrations', href: 'integrations.html', geo: GEO.knot, off: [1.7, -1.4, 0], s: 1 },
  ];
  sys.forEach(s => {
    const g = glyph(s.geo, s.s * .8);
    g.mesh.position.copy(F1).add(new V3(...s.off));
    S.scene.add(g.mesh); upd.push(g);
    const a = document.createElement('a');
    a.className = 'lbl'; a.href = s.href; a.textContent = s.name;
    labels.append(a);
    a.addEventListener('pointerenter', () => g.hover(0));
    a.addEventListener('pointerleave', () => g.hover(-1));
    S.interact(g.mesh, {
      enabled: () => C.near(1) > .4,
      onHover: h => { g.hover(h ? 0 : -1); a.classList.toggle('on', !!h); },
      onClick: () => { g.st[0].boost = 6; go(s.href); },
    });
    pin(S, a, v => v.copy(g.mesh.position).add(new V3(0, -1.1, 0)), () => C.near(1), [-30, 0]);
  });

  /* portal: the way into the brief builder */
  const P = portal(S, F2);
  const pLbl = document.createElement('a');
  pLbl.className = 'lbl'; pLbl.href = 'start.html'; pLbl.textContent = 'Enter: build your brief';
  labels.append(pLbl);
  P.meshes.forEach(m => S.interact(m, {
    enabled: () => C.near(2) > .4,
    onHover: h => { P.hover(!!h); pLbl.classList.toggle('on', !!h); },
    onClick: h => { P.burst(h.point); go('start.html'); },
  }));
  pin(S, pLbl, v => v.copy(F2).add(new V3(-1.2, -3.2, 0)), () => C.near(2), [0, 0]);

  S.onTick((t, dt) => {
    crystalMaterial.uniforms.uTime.value = t;
    upd.forEach(u => u.update(t, dt));
    stack.mesh.rotation.y = S.smooth.x * .25;
    stack.mesh.rotation.x = -S.smooth.y * .15;
  });
}
