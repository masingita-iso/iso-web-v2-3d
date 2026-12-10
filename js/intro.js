/* ISO intro + page loader.
   Opening the site or reloading any page: the full intro. Void, "ISO" whooshes in, I and S fly left,
   O centres and compresses into a dot, the dot shape-shifts into the ISO mark, then pulls apart to reveal the page.
   Moving between pages: the void closes into a dot, the next page opens on that dot, it shape-shifts into
   the full mark, holds, and only then pulls apart.
   Timing runs on clamped frame time, so a slow frame pauses the motion instead of making it jump,
   and the 3D scene is not drawn while the void covers it. */
(() => {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let internal = false;
  try { internal = sessionStorage.getItem('iso-nav') === '1'; sessionStorage.removeItem('iso-nav'); } catch (e) {}
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  const full = !internal && !(nav && nav.type === 'back_forward');
  const mobile = innerWidth < 760;

  /* ---------- math ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const seg = (t, a, d) => clamp((t - a) / d, 0, 1);
  const lerp = (a, b, k) => a + (b - a) * k;
  const inOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const sine = x => -(Math.cos(Math.PI * x) - 1) / 2;
  const outExpo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
  const inCubic = x => x * x * x;
  const cr = (p0, p1, p2, p3, u) => {
    const u2 = u * u, u3 = u2 * u;
    return .5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  };

  /* ---------- the mark: metaball nodes traced from the ISO logo ---------- */
  const C = { x: 776, y: 350 };
  const MAIN = [[776, 182, 66], [628, 271, 51], [932, 271, 51], [776, 357, 55], [610, 445, 72], [930, 443, 72], [775, 520, 51]];
  // [x, y, r, parentA, parentB, f]: bridges, the teardrop tail and the bottom stem
  const SMALL = [[776, 262, 19, 0, 3, .45], [776, 286, 17, 0, 3, .6], [714, 380, 16, 3, 4, .33], [688, 391, 14, 3, 4, .5],
    [884, 298, 15, 2, 3, .3], [860, 314, 9, 2, 3, .45], [775, 482, 22, 6, 3, .25], [775, 458, 13, 6, 3, .4], [775, 443, 9, 6, 3, .48]];
  const N = MAIN.length + SMALL.length;
  const LOBE = [0, 0, 0, 1, 1, 2, 2, 0, 0, 1, 1, 0, 0, 2, 2, 2];
  const rot = (x, y, a, s = 1) => {
    const dx = x - C.x, dy = y - C.y, c = Math.cos(a), sn = Math.sin(a);
    return [C.x + (dx * c - dy * sn) * s, C.y + (dx * sn + dy * c) * s];
  };
  const K4 = MAIN.concat(SMALL).map(n => [n[0], n[1], n[2]]);
  const K0 = K4.map((n, i) => [C.x, C.y, i < 7 ? 34 : 10]);
  const lobeAng = [-Math.PI / 2, Math.PI * 5 / 6, Math.PI / 6];
  const K1 = K4.map((n, i) => { const a = lobeAng[LOBE[i]]; return [C.x + Math.cos(a) * 28, C.y + Math.sin(a) * 28, i < 7 ? 26 : 9]; });
  const K2 = (() => {
    const out = [], along = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const a = lobeAng[LOBE[i]] + .3;
      if (i === 3) { out.push([C.x, C.y, 30]); continue; }
      if (i < 7) {
        const side = i === 1 ? -14 : i === 2 ? 14 : 0;
        out.push([C.x + Math.cos(a) * 100 - Math.sin(a) * side, C.y + Math.sin(a) * 100 + Math.cos(a) * side, 33]);
      } else {
        const f = [.35, .55, .75, .45][along[LOBE[i]]++ % 4];
        out.push([C.x + Math.cos(a) * 100 * f, C.y + Math.sin(a) * 100 * f, 13]);
      }
    }
    return out;
  })();
  const K3 = (() => {
    const perm = [3, 0, 6, 1, 5, 2, 4], out = [];
    for (let i = 0; i < 7; i++) { const m = MAIN[perm[i]], p = rot(m[0], m[1], .9, .72); out.push([p[0], p[1], MAIN[i][2] * .92]); }
    SMALL.forEach(s => { const a = out[s[3]], b = out[s[4]]; out.push([lerp(a[0], b[0], s[5]), lerp(a[1], b[1], s[5]), s[2]]); });
    return out;
  })();
  // one continuous path through every pose (end points doubled so the curve eases into and out of them)
  const PATH = [K0, K0, K1, K2, K3, K4, K4];

  /* ---------- DOM ---------- */
  let el, stars, word, letters, svg, cam, blobs, circles, mark, strokes, ltd, skip;
  let vw = innerWidth, vh = innerHeight, k = 1, dpr = 1;
  function build() {
    el = document.createElement('div');
    el.className = 'iso-intro' + (mobile ? ' ii-m' : '');
    const glow = mobile ? '' : `<feGaussianBlur in="g" stdDeviation="16" result="gb"/>
<feColorMatrix in="gb" values="0 0 0 0 .25  0 0 0 0 .96  0 0 0 0 .88  0 0 0 .6 0" result="gl"/><feMerge><feMergeNode in="gl"/><feMergeNode in="g"/></feMerge>`;
    el.innerHTML = `<canvas class="ii-stars" aria-hidden="true"></canvas>
<div class="ii-word" aria-hidden="true"><span>I</span><span>S</span><span>O</span></div>
<svg class="ii-svg" aria-hidden="true"><defs>
<filter id="ii-goo" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="g"/>${glow}</filter>
<filter id="ii-glow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="10" result="b"/>
<feColorMatrix in="b" values="0 0 0 0 .25  0 0 0 0 .96  0 0 0 0 .88  0 0 0 .5 0" result="gl"/><feMerge><feMergeNode in="gl"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g class="ii-cam"><g class="ii-blobs" filter="url(#ii-goo)"></g>
<g class="ii-mark" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="44"${mobile ? '' : ' filter="url(#ii-glow)"'}>
<path d="M533,617 V757"/><path d="M760,615 H640 A36,36 0 0 0 640,687 H722 A36,36 0 0 1 722,759 H602"/>
<path d="M722,687 H838"/><path d="M910,615 H966 A72,72 0 0 1 966,759 H910 A72,72 0 0 1 910,615 Z"/>
<text x="776" y="846" text-anchor="middle">LTD.</text></g></g></svg>
<button class="ii-skip" type="button">Skip intro</button>`;
    document.body.append(el);
    stars = el.querySelector('.ii-stars');
    word = el.querySelector('.ii-word');
    letters = [...word.children];
    svg = el.querySelector('.ii-svg');
    cam = el.querySelector('.ii-cam');
    blobs = el.querySelector('.ii-blobs');
    mark = el.querySelector('.ii-mark');
    strokes = [...mark.querySelectorAll('path')];
    ltd = mark.querySelector('text');
    circles = Array.from({ length: N }, () => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      blobs.append(c); return c;
    });
    skip = el.querySelector('.ii-skip');
    skip.addEventListener('click', () => api.skip());
    strokes.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.dataset.len = L; });
    size();
    addEventListener('resize', size);
  }
  function size() {
    vw = innerWidth; vh = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
    k = Math.min(.62 * vh / 735, .84 * vw / 560);
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    stars.width = vw * dpr; stars.height = vh * dpr;
    measure();
  }

  /* where the O glyph actually sits, so it can travel to the centre and become the dot */
  let O = null;
  function measure() {
    if (!letters) return;
    const prev = word.style.transform; word.style.transform = 'none';
    letters.forEach(s => { s.style.transform = 'none'; });
    const s = letters[2], r = s.getBoundingClientRect();
    const F = parseFloat(getComputedStyle(s).fontSize);
    let cx = r.left + r.width / 2, cy = r.top + r.height / 2, w = r.width * .8;
    try {
      const g = document.createElement('canvas').getContext('2d');
      g.font = `700 ${F}px Unbounded`;
      const m = g.measureText('O');
      if (m.fontBoundingBoxAscent) {
        const base = r.top + (F - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
        cy = base - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
        cx = r.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
        w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
      }
    } catch (e) {}
    O = { ox: cx - r.left, oy: cy - r.top, dx: vw / 2 - cx, dy: vh / 2 - cy, w, rights: letters.map(l => l.getBoundingClientRect().right) };
    s.style.transformOrigin = `${O.ox}px ${O.oy}px`;
    word.style.transform = prev;
  }

  /* ---------- warp starfield ---------- */
  const field = Array.from({ length: mobile ? 150 : 240 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), pz: 0 }));
  field.forEach(s => { s.pz = s.z; });
  let warp = 0, starA = 1;
  function drawStars(dt) {
    const g = stars.getContext('2d'), W = stars.width, H = stars.height, cx = W / 2, cy = H / 2, f = Math.max(W, H) * .5;
    g.clearRect(0, 0, W, H);
    if (starA <= 0) return;
    g.lineCap = 'round';
    const v = (.00005 + warp * .0016) * dt;
    for (const s of field) {
      s.pz = s.z; s.z -= v;
      if (s.z <= .02) { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = s.pz = 1; }
      const x = cx + s.x / s.z * f * .5, y = cy + s.y / s.z * f * .5;
      const px = cx + s.x / s.pz * f * .5, py = cy + s.y / s.pz * f * .5;
      const a = (1 - s.z) * starA;
      g.strokeStyle = `rgba(168,255,244,${a * .9})`;
      g.lineWidth = (1 - s.z) * 2.2 * dpr + .4;
      g.beginPath(); g.moveTo(px, py); g.lineTo(x + .1, y); g.stroke();
    }
  }

  /* ---------- circle state: a smooth curve through the poses, slightly staggered per node ---------- */
  const cur = K0.map(n => n.slice());
  let wob = 0;
  function shape(u) { // u: 0 (dot) to 1 (mark)
    const st = .14, last = PATH.length - 3;
    for (let i = 0; i < N; i++) {
      const ui = clamp(u * (1 + st) - st * i / (N - 1), 0, 1) * last;
      const j = Math.min(Math.floor(ui), last - 1), f = ui - j;
      const a = PATH[j][i], b = PATH[j + 1][i], c = PATH[j + 2][i], d = PATH[j + 3][i];
      let x = cr(a[0], b[0], c[0], d[0], f), y = cr(a[1], b[1], c[1], d[1], f);
      [x, y] = rot(x, y, Math.sin(Math.PI * ui / last) * .55);
      cur[i][0] = x; cur[i][1] = y; cur[i][2] = Math.max(2, cr(a[2], b[2], c[2], d[2], f));
    }
  }
  let camX = C.x, camY = C.y, blobScale = 1;
  function paint(t, src) {
    cam.setAttribute('transform', `translate(${vw / 2},${vh / 2}) scale(${k}) translate(${-camX},${-camY})`);
    for (let i = 0; i < N; i++) {
      const n = src[i], w = wob * (i < 7 ? 1 : .6);
      circles[i].setAttribute('cx', (n[0] + Math.sin(t * .0021 + i * 1.7) * w).toFixed(1));
      circles[i].setAttribute('cy', (n[1] + Math.cos(t * .0018 + i * 2.3) * w).toFixed(1));
      circles[i].setAttribute('r', Math.max(0, n[2] * blobScale).toFixed(1));
    }
  }

  /* ---------- pull apart + reveal ---------- */
  let pullFrom = null, pullT = 0;
  const pulled = K0.map(n => n.slice());
  function startPull(t) {
    pullFrom = cur.map((n, i) => {
      let dx = n[0] - C.x, dy = n[1] - C.y, L = Math.hypot(dx, dy);
      if (L < 6) { const a = i * 2.4; dx = Math.cos(a); dy = Math.sin(a); L = 1; }
      return { x: n[0], y: n[1], r: n[2], dx: dx / L, dy: dy / L, d: i < 7 ? i * 35 : 70 };
    });
    pullT = t;
    root.classList.remove('ii-cover');
    root.classList.add('ii-reveal');
    unlock();
  }
  function pull(t, len) {
    const p = (t - pullT) / len;
    for (let i = 0; i < N; i++) {
      const f = pullFrom[i], q = clamp((t - pullT - f.d) / (len * .8), 0, 1), e = inCubic(q);
      const D = e * Math.max(vw, vh) * 1.4 / k + Math.sin(q * Math.PI) * 18;
      pulled[i][0] = f.x + f.dx * D; pulled[i][1] = f.y + f.dy * D;
      pulled[i][2] = f.r * (1 - .7 * e);
    }
    // once the nodes have separated the goo filter has nothing left to join, and would cost a full-screen blur
    if (p > .32 && blobs.hasAttribute('filter')) blobs.removeAttribute('filter');
    const hp = inOut(clamp((p - .12) / .88, 0, 1)), R = hp * Math.hypot(vw, vh) * .62;
    el.style.webkitMaskImage = el.style.maskImage = R > 1
      ? `radial-gradient(circle at 50% 50%, transparent ${R}px, #000 ${R + 140}px)` : 'none';
    starA = 1 - hp;
    mark.style.opacity = 1 - clamp(p * 2.2, 0, 1);
    mark.style.transform = `translateY(${p * 60}px)`;
    return p >= 1;
  }

  /* ---------- scroll lock while the intro plays (no layout shift) ---------- */
  const block = e => { e.preventDefault(); };
  const keys = e => { if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) e.preventDefault(); if (e.key === 'Escape') api.skip(); };
  let locked = false;
  function lock() { locked = true; addEventListener('wheel', block, { passive: false }); addEventListener('touchmove', block, { passive: false }); addEventListener('keydown', keys); }
  function unlock() { if (!locked) return; locked = false; removeEventListener('wheel', block); removeEventListener('touchmove', block); removeEventListener('keydown', keys); }

  /* ---------- timelines (ms of clamped frame time) ---------- */
  const T = { in: 200, inD: 950, iOut: 1450, sOut: 1610, oMove: 1700, oMoveD: 650, squash: 2350, squashD: 480, dot: 2720,
    morph: 2980, morphD: 2700, cam: 5300, draw: 5350, hold: 6700, pullD: 1150 };
  const S = { morph: 220, morphD: 1700, hold: 2250, pullD: 900 };

  function fullFrame(t) {
    // the word: whoosh toward the viewer
    const pin = seg(t, T.in, T.inD), e = outExpo(pin);
    word.style.opacity = clamp(pin * 3, 0, 1);
    word.style.transform = `scale(${Math.exp(lerp(Math.log(.02), 0, e))})`;
    if (!mobile) word.style.filter = e < 1 ? `blur(${(1 - e) * 18}px)` : 'none';
    warp = Math.sin(clamp((t - T.in + 150) / (T.inD + 250), 0, 1) * Math.PI);

    // I then S fly off to the left
    [[0, T.iOut], [1, T.sOut]].forEach(([j, a]) => {
      const q = inCubic(seg(t, a, 500));
      letters[j].style.transform = `translateX(${-q * (O.rights[j] + vw * .15)}px) scaleX(${1 + q * 1.3})`;
      if (!mobile) letters[j].style.filter = q > 0 ? `blur(${q * 14}px)` : 'none';
      letters[j].style.opacity = 1 - seg(q, .55, .45);
    });

    // O glides to the centre, then compresses into the dot
    const m = inOut(seg(t, T.oMove, T.oMoveD)), c = seg(t, T.squash, T.squashD), ce = inOut(c);
    const sDot = 68 * k / O.w;
    const s = lerp(lerp(1, .9, m), sDot, ce), sq = Math.sin(c * Math.PI) * .26;
    letters[2].style.transform = `translate(${O.dx * m}px,${O.dy * m}px) scale(${s * (1 + sq)},${s * (1 - sq)})`;
    letters[2].style.filter = c > 0 ? `brightness(${1 + ce * 2.2})` : 'none';
    const swap = seg(t, T.dot - 140, 200);
    letters[2].style.opacity = 1 - swap;
    blobs.style.opacity = swap;
    word.style.visibility = t > T.dot + 80 ? 'hidden' : 'visible';

    // the dot breathes, then flows through its shapes into the mark
    const mp = seg(t, T.morph, T.morphD);
    shape(sine(mp));
    blobScale = 1 + Math.sin(seg(t, T.dot, T.morph - T.dot) * Math.PI) * .16;
    wob = Math.sin(mp * Math.PI) * 4 + (mp >= 1 ? 1 : 0) * seg(t, T.morph + T.morphD, 500);

    // camera eases to frame the whole logo while the wordmark draws in
    const ce2 = sine(seg(t, T.cam, 900));
    camX = lerp(C.x, 770, ce2); camY = lerp(C.y, 482, ce2);
    strokes.forEach((p, i) => { p.style.strokeDashoffset = p.dataset.len * (1 - inOut(seg(t, T.draw + i * 110, 620))); });
    const lq = seg(t, T.draw + 450, 600);
    ltd.style.opacity = lq; ltd.style.letterSpacing = `${lerp(.9, .5, sine(lq))}em`;
  }

  function shortFrame(t) {
    const mp = seg(t, S.morph, S.morphD);
    shape(sine(mp));
    blobScale = 1 + Math.sin(seg(t, 0, S.morph) * Math.PI) * .12;
    wob = Math.sin(mp * Math.PI) * 3.5 + (mp >= 1 ? 1 : 0);
  }

  /* ---------- run ---------- */
  let t = 0, last = 0, mode = 'idle', raf = 0, skipped = false, glReady = !!window.ISO_GL_READY, waited = 0;
  addEventListener('iso:gl', () => { glReady = true; });
  const api = {
    skip() { if (mode === 'full' && !pullFrom) skipped = true; },
    leave(done) {
      if (!el) build();
      cancelAnimationFrame(raf);
      try { sessionStorage.setItem('iso-nav', '1'); } catch (e) {}
      mode = 'leave'; pullFrom = null; root.classList.remove('ii-reveal', 'ii-done');
      blobs.setAttribute('filter', 'url(#ii-goo)');
      el.style.display = ''; el.classList.add('ii-short');
      word.style.visibility = 'hidden'; mark.style.opacity = 0; starA = 0;
      shape(0); wob = 0; camX = C.x; camY = C.y; blobs.style.opacity = 1;
      let lt = 0, prev = 0;
      const step = now => {
        lt += Math.min(now - (prev || now), 34); prev = now;
        const p = clamp(lt / 460, 0, 1), R = (1 - inOut(p)) * Math.hypot(vw, vh) * .62;
        el.style.webkitMaskImage = el.style.maskImage = R > 1 ? `radial-gradient(circle at 50% 50%, transparent ${R}px, #000 ${R + 140}px)` : 'none';
        const b = seg(p, .45, .55);
        blobScale = b <= 0 ? 0 : 1 + 2.45 * Math.pow(b - 1, 3) + 1.45 * Math.pow(b - 1, 2); // ease out with a soft overshoot
        paint(lt, cur);
        if (p < 1) raf = requestAnimationFrame(step); else done();
      };
      raf = requestAnimationFrame(step);
    },
    reset() { cancelAnimationFrame(raf); finish(); },
  };
  window.ISO_INTRO = api;

  function finish() {
    mode = 'idle'; unlock();
    if (el) { el.style.display = 'none'; el.style.maskImage = el.style.webkitMaskImage = 'none'; }
    root.classList.add('ii-done'); root.classList.remove('ii-on', 'ii-cover');
  }

  function loop(now) {
    const dt = Math.min(now - (last || now), 34); last = now;
    t += dt;
    if (mode === 'full') {
      if (skipped && !pullFrom) { skipped = false; startPull(t); }
      if (!pullFrom && t >= T.hold) startPull(t);
      if (pullFrom) {
        word.style.visibility = 'hidden';
        wob = 1;
        const done = pull(t, T.pullD);
        paint(t, pulled); drawStars(dt);
        if (done) return finish();
      } else { fullFrame(t); paint(t, cur); drawStars(dt); }
    } else if (mode === 'short') {
      // hold the finished mark until the page underneath has drawn (at most 2.5s extra)
      if (!pullFrom && t >= S.hold) { waited += dt; if (glReady || waited > 2500) startPull(t); }
      if (pullFrom) { const done = pull(t, S.pullD); paint(t, pulled); if (done) return finish(); }
      else { shortFrame(t); paint(t, cur); }
    }
    raf = requestAnimationFrame(loop);
  }

  function start(m) {
    build();
    mode = m;
    root.classList.add('ii-on', 'ii-cover');
    if (m === 'short') {
      el.classList.add('ii-short'); word.style.visibility = 'hidden'; mark.style.display = 'none'; starA = 0;
      shape(0); paint(0, cur);
      raf = requestAnimationFrame(loop);
      return;
    }
    lock();
    blobs.style.opacity = 0; word.style.opacity = 0;
    shape(0); paint(0, cur);
    // void with drifting stars until the display font and the 3D scene are ready (at most 3s),
    // so nothing heavy loads while the animation plays
    const font = document.fonts && document.fonts.load ? document.fonts.load('700 100px Unbounded') : Promise.resolve();
    let fontReady = false, idleT = 0;
    font.then(() => { fontReady = true; }, () => { fontReady = true; });
    const idle = now => {
      const dt = Math.min(now - (last || now), 34); last = now; idleT += dt;
      drawStars(dt);
      if ((fontReady && glReady && idleT > 250) || idleT > 3000) { measure(); raf = requestAnimationFrame(loop); }
      else raf = requestAnimationFrame(idle);
    };
    raf = requestAnimationFrame(idle);
  }

  addEventListener('pageshow', e => { if (e.persisted) api.reset(); });
  start(full ? 'full' : 'short');
})();
