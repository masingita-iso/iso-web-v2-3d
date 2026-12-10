/* Brief builder: pick needs in 3D (they orbit the core), add details, brief ends on the site. */
import { THREE, stage, chrome, crystals, glyph, discItems, fieldItems, dust, beams, pin, aim, screenPoint, GEO, crystalMaterial, isMobile } from './core.js';

// Optional: a form endpoint (e.g. a Formspree URL) so briefs also reach the team's inbox. Empty = brief stays on the site.
const ENDPOINT = '';

chrome();
const NEEDS = [
  { key: 'websites', name: 'Website', short: 'Website', geo: GEO.box, s: .45 },
  { key: 'followup', name: 'Follow-up system', short: 'Follow-up', geo: GEO.torus, s: .56 },
  { key: 'crm', name: 'CRM', short: 'CRM', geo: GEO.oct, s: .55 },
  { key: 'integrations', name: 'Integration', short: 'Integration', geo: GEO.knot, s: .6 },
];
const chosen = new Set((new URLSearchParams(location.search).get('need') || '').split(',').filter(k => NEEDS.some(n => n.key === k)));
const $ = s => document.querySelector(s);
const picked = $('.picked');
const nameOf = k => NEEDS.find(n => n.key === k).name;
const chips = () => chosen.size ? [...chosen].map(k => `<span>${nameOf(k)}</span>`).join('') : '<em>Nothing picked yet. Touch a crystal.</em>';
const render = () => {
  picked.innerHTML = chips();
  btns.forEach((b, i) => b.setAttribute('aria-pressed', chosen.has(NEEDS[i].key)));
};

/* the toggles are real buttons: pinned to the 3D crystals, or listed in the panel without WebGL */
const btns = NEEDS.map(n => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'lbl'; b.textContent = isMobile() ? n.short : n.name;
  b.onclick = () => toggle(n.key);
  return b;
});
let onToggle = () => {};
function toggle(k) { chosen.has(k) ? chosen.delete(k) : chosen.add(k); render(); onToggle(k); }

const S = stage(document.getElementById('gl'));
if (S) build3d();
else btns.forEach(b => { b.style.opacity = 1; b.style.position = 'static'; $('.needs').append(b); });
render();

function build3d() {
  const V3 = THREE.Vector3;
  const F = new V3(0, 0, 0), CAM = new V3(0, .4, 15);
  S.onTick(() => aim(S, CAM, F, isMobile() ? 0 : 1, isMobile() ? 1 : 0, .5));

  const core = crystals(GEO.cell, discItems(isMobile() ? 50 : 70, 1.7, .08), { bob: .02 });
  S.scene.add(core.mesh);
  beams(S, new V3(0, -.6, -.6), 12, 1.5, 9);
  const field = crystals(GEO.cell, fieldItems(isMobile() ? 90 : 180, [-28, 28, -10, 10, -40, 8], [F, CAM], 5), { bob: .2 });
  S.scene.add(field.mesh);
  dust(S, isMobile() ? 500 : 1000, [60, 24, 60], -10);

  // phones: a 2 x 2 grid around the core in the space above the form; desktop: an arc to the left of the core
  const mob = isMobile(), cells = [[.24, .17], [.76, .17], [.24, .41], [.76, .41]], spots = [];
  const layoutMob = () => NEEDS.forEach((n, i) => { spots[i] = screenPoint(S, { cam: CAM, focal: F, third: [0, 1] }, cells[i][0], cells[i][1], spots[i] || new V3()); });
  if (mob) { layoutMob(); addEventListener('resize', () => setTimeout(layoutMob, 50)); }
  const shelf = i => {
    if (mob) return spots[i];
    const a = (200 + i * 47) * Math.PI / 180; return new V3(Math.cos(a) * 3.5, Math.sin(a) * 2.7 - .2, .4);
  };
  const items = NEEDS.map((n, i) => {
    const g = glyph(n.geo, n.s * (mob ? 1.7 : 1), .7);
    g.mesh.position.copy(shelf(i));
    S.scene.add(g.mesh);
    const b = btns[i];
    $('.labels').append(b);
    b.addEventListener('pointerenter', () => g.hover(0));
    b.addEventListener('pointerleave', () => g.hover(chosen.has(n.key) ? 0 : -1));
    S.interact(g.mesh, {
      onHover: h => { g.hover(h || chosen.has(n.key) ? 0 : -1); b.classList.toggle('on', !!h); },
      onClick: () => toggle(n.key),
    });
    // on phones the labels fade out as the form scrolls up over the shapes
    if (mob) { b.classList.add('pick'); pin(S, b, v => v.copy(g.mesh.position), () => Math.max(0, 1 - scrollY / 160), [0, 50]); }
    else pin(S, b, v => v.copy(g.mesh.position), () => 1, [16, -16]);
    return { n, g, i };
  });
  onToggle = k => {
    const it = items.find(x => x.n.key === k);
    it.g.st[0].boost = 6;
    it.g.hover(chosen.has(k) ? 0 : -1);
    core.burst(new V3(0, 0, 1), chosen.has(k) ? 2.5 : 1.2);
  };
  items.forEach(it => it.g.hover(chosen.has(it.n.key) ? 0 : -1));

  let flare = 0;
  addEventListener('brief:sent', () => { flare = 1; core.burst(new V3(0, 0, 1.5), 10); items.forEach(it => { it.g.st[0].boost = 10; }); });

  const tgt = new V3();
  S.onTick((t, dt) => {
    crystalMaterial.uniforms.uTime.value = t;
    const sel = items.filter(it => chosen.has(it.n.key));
    items.forEach(it => {
      const k = sel.indexOf(it);
      if (k >= 0) {
        const a = t * .45 + k / sel.length * Math.PI * 2;
        tgt.set(Math.cos(a) * 2.6, Math.sin(a) * 2.6 * .7, Math.sin(a) * .8 + .5);
      } else tgt.copy(shelf(it.i));
      it.g.mesh.position.lerp(tgt, Math.min(1, dt * 3));
      it.g.update(t, dt);
    });
    flare *= Math.exp(-dt * .8);
    const lvl = Math.min(1, chosen.size * .22 + flare);
    core.st.forEach(s => { s.ht = Math.max(s.ht * .9, lvl * .6); });
    core.update(t, dt); field.update(t, dt);
    core.mesh.rotation.y = S.smooth.x * .3;
    core.mesh.rotation.x = -S.smooth.y * .2;
  });
}

/* ---------- form: the brief ends on the website ---------- */
const form = $('#brief'), note = $('.note');
form.addEventListener('submit', async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  const miss = ['name', 'business', 'contact'].find(k => !d[k].trim());
  if (!chosen.size) { note.textContent = 'Pick at least one thing you need: touch a crystal.'; return; }
  if (miss) { note.textContent = 'Please fill in your name, business and a phone or email.'; form[miss].focus(); return; }
  const ref = 'ISO-' + Date.now().toString(36).slice(-5).toUpperCase();
  const brief = { ref, needs: [...chosen].map(nameOf), ...d, sent: new Date().toISOString() };
  if (ENDPOINT) {
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(brief) });
      if (!r.ok) throw 0;
    } catch { note.textContent = 'Something went wrong sending your brief. Please try again.'; return; }
  }
  $('[data-ref]').textContent = ref;
  $('[data-done-sub]').textContent = `Thanks ${d.name.trim()}. Here is the brief for ${d.business.trim()}. Our team will be in touch on ${d.contact.trim()}.`;
  $('[data-done-picked]').innerHTML = chips();
  $('[data-done-when]').textContent = `Start: ${d.when}${d.msg.trim() ? ' · ' + d.msg.trim() : ''}`;
  $('[data-step="build"]').hidden = true;
  $('[data-step="done"]').hidden = false;
  $('[data-step="done"] h1').focus?.();
  dispatchEvent(new Event('brief:sent'));
});
$('[data-edit]').onclick = () => { $('[data-step="done"]').hidden = true; $('[data-step="build"]').hidden = false; note.textContent = ''; };
