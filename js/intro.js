/* ISO intro + page loader.
   Full intro (home, once per visit): void, "ISO" whooshes in, I and S fly left, O centres and
   compresses into a dot, the dot shape-shifts into the ISO mark, then pulls apart to reveal the site.
   Every other page load: the dot shape-shifts and pulls apart. Leaving a page: the void closes into a dot.
   Add ?intro to the URL to replay the full intro. */
(() => {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const file = location.pathname.split('/').pop();
  const home = file === '' || file === 'index.html';
  let seen = false;
  try { seen = sessionStorage.getItem('iso-intro') === '1'; } catch (e) {}
  const full = home && (!seen || /[?&]intro\b/.test(location.search));

  /* ---------- math ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const seg = (t, a, d) => clamp((t - a) / d, 0, 1);
  const lerp = (a, b, k) => a + (b - a) * k;
  const inOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const outExpo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
  const inCubic = x => x * x * x;
  const outBack = x => { const c = 1.45; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  /* ---------- the mark: metaball nodes, traced from the ISO logo ---------- */
  const C = { x: 776, y: 350 };
  // [x, y, r]
  const MAIN = [[776, 182, 66], [628, 271, 51], [932, 271, 51], [776, 357, 55], [610, 445, 72], [930, 443, 72], [775, 520, 51]];
  // [x, y, r, parentA, parentB, f]  bridges, the teardrop tail and the bottom stem
  const SMALL = [[776, 262, 19, 0, 3, .45], [776, 286, 17, 0, 3, .6], [714, 380, 16, 3, 4, .33], [688, 391, 14, 3, 4, .5],
    [884, 298, 15, 2, 3, .3], [860, 314, 9, 2, 3, .45], [775, 482, 22, 6, 3, .25], [775, 458, 13, 6, 3, .4], [775, 443, 9, 6, 3, .48]];
  const N = MAIN.length + SMALL.length;
  const LOBE = [0, 0, 0, 1, 1, 2, 2, 0, 0, 1, 1, 0, 0, 2, 2, 2];
  const parents = i => i < 7 ? null : SMALL[i - 7];

  const rot = (x, y, a, s = 1) => {
    const dx = x - C.x, dy = y - C.y, c = Math.cos(a), sn = Math.sin(a);
    return [C.x + (dx * c - dy * sn) * s, C.y + (dx * sn + dy * c) * s];
  };
  const K4 = MAIN.concat(SMALL).map(n => [n[0], n[1], n[2]]);
  const K0 = K4.map((n, i) => [C.x, C.y, i < 7 ? 34 : 10]);
  const lobeAng = [-Math.PI / 2, Math.PI * 5 / 6, Math.PI / 6];
  const K1 = K4.map((n, i) => {
    const a = lobeAng[LOBE[i]];
    return [C.x + Math.cos(a) * 28, C.y + Math.sin(a) * 28, i < 7 ? 26 : 9];
  });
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

  /* ---------- DOM ---------- */
  let el, stars, word, letters, svg, cam, blobs, circles, mark, strokes, ltd, skip;
  let vw = innerWidth, vh = innerHeight, k = 1, dpr = 1;
  function build() {
    el = document.createElement('div');
    el.className = 'iso-intro';
    el.innerHTML = `<canvas class="ii-stars" aria-hidden="true"></canvas>
<div class="ii-word" aria-hidden="true"><span>I</span><span>S</span><span>O</span></div>
<svg class="ii-svg" aria-hidden="true"><defs><filter id="ii-goo" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"/></filter></defs>
<g class="ii-cam"><g class="ii-blobs" filter="url(#ii-goo)"></g>
<g class="ii-mark" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="44">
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
    O = { ox: cx - r.left, oy: cy - r.top, dx: vw / 2 - cx, dy: vh / 2 - cy, w, lefts: letters.map(l => l.getBoundingClientRect().right) };
    s.style.transformOrigin = `${O.ox}px ${O.oy}px`;
    word.style.transform = prev;
  }

  /* ---------- warp starfield ---------- */
  const field = Array.from({ length: 240 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), pz: 0 }));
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

  /* ---------- circle state ---------- */
  const cur = K0.map(n => n.slice());
  let wob = 0;
  function morph(A, B, p, ease = inOut, spin = 0) {
    const st = .3;
    for (let i = 0; i < N; i++) {
      const q = ease(clamp(p * (1 + st) - st * i / (N - 1), 0, 1));
      let x = lerp(A[i][0], B[i][0], q), y = lerp(A[i][1], B[i][1], q);
      if (spin) [x, y] = rot(x, y, spin * (1 - q));
      cur[i][0] = x; cur[i][1] = y; cur[i][2] = lerp(A[i][2], B[i][2], q);
    }
  }
  let camX = C.x, camY = C.y, blobScale = 1;
  function paint(t, pull) {
    cam.setAttribute('transform', `translate(${vw / 2},${vh / 2}) scale(${k}) translate(${-camX},${-camY})`);
    for (let i = 0; i < N; i++) {
      const n = pull ? pull[i] : cur[i];
      const w = wob * (i < 7 ? 1 : .6);
      circles[i].setAttribute('cx', (n[0] + Math.sin(t * .004 + i * 1.7) * w).toFixed(1));
      circles[i].setAttribute('cy', (n[1] + Math.cos(t * .0035 + i * 2.3) * w).toFixed(1));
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
    const hp = inOut(clamp((p - .12) / .88, 0, 1)), R = hp * Math.hypot(vw, vh) * .62;
    el.style.webkitMaskImage = el.style.maskImage = R > 1
      ? `radial-gradient(circle at 50% 50%, transparent ${R}px, #000 ${R + 140}px)` : 'none';
    starA = 1 - hp;
    mark.style.opacity = 1 - clamp(p * 2.2, 0, 1);
    mark.style.transform = `translateY(${p * 60}px)`;
    return p >= 1;
  }

  /* ---------- scroll lock (no layout shift) ---------- */
  const block = e => { e.preventDefault(); };
  const keys = e => { if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) e.preventDefault(); if (e.key === 'Escape') api.skip(); };
  let locked = false;
  function lock() { locked = true; addEventListener('wheel', block, { passive: false }); addEventListener('touchmove', block, { passive: false }); addEventListener('keydown', keys); }
  function unlock() { if (!locked) return; locked = false; removeEventListener('wheel', block); removeEventListener('touchmove', block); removeEventListener('keydown', keys); }

  /* ---------- timelines ---------- */
  const T = { in: 250, inD: 900, iOut: 1400, sOut: 1560, oMove: 1650, oMoveD: 600, squash: 2250, squashD: 420, dot: 2580,
    k1: 2820, k2: 3250, k3: 3700, k4: 4200, k4D: 650, cam: 4500, draw: 4600, pull: 5750, pullD: 1100 };
  const S = { k1: 120, k2: 420, k4: 760, pull: 1080, pullD: 800 };

  function fullFrame(t) {
    // the word: whoosh toward the viewer
    const pin = seg(t, T.in, T.inD), e = outExpo(pin);
    const sc = Math.exp(lerp(Math.log(.02), 0, e));
    word.style.opacity = clamp(pin * 3, 0, 1);
    word.style.transform = `scale(${sc})`;
    word.style.filter = e < 1 ? `blur(${(1 - e) * 18}px)` : 'none';
    warp = Math.sin(clamp((t - T.in + 150) / (T.inD + 250), 0, 1) * Math.PI);

    // I then S fly off to the left
    [[0, T.iOut], [1, T.sOut]].forEach(([j, a]) => {
      const q = inCubic(seg(t, a, 480));
      const travel = O.lefts[j] + vw * .15;
      letters[j].style.transform = `translateX(${-q * travel}px) scaleX(${1 + q * 1.3})`;
      letters[j].style.filter = q > 0 ? `blur(${q * 14}px)` : 'none';
      letters[j].style.opacity = 1 - seg(q, .55, .45);
    });

    // O glides to the centre, then compresses into the dot
    const m = inOut(seg(t, T.oMove, T.oMoveD)), c = seg(t, T.squash, T.squashD), ce = inOut(c);
    const dotD = 68 * k, sDot = dotD / O.w;
    const s = lerp(lerp(1, .9, m), sDot, ce), sq = Math.sin(c * Math.PI) * .28;
    letters[2].style.transform = `translate(${O.dx * m}px,${O.dy * m}px) scale(${s * (1 + sq)},${s * (1 - sq)})`;
    letters[2].style.filter = c > 0 ? `brightness(${1 + ce * 2.2})` : 'none';
    const swap = seg(t, T.dot - 120, 160);
    letters[2].style.opacity = 1 - swap;
    blobs.style.opacity = swap;

    // the dot shape-shifts into the mark
    wob = 0;
    if (t < T.k1) {
      const b = seg(t, T.dot, T.k1 - T.dot);
      morph(K0, K0, 1); blobScale = 1 + Math.sin(b * Math.PI) * .2;
    } else {
      blobScale = 1;
      if (t < T.k2) morph(K0, K1, seg(t, T.k1, T.k2 - T.k1));
      else if (t < T.k3) morph(K1, K2, seg(t, T.k2, T.k3 - T.k2));
      else if (t < T.k4) morph(K2, K3, seg(t, T.k3, T.k4 - T.k3), inOut, -.5);
      else morph(K3, K4, seg(t, T.k4, T.k4D), outBack, -.6);
      wob = t < T.k4 + T.k4D ? 3.2 : lerp(3.2, 1, seg(t, T.k4 + T.k4D, 400));
    }

    // camera settles to frame the full logo, the wordmark draws in
    const ce2 = inOut(seg(t, T.cam, 650));
    camX = lerp(C.x, 770, ce2); camY = lerp(C.y, 482, ce2);
    strokes.forEach((p, i) => { p.style.strokeDashoffset = p.dataset.len * (1 - inOut(seg(t, T.draw + i * 90, 520))); });
    const lq = seg(t, T.draw + 360, 500);
    ltd.style.opacity = lq; ltd.style.letterSpacing = `${lerp(.9, .5, inOut(lq))}em`;
    word.style.visibility = t > T.dot + 60 ? 'hidden' : 'visible';
  }

  function shortFrame(t) {
    blobs.style.opacity = 1;
    blobScale = 1;
    if (t < S.k1) { morph(K0, K0, 1); blobScale = 1 + Math.sin(seg(t, 0, S.k1) * Math.PI) * .15; }
    else if (t < S.k2) morph(K0, K1, seg(t, S.k1, S.k2 - S.k1));
    else morph(K1, K3, seg(t, S.k2, S.k4 - S.k2), inOut, -.5);
    wob = 2.5;
  }

  /* ---------- run ---------- */
  let t0 = 0, last = 0, mode = 'idle', raf = 0, skipped = false;
  const api = {
    skip() { if (mode === 'full' && !pullFrom) { skipped = true; } },
    leave(done) {
      if (!el) build();
      cancelAnimationFrame(raf);
      mode = 'leave'; pullFrom = null; root.classList.remove('ii-reveal', 'ii-done');
      el.style.display = ''; el.classList.add('ii-short');
      word.style.visibility = 'hidden'; mark.style.opacity = 0; starA = 0;
      morph(K0, K0, 1); wob = 0; camX = C.x; camY = C.y; blobs.style.opacity = 1;
      const start = performance.now();
      const step = now => {
        const p = clamp((now - start) / 440, 0, 1), R = (1 - inOut(p)) * Math.hypot(vw, vh) * .62;
        el.style.webkitMaskImage = el.style.maskImage = R > 1 ? `radial-gradient(circle at 50% 50%, transparent ${R}px, #000 ${R + 140}px)` : 'none';
        blobScale = outBack(seg(p, .45, .55));
        paint(now, null);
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
    root.classList.add('ii-done'); root.classList.remove('ii-on');
  }

  function loop(now) {
    const dt = Math.min(now - (last || now), 50); last = now;
    let t = now - t0;
    if (mode === 'full') {
      if (skipped && !pullFrom) { skipped = false; startPull(t); }
      if (!pullFrom && t >= T.pull) startPull(t);
      if (pullFrom) {
        if (t - pullT < 260) fullFrame(Math.min(t, T.pull - 1));
        word.style.visibility = 'hidden';
        wob = 1;
        const done = pull(t, T.pullD);
        paint(t, pulled);
        drawStars(dt);
        if (done) { try { sessionStorage.setItem('iso-intro', '1'); } catch (e) {} return finish(); }
      } else { fullFrame(t); paint(t, null); drawStars(dt); }
    } else if (mode === 'short') {
      if (!pullFrom && t >= S.pull) startPull(t);
      if (pullFrom) { const done = pull(t, S.pullD); paint(t, pulled); if (done) return finish(); }
      else { shortFrame(t); paint(t, null); }
    }
    raf = requestAnimationFrame(loop);
  }

  function start(m) {
    build();
    mode = m;
    root.classList.add('ii-on');
    if (m === 'short') {
      el.classList.add('ii-short'); word.style.visibility = 'hidden'; mark.style.display = 'none'; starA = 0;
      morph(K0, K0, 1); paint(0, null);
      t0 = performance.now(); raf = requestAnimationFrame(loop);
      return;
    }
    lock();
    blobs.style.opacity = 0; word.style.opacity = 0;
    paint(0, null);
    // wait for the display font (max 1.4s) so the word is measured and drawn right
    const ready = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('700 100px Unbounded'), new Promise(r => setTimeout(r, 1400))]) : Promise.resolve();
    const idle = now => { drawStars(Math.min(now - (last || now), 50)); last = now; if (mode === 'full' && !t0) raf = requestAnimationFrame(idle); };
    raf = requestAnimationFrame(idle);
    ready.then(() => { measure(); cancelAnimationFrame(raf); t0 = performance.now(); raf = requestAnimationFrame(loop); });
  }

  addEventListener('pageshow', e => { if (e.persisted) api.reset(); });
  start(full ? 'full' : 'short');
})();
