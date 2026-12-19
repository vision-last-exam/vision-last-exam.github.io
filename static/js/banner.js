/* The light round the banner's words (templates/_banner.html, style.css "the banner"), one fragment
   shader on the page itself, in the hero haze's colours (static/js/haze.js) so the two read as one light:
   - an aura traced from the words' own shapes (the headline drawn into a mask, softly and widely blurred), in the mark's
     order along the line, blue leading, then violet and a little red;
   - a band of light that passes behind the words every eight seconds, carrying the mark's warm end (red into yellow);
   - sparks round the letters, mostly blue, each twinkling once in its turn and drifting up;
   - the drawing sheet's grid in blueline, spread well past the words and fading out toward the edges;
   - the light under the pointer brightening the aura and the sparks.
   On the light sheet it tints the page; on the dark one it adds light. The words gather out of a blur and the aura
   condenses round them once, when the banner first comes into view. Every motion closes in a 16 s loop. One still
   frame where motion is reduced; no drawing while the banner is off screen or the tab is hidden; nothing at all
   without WebGL (the styles' glow stays). */
(() => {
  const host = document.querySelector(".sourced"), canvas = host && host.querySelector("canvas");
  const title = host && host.querySelector(".sourced-title");
  if (!canvas || !title) return;
  // nothing is compiled, traced or drawn while the banner is more than a screen away (it sits below the scenes)
  const near = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    near.disconnect();
    start();
  }, { rootMargin: "100% 0px" });
  near.observe(host);
  function start() {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false,
                                            powerPreference: "low-power" });
    if (!gl) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const darkSheet = () => document.documentElement.dataset.theme === "dark";   // base.html sets the theme

    const VERT = "attribute vec2 a; varying vec2 uv; void main() { uv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }";
    const FRAG = `
  precision highp float;
  varying vec2 uv;
  uniform vec2 res;
  uniform float time, reveal, dark, dpr;
  uniform vec3 pointer;                       // x, y (0..1, y up) and how present it is (0..1)
  uniform sampler2D mask;                     // r: the words, g: softly blurred, b: widely blurred
  const float TAU = 6.2831853, LOOP = 16.0;
  // the hero haze's colours (haze.js), and the dark sheet's blueline
  const vec3 BLUE = vec3(0.192, 0.525, 1.0), VIOLET = vec3(0.506, 0.537, 0.859), RED = vec3(0.969, 0.275, 0.275);
  const vec3 YELLOW = vec3(0.957, 0.745, 0.102), GREEN = vec3(0.102, 0.722, 0.427), PALE = vec3(0.659, 0.780, 0.980);
  const vec3 LINE = vec3(0.043, 0.341, 0.816);   // the blueline

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 pick(float h) {                        // a spark's colour: blue most, then the others in the mark's order
    return h < 0.5 ? BLUE : h < 0.68 ? VIOLET : h < 0.8 ? RED : h < 0.9 ? YELLOW : GREEN;
  }

  void main() {
    float ph = TAU * time / LOOP;
    vec3 m = texture2D(mask, uv).rgb;
    float soft = m.g, wide = m.b;               // (m.r, the letters themselves, only seeds the blurs)
    // the pointer's light
    vec2 px = gl_FragCoord.xy, pp = pointer.xy * res;
    float near = pointer.z * exp(-dot(px - pp, px - pp) / (2.0 * pow(150.0 * dpr, 2.0)));
    // the band passing behind the words, leaning with the type, twice a loop
    float xs = fract(time / 8.0) * 1.6 - 0.3;
    float band = exp(-pow((uv.x - xs - (uv.y - 0.5) * 0.22) / 0.07, 2.0));
    // the aura: wide as the banner arrives, then close round the words, breathing once a loop
    float aura = mix(wide * 0.95, wide * 0.72 + soft * 0.4, reveal);
    aura *= (0.85 + 0.15 * sin(ph)) * (1.0 + 1.0 * band) * (1.0 + 0.6 * near);
    // its colour along the line in the mark's order, blue leading: blue, violet, then a little red at the far end;
    // the band carries the warm end of the mark (red into yellow) across
    float x = uv.x;
    vec3 hue = mix(BLUE, VIOLET, smoothstep(0.25, 0.65, x));
    hue = mix(hue, RED, 0.45 * smoothstep(0.62, 0.95, x));
    hue = mix(hue, mix(RED, YELLOW, smoothstep(0.35, 0.75, uv.y)), 0.65 * band);
    // the drawing sheet's grid, spread well past the words and fading out softly toward the canvas's edges, so the line
    // reads as drawn on the sheet itself: fine lines every 24 px, a heavier one every fourth, centred on the column,
    // a little stronger where the aura and the band fall
    float pitch = 24.0 * dpr;
    vec2 gq = (px - res * 0.5) / pitch;
    vec2 f = abs(fract(gq + 0.5) - 0.5) * pitch, F = abs(fract(gq / 4.0 + 0.5) - 0.5) * pitch * 4.0;
    float lines = max(0.45 * (1.0 - smoothstep(0.0, dpr, min(f.x, f.y))), 1.0 - smoothstep(0.0, dpr, min(F.x, F.y)));
    float sheet = 1.0 - smoothstep(0.3, 1.0, length((uv - 0.5) * vec2(1.7, 2.0)));
    float grid = lines * clamp(sheet * 0.85 + wide * 0.5 + band * wide, 0.0, 1.0);
    // sparks: one per cell, drifting up a whole number of cells a loop, each twinkling twice in a loop at its own time
    float cell = 20.0 * dpr;
    vec2 q = (px + vec2(0.0, time * cell * 3.0 / LOOP)) / cell;
    vec2 id = floor(q), lp = fract(q);
    vec2 at = vec2(hash(id), hash(id + 7.31)) * 0.7 + 0.15;
    float h = hash(id + 3.17), life = fract(time / LOOP * 2.0 + h);
    float twinkle = pow(max(0.0, sin(TAU * life)), 4.0);
    float r = (0.9 + 1.3 * h) * dpr / cell;
    float spark = (1.0 - smoothstep(r * 0.4, r, length(lp - at))) * twinkle
                * clamp(wide * 2.2 - soft * 1.5, 0.0, 1.0) * (1.0 + 2.0 * (1.0 - reveal) + 1.6 * near + band);
    // light sheet: tints over the page (a colour with its alpha); dark sheet: light added (paler colours)
    vec3 auraCol = mix(hue, mix(PALE, hue, 0.5), dark);
    float auraA = clamp(aura, 0.0, 1.0) * mix(0.64, 0.52, dark);
    float gridA = grid * mix(0.17, 0.2, dark);
    float sparkA = clamp(spark, 0.0, 1.0) * mix(0.85, 0.95, dark);
    // laid over one another, back to front (premultiplied): grid, aura, sparks
    vec3 gc = mix(LINE, PALE, dark);
    vec3 col = gc * gridA;
    float a = gridA;
    col = auraCol * auraA + col * (1.0 - auraA); a = auraA + a * (1.0 - auraA);
    vec3 sc = mix(pick(h), mix(PALE, pick(h), 0.5), dark);
    col = sc * sparkA + col * (1.0 - sparkA); a = sparkA + a * (1.0 - sparkA);
    // a grain in the light, as the haze has, and a dither under it, so the faint ends of the blur show no steps
    float n = hash(px) - 0.5;
    float a2 = clamp(a + n * 2.0 / 255.0, 0.0, 1.0);
    col = a > 0.0 ? col * (a2 / a) : vec3(0.0);
    col = clamp(col + n * 0.07 * a2, 0.0, a2);
    gl_FragColor = vec4(col, a2);
  }`;

    const shader = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader");
      return sh;
    };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link");
    } catch (e) {
      console.error(e);                     // the styles' glow stays
      return;
    }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // one triangle over all
    const at = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(["res", "time", "reveal", "dark", "dpr", "pointer", "mask"]
      .map((k) => [k, gl.getUniformLocation(prog, k)]));
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    gl.uniform1i(u.mask, 0);

    // The mask: the headline drawn where it stands, letter by letter (each at its own box, so the page's spacing and line
    // breaks hold), three ways: the letters, a soft blur and a wide one (the blurs as shadows thrown from letters drawn
    // off the canvas), each on a canvas of its own and packed into one texture's red, green and blue
    const layers = [0, 1, 2].map(() => document.createElement("canvas"));
    const packed = document.createElement("canvas");
    let dpr = 1;
    const paintMask = () => {
      const box = canvas.getBoundingClientRect(), cs = getComputedStyle(title);
      const W = canvas.width, H = canvas.height, sx = W / Math.max(1, box.width), sy = H / Math.max(1, box.height);
      const chars = [], range = document.createRange();
      const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        for (let i = 0; i < n.data.length; i++) {
          if (!n.data[i].trim()) continue;
          range.setStart(n, i); range.setEnd(n, i + 1);
          const r = range.getClientRects()[0];
          if (r && r.width) chars.push([n.data[i], (r.left - box.left) * sx, (r.top - box.top) * sy, r.height * sy]);
        }
      }
      const size = parseFloat(cs.fontSize) * sy, off = W + 2000;
      const alphas = layers.map((c, k) => {
        c.width = W; c.height = H;
        const x = c.getContext("2d", { willReadFrequently: true });
        x.font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
        x.textBaseline = "alphabetic";
        const fm = x.measureText("Hg");
        const asc = fm.fontBoundingBoxAscent || size * 0.92, desc = fm.fontBoundingBoxDescent || size * 0.24;
        const blur = [0, 12, 44][k] * dpr;
        x.fillStyle = "#fff"; x.shadowColor = blur ? "#fff" : "transparent"; x.shadowBlur = blur;
        x.shadowOffsetX = blur ? off : 0;
        for (const [ch, cx, cy, h] of chars) x.fillText(ch, cx - (blur ? off : 0), cy + (h - asc - desc) / 2 + asc);
        return x.getImageData(0, 0, W, H).data;
      });
      packed.width = W; packed.height = H;
      const px = packed.getContext("2d"), img = px.createImageData(W, H), d = img.data;
      // a blurred thin stroke peaks far below full: each blur is stretched to reach full where the words are densest
      const peak = [1, 2].map((k) => { let mx = 1; for (let i = 3; i < d.length; i += 4) mx = Math.max(mx, alphas[k][i]); return 255 / mx; });
      for (let i = 0; i < d.length; i += 4) {
        d[i] = alphas[0][i + 3];
        d[i + 1] = Math.min(255, alphas[1][i + 3] * peak[0]);
        d[i + 2] = Math.min(255, alphas[2][i + 3] * peak[1]);
        d[i + 3] = 255;
      }
      px.putImageData(img, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, packed);
    };

    const STILL_AT = 3.0;                   // the still frame's moment in the loop: the band behind the first words
    const REVEAL_MS = 1600;
    let visible = false, seenAt = 0, frame = 0, last = 0, stale = true;
    const start = performance.now();
    const target = { x: 0.5, y: 0.5, z: 0 }, ptr = { x: 0.5, y: 0.5, z: 0 };

    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); stale = true; }
      if (stale) { paintMask(); stale = false; }
    };
    const draw = (now) => {
      size();
      const calm = still.matches;
      const r = calm ? 1 : seenAt ? Math.min(1, (now - seenAt) / REVEAL_MS) : 0;
      for (const k of ["x", "y", "z"]) ptr[k] += (target[k] - ptr[k]) * 0.08;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.time, calm ? STILL_AT : (now - start) / 1000);
      gl.uniform1f(u.reveal, 1 - (1 - r) ** 3);
      gl.uniform1f(u.dark, darkSheet() ? 1 : 0);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform3f(u.pointer, ptr.x, ptr.y, calm ? 0 : ptr.z);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!host.classList.contains("is-live")) host.classList.add("is-live");
    };
    const tick = (now) => {
      frame = 0;
      if (now - last >= 30) { last = now; draw(now); }       // about 30 frames a second: the light moves slowly
      if (visible && !document.hidden && !still.matches) frame = requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick); };
    const redraw = () => { stale = true; if (still.matches || !frame) draw(performance.now()); };

    // the words wait, blurred, for the banner to come into view, now that the light can gather round them
    host.classList.add("is-waiting");
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !seenAt) { seenAt = performance.now(); host.classList.add("is-shown"); }
      wake();
    }, { threshold: 0.25 }).observe(host);
    new ResizeObserver(redraw).observe(canvas);
    title.addEventListener("transitionend", (e) => { if (e.propertyName === "transform") redraw(); });   // settled: trace them again
    if (document.fonts) document.fonts.ready.then(redraw);   // the mask needs the face the words are set in
    document.addEventListener("visibilitychange", wake);
    still.addEventListener("change", () => { draw(performance.now()); wake(); });
    document.addEventListener("themechange", redraw);
    host.addEventListener("pointermove", (e) => {
      const box = canvas.getBoundingClientRect();
      target.x = (e.clientX - box.left) / box.width;
      target.y = 1 - (e.clientY - box.top) / box.height;
      target.z = 1;
    });
    host.addEventListener("pointerleave", () => { target.z = 0; });
    draw(performance.now());
  }
})();
