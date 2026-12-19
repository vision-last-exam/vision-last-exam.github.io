/* The light field behind the front page's name (templates/benchmark.html, style.css "the haze"), worked out at an eighth
   of its size, filled in to a quarter by a smooth spline, and stretched the rest of the way by the browser, whose
   smoothing blurs it for nothing (microsoft.ai's backdrop does the same).
   Three layers in the Gemini mark's colours, worked out per pixel:
   - a mesh band: five colour centres drifting on slow sums of sines, each point blending its nearby centres (blue, the
     mark's lead, reaches furthest; neighbours follow the mark's order, so no two opposite colours meet in a grey);
   - light streaks: long soft strokes, all at one slant, drifting up along it (added as light on the dark sheet);
   - a light that follows the pointer, easing after it, deepening the band's colour under it; the centres lean toward
     it, and the band and the streaks shift against each other with it, for depth. Without a pointer over the hero (a
     phone), the light wanders by itself.
   Under each line of text it reaches the haze gives way just as far as that line needs to keep its contrast
   with the page (4.5:1, 3:1 for large text, with a margin for the grain), feathered so no box shows; elsewhere it keeps
   its full strength. One still frame where motion is reduced; no drawing while it is off screen or the tab is hidden. */
(() => {
  const host = document.querySelector(".hero-glow"), canvas = host && host.querySelector("canvas");
  const ctx = canvas && canvas.getContext("2d");
  if (!ctx) return;
  const hero = host.parentElement, frameEl = host.closest(".frame"), header = frameEl && frameEl.querySelector(".top");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = () => document.documentElement.dataset.theme === "dark";         // base.html sets the theme

  const BLUE = [49, 134, 255], VIOLET = [129, 137, 219], RED = [247, 70, 70], YELLOW = [244, 190, 26], GREEN = [26, 184, 109];
  const PALE = [168, 199, 250];                                  // the dark sheet's blueline: the light's heart there
  // each centre: its colour, reach (in box heights) and weight, and its path: a resting place (x, y as fractions of the
  // box) and two sines per axis (amplitude, angular speed in rad/s, phase)
  const CENTRES = [
    { col: BLUE, reach: 0.62, weight: 2.6, x: [0.6, [0.14, 0.11, 0.0], [0.05, 0.24, 1.7]], y: [0.5, [0.1, 0.14, 0.6], [0.04, 0.3, 2.9]] },
    { col: VIOLET, reach: 0.34, weight: 1, x: [0.46, [0.11, 0.13, 2.1], [0.04, 0.27, 0.3]], y: [0.3, [0.08, 0.17, 1.2], [0.03, 0.35, 0.8]] },
    { col: RED, reach: 0.32, weight: 1, x: [0.26, [0.1, 0.1, 4.0], [0.04, 0.22, 2.2]], y: [0.38, [0.09, 0.15, 3.3], [0.03, 0.32, 1.5]] },
    { col: YELLOW, reach: 0.32, weight: 1, x: [0.13, [0.09, 0.09, 1.1], [0.03, 0.21, 3.6]], y: [0.56, [0.09, 0.13, 5.0], [0.03, 0.29, 0.4]] },
    { col: GREEN, reach: 0.34, weight: 1, x: [0.36, [0.12, 0.12, 5.5], [0.04, 0.24, 4.4]], y: [0.66, [0.07, 0.16, 2.4], [0.03, 0.33, 3.8]] },
  ];
  // the streaks: their colours (blue most) and a fixed scatter (a small seeded generator: every visit draws the same field)
  const SLANT = -0.52, COS = Math.cos(SLANT), SIN = Math.sin(SLANT);   // radians: rising to the right, as microsoft.ai's
  const HUES = [BLUE, BLUE, BLUE, VIOLET, BLUE, RED, VIOLET, YELLOW, BLUE, GREEN, BLUE, VIOLET, RED, GREEN];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const STREAKS = HUES.map((col) => ({ col, at: rand(), lane: rand(), len: 0.32 + 0.4 * rand(), wid: 0.05 + 0.07 * rand(),
                                       speed: 0.012 + 0.02 * rand(), alpha: 0.5 + 0.5 * rand() }));
  const LOOK = {                                                 // per sheet: the band's, the streaks' and the light's strength
    light: { band: 0.72, streak: 0.42, light: 0.55, add: false },
    dark: { band: 0.6, streak: 0.5, light: 0.55, add: true },
  };
  const SCALE = 8;                                               // the field is worked out at 1/SCALE of its box
  // The browser stretches the canvas with straight lines between its pixels, so a coarse canvas leaves a crease at every
  // pixel, and a soft edge crossing them at a slant reads as steps (a sawtooth). The canvas holds UP pixels per worked one,
  // filled in by a cubic B-spline (smooth, never past its neighbours' values), which leaves the browser creases too fine
  // and too faint to see; REACH: the worked pixels each canvas pixel draws on, either way.
  const UP = 2, REACH = 2;
  const FIELD = 1.4;
  const MARGIN = 1.12;                                           // over the contrast a line needs: the grain, the blur
  const FEATHER = 3;                                             // canvas pixels over which the haze comes back round text
  const wave = (p, t) => p[0] + p[1][0] * Math.sin(p[1][1] * t + p[1][2]) + p[2][0] * Math.sin(p[2][1] * t + p[2][2]);
  const smooth = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
  // the band: strongest across the name (the box runs from just under the header to the buttons), gone by the buttons
  const envelope = (v) => smooth(0, 0.16, v) * (1 - smooth(0.56, 0.84, v));
  const GAP = 12;                                                // px between the header's rule and the box: clear of the tabs
  const LIN = Float32Array.from({ length: 256 }, (_, c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (r, g, b) => 0.2126 * LIN[r | 0] + 0.7152 * LIN[g | 0] + 0.0722 * LIN[b | 0];
  const rgbOf = (css) => (css.match(/[\d.]+/g) || []).map(Number);
  // a fill of its own that hides the haze (a filled button); a pane of the glass lets it through, so its text is guarded
  const opaque = (el) => { const c = rgbOf(getComputedStyle(el).backgroundColor); return c.length === 3 || c[3] >= 0.95; };

  // the pointer, in fractions of the box, and the eased light that follows it (or wanders without it)
  const target = { x: 0.62, y: 0.42 }, eye = { x: 0.62, y: 0.42, on: 0.55 };
  let lastMove = -1e9;
  document.addEventListener("pointermove", (e) => {
    const r = host.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (x > -0.05 && x < 1.05 && y > -0.05 && y < 1.1) { target.x = x; target.y = y; lastMove = performance.now(); }
  }, { passive: true });

  // the band's colour at a point (u in box heights): its centres' colours, each weighted by its nearness, the weight
  // falling off with the distance itself (not its square), so where two colours meet the change between them is
  // always about a centre's reach wide, however far apart the centres have drifted: with a squared distance it
  // narrowed to a pixel or two once they drifted apart, and stepped at the worked pixels (a sawtooth). Returns how much
  // of the band shows there (0 to 1): it fades out where every weight is tiny, never stopping short at a threshold
  const tint = [0, 0, 0];
  function mix(pts, u, v) {
    let sum = 0, r = 0, g = 0, b = 0;
    for (const p of pts) {
      const dx = u - p.x, dy = v - p.y, w = p.wt * Math.exp(-2 * Math.sqrt(dx * dx + dy * dy) / p.reach);
      sum += w; r += w * p.col[0]; g += w * p.col[1]; b += w * p.col[2];
    }
    if (sum < 1e-12) return 0;
    tint[0] = r / sum; tint[1] = g / sum; tint[2] = b / sum;
    return smooth(-27.6, -18.4, Math.log(sum));
  }
  // one pixel being built up, premultiplied: each layer goes on as light (the dark sheet) or over what is there
  let R = 0, G = 0, B = 0, A = 0, adding = false;
  function put(c, a) {
    if (adding) { R += c[0] * a; G += c[1] * a; B += c[2] * a; A += a; return; }
    const k = 1 - a;
    R = c[0] * a + R * k; G = c[1] * a + G * k; B = c[2] * a + B * k; A = a + A * k;
  }

  // per worked pixel: the haze (premultiplied), and the text's limits on the page there (its darkest and lightest)
  let W = 0, H = 0, pr, pg, pb, pa, lo, hi, share, spare, img, guarded = false, page = [255, 255, 255];
  // the spline's taps per canvas column and row (the first worked pixel, four weights), its half-done rows, and a fixed
  // dither of under half a step, so the faint rim's last few alpha steps do not line up into contours along the grid
  let cols, rows, half, dither;
  function guard(box) {
    lo = new Float32Array(W * H); hi = new Float32Array(W * H).fill(1); guarded = false;
    for (let n = hero; n; n = n.parentElement) if (opaque(n)) { page = rgbOf(getComputedStyle(n).backgroundColor); break; }
    const sx = box.width / W, sy = box.height / H, light = lum(...page);
    for (const root of [header, hero]) {
      if (!root) continue;
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node; (node = walk.nextNode());) {
        if (!node.data.trim()) continue;
        let backed = false;                                      // on a fill of its own (a filled button): not on the haze
        for (let n = node.parentElement; n && n !== root.parentElement; n = n.parentElement) if (opaque(n)) { backed = true; break; }
        if (backed) continue;
        const st = getComputedStyle(node.parentElement), size = parseFloat(st.fontSize);
        const q = (size >= 24 || (size >= 18.66 && parseInt(st.fontWeight, 10) >= 700) ? 3 : 4.5) * MARGIN;
        const ink = lum(...rgbOf(st.getPropertyValue("--haze-ink") || st.color)), darker = ink < light;
        const need = darker ? q * (ink + 0.05) - 0.05 : (ink + 0.05) / q - 0.05;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {   // each line's box, and the pixels the spline and the stretch reach it from
          const m = 1 + REACH;
          const i0 = Math.max(0, Math.floor((r.left - box.left) / sx - 0.5) - m), i1 = Math.min(W - 1, Math.ceil((r.right - box.left) / sx - 0.5) + m);
          const j0 = Math.max(0, Math.floor((r.top - box.top) / sy - 0.5) - m), j1 = Math.min(H - 1, Math.ceil((r.bottom - box.top) / sy - 0.5) + m);
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const o = j * W + i;
            if (darker) lo[o] = Math.max(lo[o], need); else hi[o] = Math.min(hi[o], need);
            guarded = true;
          }
        }
      }
    }
  }
  // the largest share of the haze at pixel o that keeps the page there within its limits (none at all always does)
  function fit(o) {
    const r = pr[o], g = pg[o], b = pb[o], a = pa[o], l = lo[o], h = hi[o];
    const ok = (k) => { const m = 1 - k * a, y = lum(k * r + page[0] * m, k * g + page[1] * m, k * b + page[2] * m); return y >= l && y <= h; };
    if (ok(1)) return 1;
    let yes = 0, no = 1;
    for (let n = 0; n < 7; n++) { const k = (yes + no) / 2; if (ok(k)) yes = k; else no = k; }
    return yes;
  }
  // spread each pixel's share FEATHER pixels round it (the smallest near it), then blur it as far: under the text the
  // limit still holds (every value averaged there is at most its own), and round it the haze comes back gradually
  function feather() {
    const pass = (src, dst, lines, len, step, next, least) => {
      for (let l = 0; l < lines; l++) for (let p = 0; p < len; p++) {
        const a = Math.max(0, p - FEATHER), b = Math.min(len - 1, p + FEATHER);
        let v = least ? 1 : 0;
        for (let q = a; q <= b; q++) { const x = src[l * next + q * step]; v = least ? Math.min(v, x) : v + x; }
        dst[l * next + p * step] = least ? v : v / (b - a + 1);
      }
    };
    pass(share, spare, H, W, 1, W, true); pass(spare, share, W, H, W, 1, true);
    pass(share, spare, H, W, 1, W, false); pass(spare, share, W, H, W, 1, false);
  }
  // for each of n canvas pixels along one side: the four worked pixels it draws on (clamped to the edge) and their
  // cubic B-spline weights (all positive, summing to one: each canvas pixel lies among the worked ones it comes from)
  function taps(n, size) {
    const at = new Int32Array(n * 4), w = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) {
      const x = (k + 0.5) / UP - 0.5, f = Math.floor(x), t = x - f, s = 1 - t;
      const ws = [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6];
      for (let q = 0; q < 4; q++) { at[k * 4 + q] = Math.min(size - 1, Math.max(0, f - 1 + q)); w[k * 4 + q] = ws[q]; }
    }
    return { at, w };
  }
  // the canvas from the worked pixels: along each row, then down each column (premultiplied, so a colour never spreads
  // past where it shows), then out of premultiplied form with the dither on its alpha
  function upsample() {
    const UW = W * UP, UH = H * UP, d = img.data, ca = cols.at, cw = cols.w, ra = rows.at, rw = rows.w;
    for (let j = 0; j < H; j++) {
      const o = j * W;
      for (let k = 0, q = 0, h = j * UW * 4; k < UW; k++, q += 4, h += 4) {
        const s0 = o + ca[q], s1 = o + ca[q + 1], s2 = o + ca[q + 2], s3 = o + ca[q + 3];
        const w0 = cw[q], w1 = cw[q + 1], w2 = cw[q + 2], w3 = cw[q + 3];
        half[h] = w0 * pr[s0] + w1 * pr[s1] + w2 * pr[s2] + w3 * pr[s3];
        half[h + 1] = w0 * pg[s0] + w1 * pg[s1] + w2 * pg[s2] + w3 * pg[s3];
        half[h + 2] = w0 * pb[s0] + w1 * pb[s1] + w2 * pb[s2] + w3 * pb[s3];
        half[h + 3] = w0 * pa[s0] + w1 * pa[s1] + w2 * pa[s2] + w3 * pa[s3];
      }
    }
    for (let k = 0, q = 0; k < UH; k++, q += 4) {            // down: the same four rows for the whole canvas row
      const h0 = ra[q] * UW * 4, h1 = ra[q + 1] * UW * 4, h2 = ra[q + 2] * UW * 4, h3 = ra[q + 3] * UW * 4;
      const w0 = rw[q], w1 = rw[q + 1], w2 = rw[q + 2], w3 = rw[q + 3];
      for (let x = 0, c = 0, o = k * UW; x < UW; x++, c += 4, o++) {
        const a = w0 * half[h0 + c + 3] + w1 * half[h1 + c + 3] + w2 * half[h2 + c + 3] + w3 * half[h3 + c + 3], p = o * 4;
        d[p + 3] = 255 * a + dither[o];
        if (a < 1e-4) continue;                               // nothing shows: its colour does not matter
        d[p] = (w0 * half[h0 + c] + w1 * half[h1 + c] + w2 * half[h2 + c] + w3 * half[h3 + c]) / a;
        d[p + 1] = (w0 * half[h0 + c + 1] + w1 * half[h1 + c + 1] + w2 * half[h2 + c + 1] + w3 * half[h3 + c + 1]) / a;
        d[p + 2] = (w0 * half[h0 + c + 2] + w1 * half[h1 + c + 2] + w2 * half[h2 + c + 2] + w3 * half[h3 + c + 2]) / a;
      }
    }
  }

  function draw(t, dt) {
    if (!W || !H || !img) return;
    const look = LOOK[dark() ? "dark" : "light"], aspect = W / H, narrow = aspect < FIELD;
    // follow the pointer while it moves over the hero; otherwise drift on a slow path of its own
    const live = performance.now() - lastMove < 2500;
    if (!live) { target.x = 0.5 + 0.3 * Math.sin(t * 0.17); target.y = 0.44 + 0.12 * Math.sin(t * 0.23 + 1); }
    const k = 1 - Math.exp(-dt * (live ? 3.2 : 1.2));
    eye.x += (target.x - eye.x) * k; eye.y += (target.y - eye.y) * k; eye.on += ((live ? 1 : 0.55) - eye.on) * k;
    const px = eye.x - 0.5, py = eye.y - 0.5;                     // the pointer's pull, from the box's middle

    // the band's centres, leaning toward the light, the whole shifting a little with it; a narrow box (a phone) shows
    // the middle of a field at least FIELD box heights wide, so its few colours stay large
    const field = Math.max(aspect, FIELD);
    const pts = CENTRES.map((c) => {
      const x = wave(c.x, t), y = wave(c.y, t), lean = 0.18 * eye.on;
      return { col: c.col, reach: c.reach, wt: c.weight,
               x: (x + (eye.x - x) * lean + px * 0.05 - 0.5) * field + aspect / 2, y: y + (eye.y - y) * lean + py * 0.04 };
    });
    const lift = new Float32Array(W), side = new Float32Array(W), soft = narrow ? 0.3 : 0.14;   // the sides' fade
    for (let i = 0; i < W; i++) {
      const x = i / (W - 1);
      lift[i] = 0.07 * Math.sin(x * 6.3 + t * 0.29) + 0.04 * Math.sin(x * 13.7 - t * 0.47);   // the band's edges undulate
      side[i] = smooth(0, soft, x) * (1 - smooth(1 - soft, 1, x));
    }
    // the streaks, drifting up their slant (wrapping), shifted against the band by the pointer; none over the buttons
    const span = W + H, unit = Math.min(H, W * 0.6), streaks = [];
    for (const s of STREAKS) {
      const along = ((s.at + t * s.speed) % 1) * span * 1.3 - span * 0.15, across = (s.lane - 0.5) * H * 1.6;
      const cx = W * 0.5 + (along - span * 0.5) * COS - across * SIN - px * W * 0.08;
      const cy = H * 0.5 + (along - span * 0.5) * SIN + across * COS - py * H * 0.12;
      const fade = smooth(0, 0.15, cy / H) * (1 - smooth(0.62, 0.9, cy / H));
      if (fade > 0) streaks.push({ col: s.col, cx, cy, reach: s.len * unit, il: 1 / (s.len * unit), iw: 1 / (s.wid * H),
                                   a: look.streak * s.alpha * fade });
    }
    // the light at the pointer: the band's own colour there, deepened (a paler heart on the dark sheet)
    const lx = eye.x * W, ly = eye.y * H, lr = H * 0.6, la = look.light * eye.on * (1 - smooth(0.62, 0.95, eye.y));
    const lc = mix(pts, eye.x * aspect, eye.y) ? tint.slice() : BLUE;

    adding = look.add;
    for (let j = 0; j < H; j++) {
      const v = j / (H - 1), y = j + 0.5;
      for (let i = 0; i < W; i++) {
        const o = j * W + i, x = i + 0.5;
        R = G = B = A = 0;
        const env = envelope(v + lift[i]) * side[i];
        if (env > 0) {
          const u = (i / (W - 1)) * aspect;
          const wu = u + 0.06 * Math.sin(v * 5.1 + t * 0.45), wv = v + 0.05 * Math.sin(u * 2.7 - t * 0.33);   // the sway
          const shown = mix(pts, wu, wv);
          if (shown) put(tint, look.band * (narrow ? 1.2 : 1) * env * shown * (0.8 + 0.2 * Math.sin(u * 3.4 + v * 2.2 - t * 0.6)));
        }
        for (const s of streaks) {
          const dx = x - s.cx, dy = y - s.cy;
          if (dx > s.reach || dx < -s.reach || dy > s.reach || dy < -s.reach) continue;
          const a = (dx * COS + dy * SIN) * s.il, c = (dy * COS - dx * SIN) * s.iw, r = Math.sqrt(a * a + c * c);
          if (r < 1) put(s.col, s.a * (1 - r));
        }
        if (la > 0) {
          const r = Math.hypot(x - lx, y - ly) / lr;
          if (r < 1) put(lc, la * (r < 0.4 ? 1 - 1.25 * r : (1 - r) / 1.2));
          if (adding && r < 0.32) put(PALE, la * 0.45 * (1 - r / 0.32));
        }
        A = Math.min(1, A);
        pr[o] = Math.min(R, 255 * A); pg[o] = Math.min(G, 255 * A); pb[o] = Math.min(B, 255 * A); pa[o] = A;
      }
    }
    if (guarded) {
      for (let o = 0; o < W * H; o++) share[o] = lo[o] > 0 || hi[o] < 1 ? fit(o) : 1;
      feather();
      for (let o = 0; o < W * H; o++) { const s = share[o]; pr[o] *= s; pg[o] *= s; pb[o] *= s; pa[o] *= s; }
    }
    upsample();
    ctx.putImageData(img, 0, 0);
  }

  // the box: from just under the header (clear of its tabs) to the hero's foot
  const place = () => {
    if (header) host.style.top = `${Math.round(header.getBoundingClientRect().bottom - hero.getBoundingClientRect().top + GAP)}px`;
    const box = host.getBoundingClientRect();
    W = Math.max(32, Math.round(box.width / SCALE));
    H = Math.max(16, Math.round(box.height / SCALE));
    canvas.width = W * UP; canvas.height = H * UP;
    [pr, pg, pb, pa, share, spare] = Array.from({ length: 6 }, () => new Float32Array(W * H));
    img = ctx.createImageData(W * UP, H * UP);
    cols = taps(W * UP, W); rows = taps(H * UP, H); half = new Float32Array(W * UP * H * 4);
    // interleaved gradient noise (Jimenez 2014), under half an alpha step either way
    dither = Float32Array.from({ length: W * UP * H * UP }, (_, n) => {
      const x = n % (W * UP), y = Math.floor(n / (W * UP)), v = 52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1);
      return 0.98 * (v % 1 - 0.5);
    });
    guard(box);
  };
  let seen = true, frame = 0, last = 0, prev = 0, cost = 0, slow = false;
  const STILL_AT = 18;                                           // the moment shown where motion is reduced
  const start = performance.now() - STILL_AT * 1000;
  // A frame at every refresh, up to about 60 a second, while one costs the page little; about 30 a second on a device
  // where it costs more (cost: the last few frames' average, in ms). Each gap is a few ms short of its refresh
  // multiple, so a refresh that lands a fraction early still draws: no uneven 33/50 ms cadence at 60 Hz.
  const tick = (now) => {
    frame = 0;
    if (now - last >= (slow ? 29 : 10)) {
      const t0 = performance.now();
      draw((now - start) / 1000, prev ? Math.min(0.1, (now - prev) / 1000) : 0.033);
      cost += (performance.now() - t0 - cost) * 0.1;
      slow = cost > (slow ? 3 : 6);
      prev = now; last = now;
    }
    run();
  };
  function run() {
    if (frame || !seen || document.hidden || still.matches) return;
    frame = requestAnimationFrame(tick);
  }
  function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; prev = 0; }
  function redraw() { place(); draw(still.matches ? STILL_AT : (performance.now() - start) / 1000, still.matches ? 10 : 0.033); }

  // After the page's first paint (the still gradient shows meanwhile), so the haze never holds the page up: then the
  // first frame, the canvas cross-fading in over the gradient, and a fresh frame whenever the box, the hero or the
  // header changes size (not for the observer's first report, which only repeats this one) or the face loads
  function begin() {
    redraw();
    host.classList.add("is-live");
    run();
    if ("ResizeObserver" in window) {
      const sizes = () => [host.offsetWidth, hero.offsetWidth, hero.offsetHeight, header ? header.offsetHeight : 0].join();
      let drawn = sizes();
      const ro = new ResizeObserver(() => { const now = sizes(); if (now !== drawn) { drawn = now; redraw(); } });
      ro.observe(hero); if (header) ro.observe(header);
    }
    if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(redraw);   // the lines move
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? run() : stop(); }).observe(host);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : run()));
    still.addEventListener("change", () => { stop(); redraw(); run(); });
    document.addEventListener("themechange", redraw);
  }
  requestAnimationFrame(() => setTimeout(begin, 0));
})();
