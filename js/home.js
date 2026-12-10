import { THREE, stage, chrome, crystals, glyph, discItems, fieldItems, dust, credits, pin, portal, reveal, pathPoints, screenPoint, GEO, crystalMaterial, go, isMobile } from './core.js';

chrome();
const S = stage(document.getElementById('gl'));
if (!S) document.documentElement.classList.remove('js');
else build();

function build() {
  const V3 = THREE.Vector3;
  const F0 = new V3(0, 0, 0), F1 = new V3(-12, .5, -20), F2 = new V3(11, 0, -40);
  const defs = [
    { cam: new V3(0, .4, isMobile() ? 12.5 : 16.5), focal: F0, third: [1, .2] },
    { cam: new V3(-6.5, 1.6, -11.5), focal: F1, third: [-1, 0] },
    { cam: new V3(5.5, .6, -27.5), focal: F2, third: [1, 0] },
  ];
  const C = credits(S, defs);
  const labels = document.querySelector('.labels');
  const upd = [];

  /* hero stack: cells light up around the cursor, scatter on click */
  const stack = crystals(GEO.cell, discItems(isMobile() ? 64 : 92, 2.7), { bob: .02 });
  S.scene.add(stack.mesh);
  upd.push(stack);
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
  const field = crystals(GEO.cell, fieldItems(isMobile() ? 110 : 210, [-32, 32, -11, 11, -62, 14], avoid, 5.2), { bob: .2 });
  S.scene.add(field.mesh);
  upd.push(field);
  dust(S, isMobile() ? 700 : 1500, [70, 26, 100], -22);

  /* the four systems: the spinning shapes are the picker, each one opens its page */
  const sys = [
    { name: 'Websites', href: 'websites.html', geo: GEO.box, off: [-1.9, 1.45, 0], s: .7 },
    { name: 'Follow-up', href: 'follow-up.html', geo: GEO.torus, off: [2, 1.35, .6], s: .95 },
    { name: 'CRM', href: 'crm.html', geo: GEO.oct, off: [-1.5, -1.65, .8], s: .9 },
    { name: 'Integrations', href: 'integrations.html', geo: GEO.knot, off: [1.9, -1.55, 0], s: 1 },
  ];
  const pick = (g, href) => { g.st[0].boost = 8; g.hover(0); S.gather(g.mesh.position); setTimeout(() => go(href), 380); };
  // phones: a clean 2 x 2 grid in the top half of the screen, text below it
  const mob = isMobile(), cells = [[.27, .2], [.73, .2], [.27, .44], [.73, .44]];
  const shapes = [];
  const placeOne = i => {
    const m = shapes[i].mesh;
    if (mob) screenPoint(S, { cam: defs[1].cam, focal: F1, third: [0, 1] }, cells[i][0], cells[i][1], m.position);
    else m.position.copy(F1).add(new V3(...sys[i].off));
  };
  if (mob) addEventListener('resize', () => setTimeout(() => shapes.forEach((_, i) => placeOne(i)), 50));
  sys.forEach((s, i) => {
    const g = glyph(s.geo, s.s * (mob ? 1.15 : .88));
    shapes.push(g); placeOne(i);
    S.scene.add(g.mesh); upd.push(g);
    const a = document.createElement('a');
    a.className = 'lbl pick'; a.href = s.href;
    a.innerHTML = `<span class="n">0${i + 1}</span>${s.name}`;
    labels.append(a);
    const on = v => { g.hover(v ? 0 : -1); a.classList.toggle('on', v); S.gather(v ? g.mesh.position : null); };
    a.addEventListener('pointerenter', () => on(true));
    a.addEventListener('pointerleave', () => on(false));
    a.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); pick(g, s.href); });
    S.interact(g.mesh, {
      enabled: () => C.near(1) > .4,
      onHover: h => on(!!h),
      onClick: () => pick(g, s.href),
    });
    if (mob) pin(S, a, v => v.copy(g.mesh.position), () => C.near(1), [0, 54]);
    else pin(S, a, v => v.copy(g.mesh.position).add(new V3(0, -1.35, 0)), () => C.near(1), [0, 0]);
    // shapes grow in only when the picker scene comes up, so the hero stays clear
    S.onTick(() => {
      const v = Math.min(1, Math.max(0, (C.p - .35 - i * .04) / .45)), e = v * v * (3 - 2 * v);
      g.mesh.scale.setScalar(Math.max(.001, e));
      g.mesh.visible = e > .01;
    });
  });

  /* portal: the way into the brief builder */
  const P = portal(S, F2);
  S.onTick(() => reveal(P.group, (C.p - 1.35) / .45));
  const pLbl = document.createElement('a');
  pLbl.className = 'lbl'; pLbl.href = 'start.html'; pLbl.textContent = 'Enter: build your brief';
  labels.append(pLbl);
  P.meshes.forEach(m => S.interact(m, {
    enabled: () => C.near(2) > .4,
    onHover: h => { P.hover(!!h); pLbl.classList.toggle('on', !!h); S.gather(h ? F2 : null); },
    onClick: h => { P.burst(h.point); S.gather(F2); setTimeout(() => go('start.html'), 300); },
  }));
  pLbl.addEventListener('pointerenter', () => { P.hover(true); S.gather(F2); });
  pLbl.addEventListener('pointerleave', () => { P.hover(false); S.gather(null); });
  if (mob) pLbl.classList.add('pick');
  pin(S, pLbl, v => v.copy(F2).add(new V3(mob ? 0 : -1.2, -3.2, 0)), () => C.near(2), [0, 0]);

  S.onTick((t, dt) => {
    crystalMaterial.uniforms.uTime.value = t;
    upd.forEach(u => u.update(t, dt));
    stack.mesh.rotation.y = S.smooth.x * .25;
    stack.mesh.rotation.x = -S.smooth.y * .15;
  });
}
