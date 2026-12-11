/* ---- direction 1 ---- */
/* Direction 1, product first: shared helpers for the v1 sections.
   TacitD1.scene(key, play) runs play(ctl) while #key's v1 is shown and on screen, and stops it otherwise.
   ctl.wait(ms) rejects when the scene stops, so a play loop is plain async code. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STOP = { stop: true };
  const cache = new Map();

  function json(url, ms = 10000) {
    if (!cache.has(url)) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const t = ctrl ? setTimeout(() => ctrl.abort(), ms) : 0;
      cache.set(url, fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then((r) => (r.ok ? r.json() : null)).catch(() => null).finally(() => clearTimeout(t)));
    }
    return cache.get(url);
  }

  const px = () => (window.Tacit && window.Tacit.px && window.Tacit.px()) || null;
  /* the app reads public prices once (CoinGecko, DexScreener, mempool.space); the landing asks for them too */
  let asked = false;
  function onPrices(fn) {
    const now = px();
    if (now) fn(now);
    document.addEventListener('tacit:prices', (e) => fn(e.detail || px()));
    if (!asked && !now && window.Tacit && window.Tacit.prices) { asked = true; try { window.Tacit.prices(); } catch (e) { /* quiet: the boxes keep their fallbacks */ } }
  }

  const num = (v, d = 4) => {
    if (window.Tacit && window.Tacit.fmtNum) return window.Tacit.fmtNum(v, d);
    if (!isFinite(v) || v <= 0) return '0';
    return v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? (+v.toFixed(2)).toLocaleString('en-US') : String(+v.toPrecision(d));
  };
  const usd = (v) => {
    if (window.Tacit && window.Tacit.fmtUsd) return window.Tacit.fmtUsd(v);
    return v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v > 0 ? v.toPrecision(2) : '0';
  };

  function scene(key, play) {
    const el = document.querySelector('#' + key + ' > .v[data-v="1"]');
    if (!el) return null;
    let seen = false, gen = 0, running = false;
    const pend = new Set();
    const ctl = {
      el, reduce,
      wait(ms) {
        const g = gen;
        return new Promise((res, rej) => {
          const o = { rej };
          o.t = setTimeout(() => { pend.delete(o); g === gen ? res() : rej(STOP); }, ms);
          pend.add(o);
        });
      },
      /* run fn on every frame until the scene stops; fn gets the time and returns false to end */
      frames(fn) {
        const g = gen;
        return new Promise((res, rej) => {
          const step = (t) => {
            if (g !== gen) return rej(STOP);
            if (fn(t) === false) return res();
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      },
      get on() { return running; },
    };
    function start() {
      if (running) return;
      running = true;
      gen++;
      Promise.resolve().then(() => play(ctl)).catch((e) => { if (e !== STOP) console.error(e); });
    }
    function stop() {
      if (!running) return;
      running = false;
      gen++;
      pend.forEach((o) => { clearTimeout(o.t); o.rej(STOP); });
      pend.clear();
    }
    const update = () => (!el.hidden && seen && !document.hidden ? start() : stop());
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; update(); }, { rootMargin: '60px 0px' }).observe(el);
    } else { seen = true; }
    document.addEventListener('tacit:show', (e) => {
      const d = e.detail || {};
      if (d.section === key || d.section === '*') requestAnimationFrame(update);
    });
    document.addEventListener('visibilitychange', update);
    ctl.restart = () => { stop(); update(); };
    return ctl;
  }

  window.TacitD1 = { reduce, STOP, json, px, onPrices, num, usd, scene };
})();

/* ---- direction 2 ---- */
/* Direction 2, security print.
   Guilloché and security tint are drawn by raw WebGL, then printed as the app's glyphs through TacitAscii.post(),
   so every engraving reads as the same glyph texture as the app's menu art and empty states.
   One WebGL context serves the whole direction: each plate is rendered at a few sub-samples per character cell,
   copied to its own small source canvas and posted as characters on the plate's visible canvas.
   TacitD2.plate(host, { frag, size, anim, loupe, u, layout, before, fps }) returns the plate. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SX = 2, SY = 4;
  const plates = new Set();
  const progs = new Map();
  let gl = null, glc = null, gl2 = false, buf = null, raf = 0, ready = false;

  const VS2 = '#version 300 es\nin vec2 a;\nvoid main(){gl_Position=vec4(a,0.,1.);}';
  const VS1 = 'attribute vec2 a;\nvoid main(){gl_Position=vec4(a,0.,1.);}';
  const H2 = '#version 300 es\nprecision highp float;\nout vec4 o;\n';
  const H1 = '#extension GL_OES_standard_derivatives : enable\nprecision highp float;\n#define o gl_FragColor\n';

  /* the engraver's kit, in css pixels. Every figure returns line coverage; line widths are in sub-samples. */
  const LIB = `
#define PI 3.14159265
#define TAU 6.28318531
uniform vec2 uR;
uniform vec2 uS;
uniform vec2 uV;
uniform float uT;
uniform vec4 uPtr;
uniform float uWt;
vec2 dX; vec2 dY; vec2 p0; float pw; float pw0; float rimD = 1e5;
vec2 P0() { return vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y) / uR * uS; }
float iso(float x, vec2 G, float w) {
  w *= uWt;
  float fw = max(abs(dot(G, dX)) + abs(dot(G, dY)), 1e-5);
  float d = abs(fract(x + .5) - .5) / fw;
  float l = clamp(w * .5 + .5 - d, 0., 1.);
  return mix(l, min(w * fw, 1.), smoothstep(.3, .7, fw));
}
vec2 start(float z) {
  p0 = P0();
  pw0 = .5 * (length(dFdx(p0)) + length(dFdy(p0)));
  vec2 p = p0;
  if (uPtr.z > .5) {
    vec2 d = p0 - uPtr.xy; float r = length(d);
    rimD = r - uPtr.w;
    if (r < uPtr.w) p = uPtr.xy + d / z;
  }
  dX = dFdx(p); dY = dFdy(p);
  pw = .5 * (length(dX) + length(dY));
  return p;
}
float rim(float w) { return clamp(w * .5 + .5 - abs(rimD) / pw0, 0., 1.); }
float fill(float sd) { return clamp(.5 - sd / pw, 0., 1.); }
float fill0(float sd) { return clamp(.5 - sd / pw0, 0., 1.); }
float stroke(float sd, float w) { return clamp(w * .5 + .5 - abs(sd) / pw, 0., 1.); }
float sdBox(vec2 p, vec2 c, vec2 b, float r) { vec2 q = abs(p - c) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float band(vec2 q, float r0, float a, float k, float n, float ph, float w) {
  float r = length(q), s = (r - r0) / a;
  if (abs(s) >= 1.) return 0.;
  float th = atan(q.y, q.x), as = asin(s), c = sqrt(max(1. - s * s, 1e-3));
  vec2 rh = q / max(r, 1e-3), tt = vec2(-rh.y, rh.x);
  vec2 g1 = rh / (a * c) * n / TAU, g2 = tt * k / max(r, 1.) * n / TAU;
  float b = (k * th + ph) * n / TAU;
  return max(iso(as * n / TAU - b, g1 - g2, w), iso((PI - as) * n / TAU - b, -g1 - g2, w));
}
float wave(vec2 l, vec2 ex, vec2 ey, float a, float lam, float n, float ph, float w) {
  float s = l.y / a;
  if (abs(s) >= 1.) return 0.;
  float as = asin(s), c = sqrt(max(1. - s * s, 1e-3)), kx = TAU / lam;
  vec2 gy = ey / (a * c) * n / TAU, gx = ex * kx * n / TAU;
  float b = (kx * l.x + ph) * n / TAU;
  return max(iso(as * n / TAU - b, gy - gx, w), iso((PI - as) * n / TAU - b, -gy - gx, w));
}
float rose(vec2 q, float sp, float k, float a, float ph, float w) {
  float r = length(q), th = atan(q.y, q.x);
  vec2 rh = q / max(r, 1e-3), tt = vec2(-rh.y, rh.x);
  float sn = sin(k * th + ph), cs = cos(k * th + ph);
  float m1 = 1. + a * sn, m2 = 1. - a * sn;
  return max(iso(r * m1 / sp, (rh * m1 + tt * a * k * cs) / sp, w), iso(r * m2 / sp, (rh * m2 - tt * a * k * cs) / sp, w));
}
float tint(vec2 p, float sp, float amp, float lam, float ph, float w) {
  float kx = TAU / lam, sn = sin(kx * p.x + ph), cs = cos(kx * p.x + ph);
  return max(iso((p.y + amp * sn) / sp, vec2(amp * kx * cs, 1.) / sp, w), iso((p.y - amp * sn) / sp, vec2(-amp * kx * cs, 1.) / sp, w));
}
vec4 INK(float a) { return vec4(a); }
vec4 DIM(float a) { return vec4(.55, .55, .55, 1.) * a; }
vec4 SIG(float a) { return vec4(.97, .58, .1, 1.) * a; }
vec4 over(vec4 d, vec4 s) { return s + d * (1. - s.a); }
`;

  function boot() {
    glc = document.createElement('canvas');
    glc.width = 256; glc.height = 256;
    const opt = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true };
    gl = glc.getContext('webgl2', opt); gl2 = !!gl;
    if (!gl) { gl = glc.getContext('webgl', opt); if (gl && !gl.getExtension('OES_standard_derivatives')) gl = null; }
    if (!gl) return false;
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); progs.clear(); ready = false; });
    glc.addEventListener('webglcontextrestored', () => {
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      ready = true; plates.forEach((p) => (p.dirty = true)); kick();
    });
    return true;
  }

  function program(frag) {
    if (progs.has(frag)) return progs.get(frag);
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, gl2 ? VS2 : VS1), fs = sh(gl.FRAGMENT_SHADER, (gl2 ? H2 : H1) + LIB + frag);
    gl.attachShader(pr, vs); gl.attachShader(pr, fs);
    gl.bindAttribLocation(pr, 0, 'a');
    gl.linkProgram(pr);
    let out = null;
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) out = { pr, loc: new Map() };
    else console.warn('d2 shader:', gl.getShaderInfoLog(fs));
    progs.set(frag, out);
    return out;
  }
  function uni(P, k, v) {
    let l = P.loc.get(k);
    if (l === undefined) { l = gl.getUniformLocation(P.pr, k); P.loc.set(k, l); }
    if (l === null) return;
    if (typeof v === 'number') gl.uniform1f(l, v);
    else if (v.length === 2) gl.uniform2fv(l, v);
    else if (v.length === 3) gl.uniform3fv(l, v);
    else gl.uniform4fv(l, v);
  }

  const cssv = (el, n, fb) => getComputedStyle(el).getPropertyValue(n).trim() || fb;
  function colors(p) {
    p.c = { base: cssv(p.host, '--ink-2', '#9A9BA1'), ink: cssv(p.host, '--ink', '#E4E4E1'), sig: cssv(p.host, '--signal', '#F7931A') };
  }
  function size(p) {
    const W = p.host.clientWidth, H = p.host.clientHeight;
    if (!W || !H || !window.TacitAscii) return false;
    const fs = typeof p.o.size === 'function' ? p.o.size(W, H) : (p.o.size || 9);
    if (W === p.W && H === p.H && fs === p.fs) return true;
    const m = TacitAscii.measure(fs);
    p.W = W; p.H = H; p.fs = fs; p.m = m;
    p.cols = Math.ceil(W / m.w); p.rows = Math.ceil(H / m.h);
    p.src.width = p.cols * SX; p.src.height = p.rows * SY;
    p.dpr = Math.min(2, devicePixelRatio || 1);
    p.view.width = Math.round(W * p.dpr); p.view.height = Math.round(H * p.dpr);
    if (p.o.layout) p.o.layout(p);
    p.dirty = true;
    return true;
  }

  function draw(p, now) {
    const P = program(p.o.frag);
    if (!P) return;
    const w = p.src.width, h = p.src.height;
    if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
    gl.viewport(0, 0, w, h);
    gl.useProgram(P.pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    uni(P, 'uR', [w, h]);
    uni(P, 'uS', [p.cols * p.m.w, p.rows * p.m.h]);
    uni(P, 'uV', [p.W, p.H]);
    uni(P, 'uT', reduce || !p.o.anim ? (p.o.still || 7) : p.t);
    uni(P, 'uPtr', p.ptr);
    uni(P, 'uWt', p.o.weight || 1);
    for (const k in p.u) uni(P, k, p.u[k]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const sx = p.sx || (p.sx = p.src.getContext('2d'));
    sx.clearRect(0, 0, w, h);
    sx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
    TacitAscii.post(p.src, p.view, { W: p.W, H: p.H, dpr: p.dpr, size: p.fs, base: p.c.base, ink: p.c.ink, sig: p.c.sig });
    p.dirty = false;
  }

  function frame(now) {
    raf = 0;
    if (!ready) return;
    let again = false;
    for (const p of plates) {
      if (!p.vis) continue;
      if (!p.W && !size(p)) continue;
      const busy = p.o.before ? !!p.o.before(p, now) : false;
      if ((p.o.anim && !reduce) || busy) {
        again = true;
        const dt = Math.min(0.1, (now - (p.last || now)) / 1000);
        if (now - (p.drawn || 0) >= 1000 / (p.o.fps || 24) - 2) { p.t += dt; p.last = now; p.dirty = true; }
      } else p.last = now;
      if (p.dirty) { p.drawn = now; draw(p, now); }
    }
    if (again) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && ready) raf = requestAnimationFrame(frame); }

  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      const p = e.target._d2;
      if (!p) continue;
      p.vis = e.isIntersecting;
      if (p.vis) { colors(p); size(p); p.dirty = true; p.last = 0; kick(); }
    }
  }, { rootMargin: '80px' });
  const ro = new ResizeObserver((es) => { for (const e of es) { const p = e.target._d2; if (p && p.vis && size(p)) kick(); } });

  function plate(host, o) {
    const view = document.createElement('canvas');
    view.className = 'd2-cv';
    view.setAttribute('aria-hidden', 'true');
    host.prepend(view);
    const p = { host, view, src: document.createElement('canvas'), o, u: Object.assign({}, o.u || {}), W: 0, H: 0, fs: 0, vis: false, dirty: true, ptr: [0, 0, 0, 0], t: o.t0 || Math.random() * 40 };
    p.set = (k, v) => { p.u[k] = v; p.dirty = true; kick(); };
    p.redraw = () => { p.dirty = true; kick(); };
    p.kick = kick;
    host._d2 = p;
    if (!gl) { host.classList.add('d2-flat'); return p; }
    if (o.loupe) {
      host.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const r = host.getBoundingClientRect();
        p.ptr = [e.clientX - r.left, e.clientY - r.top, 1, typeof o.loupe === 'function' ? o.loupe(p) : o.loupe];
        p.redraw();
      });
      host.addEventListener('pointerleave', () => { p.ptr = [0, 0, 0, 0]; p.redraw(); });
    }
    plates.add(p);
    io.observe(host);
    ro.observe(host);
    return p;
  }

  const ok = !!(window.TacitAscii && boot());
  window.TacitD2 = { plate, ok, reduce };
  const go = () => { ready = ok; plates.forEach((p) => { p.fs = 0; p.W = 0; p.dirty = true; }); kick(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(go, 0)); else go();
  document.addEventListener('tacit:theme', () => { plates.forEach((p) => { colors(p); p.dirty = true; }); kick(); });
  document.addEventListener('tacit:show', () => requestAnimationFrame(() => { plates.forEach((p) => { if (p.vis) { colors(p); p.dirty = true; } }); kick(); }));
})();

/* ---- direction 3 ---- */
/* Direction 3, "One note, two chains".
   One WebGL context draws every scene of this direction (a struck note, blocks, guide lines) into a small square
   frame; each view then redraws that frame in characters through window.TacitAscii.post(), as the app's menu art is
   drawn. Intensity is written as alpha, so dark metal reads as sparse glyphs and light as dense ones; orange stays
   orange. On desktop a scene is pinned (a sticky box) and its state comes from the steps scrolling beside it; on a
   phone each step carries its own figure above its text. Scroll drives the drawing; text never moves. */
(() => {
  if (window.D3N) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const GS = 720;

  /* ---------- 4x4 matrices, column-major ---------- */
  const M = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
      return o;
    },
    of(...ms) { return ms.reduce((acc, m) => M.mul(acc, m)); },
    T(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); },
    S(x, y = x, z = x) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); },
    RX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    RY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    RZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    persp(fov, asp, n, f) {
      const t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
      o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f);
      return o;
    },
    look(e, c) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
      let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = zz, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;
      const xy = 0, yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
    },
    /* inverse transpose of the upper 3x3, for normals */
    nrm(m) {
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
      const C00 = e * i - h * f, C01 = -(b * i - h * c), C02 = b * f - e * c;
      const C10 = -(d * i - g * f), C11 = a * i - g * c, C12 = -(a * f - d * c);
      const C20 = d * h - g * e, C21 = -(a * h - g * b), C22 = a * e - d * b;
      const det = a * C00 + d * C01 + g * C02 || 1;
      return new Float32Array([C00 / det, C10 / det, C20 / det, C01 / det, C11 / det, C21 / det, C02 / det, C12 / det, C22 / det]);
    },
    det3(m) { return m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]); },
    apply(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]]; },
  };

  /* ---------- shaders ---------- */
  const n3 = (x, y, z) => { const l = Math.hypot(x, y, z); return `vec3(${(x / l).toFixed(4)}, ${(y / l).toFixed(4)}, ${(z / l).toFixed(4)})`; };
  const LIGHT = `
const vec3 L1 = ${n3(-0.5, 0.62, 0.62)};
const vec3 L2 = ${n3(0.85, 0.12, 0.45)};
const vec3 L3 = ${n3(0.25, 0.45, -0.85)};
float strip(vec3 d, vec3 L, float w, float h, float s) {
  float c = dot(d, L);
  if (c <= 0.0) return 0.0;
  vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), L));
  vec3 U = cross(L, R);
  float u = abs(dot(d, R)) / c, v = abs(dot(d, U)) / c;
  return (1.0 - smoothstep(w - s, w + s, u)) * (1.0 - smoothstep(h - s, h + s, v));
}
float shade(vec3 n, vec3 V, float gloss) {
  float d = 0.07 + 0.5 * max(dot(n, L1), 0.0) + 0.2 * max(dot(n, L2), 0.0);
  vec3 R = reflect(-V, n);
  float sp = strip(R, L1, 0.2, 0.9, 0.07) + 0.7 * strip(R, L2, 0.12, 1.3, 0.05) + 0.8 * strip(R, L3, 0.7, 0.25, 0.08);
  float fr = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.0);
  return d + gloss * (0.5 * sp + 0.28 * fr);
}`;
  const VS_MESH = `
attribute vec3 aP; attribute vec3 aN;
uniform mat4 uM, uVP; uniform mat3 uNM;
varying vec3 vO, vON, vW, vN;
void main() { vO = aP; vON = aN; vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = uNM * aN; gl_Position = uVP * w; }`;
  const FS_COIN = `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 vO, vON, vW, vN;
uniform sampler2D uTex, uPat;
uniform mat3 uNM;
uniform vec3 uCam, uTone;
uniform vec4 uClipO, uClipW;
uniform float uSide, uA, uEmboss, uInk, uTick, uGain, uCutI;
uniform vec2 uCells, uFrame;
${LIGHT}
void main() {
  if (dot(uClipO.xyz, vO) + uClipO.w < 0.0) discard;
  if (dot(uClipW.xyz, vW) + uClipW.w < 0.0) discard;
  if (!gl_FrontFacing) { float c = uCutI * uA; gl_FragColor = vec4(vec3(c), c); return; }
  vec3 V = normalize(uCam - vW);
  vec3 on = normalize(vON);
  float rr = length(vO.xy);
  vec2 uv = vO.xy / 1.732 + 0.5; uv.y = 1.0 - uv.y;
  if (uSide < 0.0) uv.x = 1.0 - uv.x;
  float ex = 2.0 / 512.0;
  vec4 tc = texture2D(uTex, uv);
  float hR = texture2D(uTex, uv + vec2(ex, 0.0)).r;
  float hL = texture2D(uTex, uv - vec2(ex, 0.0)).r;
  float hU = texture2D(uTex, uv - vec2(0.0, ex)).r;
  float hD = texture2D(uTex, uv + vec2(0.0, ex)).r;
  vec2 cell = floor(gl_FragCoord.xy / (uFrame / uCells));
  float pi = mod(cell.x + (uCells.y - 1.0 - cell.y) * 7.0 + uTick, 24.0);
  float seal = texture2D(uPat, vec2((pi + 0.5) / 24.0, 0.5)).r;
  float dep = uEmboss * 0.012 / (2.0 * ex * 1.732);
  vec2 g = vec2((hR - hL) * uSide, hU - hD) * dep;
  vec3 n = on;
  float kind = 0.0, relief = 0.0, gloss = 1.0, base = 0.0;
  if (abs(on.z) > 0.9 && rr < 0.862) {
    n = normalize(vec3(-g, uSide));
    relief = smoothstep(0.4, 0.85, tc.r) * uEmboss;
    kind = tc.g > 0.75 ? 2.0 : (tc.g > 0.25 ? 1.0 : 0.0);
    gloss = 0.55;
  } else if (abs(on.z) < 0.3 && rr > 0.99) {
    float a = atan(vO.y, vO.x);
    float ph = a * 110.0 / 6.2831853;
    float fw = fwidth(ph);
    float f = fract(ph) - 0.5;
    float amp = 0.7 * (1.0 - smoothstep(0.35, 0.8, fw));
    vec2 rad = normalize(vO.xy);
    vec2 tg = vec2(-rad.y, rad.x);
    n = normalize(vec3(rad + tg * sign(f) * amp, 0.0));
    base = 0.08;
  } else {
    base = 0.12;
  }
  vec3 nw = normalize(uNM * n);
  float I = (shade(nw, V, gloss) + base) * uGain * 0.78 + relief * 0.45;
  vec3 col = vec3(1.0);
  if (kind > 1.5) { col = uTone; I = max(I, 0.64); }
  else if (kind > 0.5) { I = mix(I * 0.45, seal, uInk); }
  I = clamp(I, 0.0, 1.0) * uA;
  gl_FragColor = vec4(col * I, I);
}`;
  const FS_FLAT = `precision mediump float;
varying vec3 vO, vON, vW, vN;
uniform vec3 uCam, uTone; uniform float uA, uGain; uniform vec4 uClipW;
${LIGHT}
void main() {
  if (dot(uClipW.xyz, vW) + uClipW.w < 0.0) discard;
  vec3 n = normalize(vN);
  float I = clamp((0.12 + 0.6 * max(dot(n, L1), 0.0) + 0.24 * max(dot(n, L2), 0.0) + 0.1 * max(n.y, 0.0)) * uGain, 0.0, 1.0) * uA;
  gl_FragColor = vec4(uTone * I, I);
}`;
  const VS_LINE = `attribute vec3 aP; void main() { gl_Position = vec4(aP, 1.0); }`;
  const FS_LINE = `precision mediump float; uniform vec3 uTone; uniform float uA; void main() { gl_FragColor = vec4(uTone * uA, uA); }`;

  /* ---------- geometry ---------- */
  /* the note: a lathe with a field, a raised rim, a rounded bevel and a reeded edge; front half then back half */
  const FZ = 0.05, RZ = 0.074, RI = 0.862, RW = 0.885, RO = 0.952, BR = 0.048;
  function profile() {
    const bevel = [];
    for (let k = 0; k <= 6; k++) { const a = (Math.PI / 2) * (1 - k / 6); bevel.push([RO + BR * Math.cos(a), RZ - BR + BR * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    const front = [
      [[0, FZ, 0, 1], [RI, FZ, 0, 1]],
      [[RI, FZ, -0.7, 0.71], [RW, RZ, -0.7, 0.71]],
      [[RW, RZ, 0, 1], ...bevel, [1, 0, 1, 0]],
    ];
    const back = front.map((s) => s.map(([r, z, nr, nz]) => [r, -z, nr, -nz]).reverse()).reverse();
    return { front, back };
  }
  function lathe(strips, seg, pos, nor, idx) {
    for (const s of strips) {
      const base = pos.length / 3;
      for (const [r, z, nr, nz] of s) {
        for (let k = 0; k <= seg; k++) {
          const a = (k / seg) * TAU, c = Math.cos(a), si = Math.sin(a);
          pos.push(r * c, r * si, z); nor.push(nr * c, nr * si, nz);
        }
      }
      for (let i = 0; i < s.length - 1; i++) for (let k = 0; k < seg; k++) {
        const a = base + i * (seg + 1) + k, b = a + seg + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  function coinMesh() {
    const { front, back } = profile();
    const pos = [], nor = [], fi = [], bi = [];
    lathe(front, 112, pos, nor, fi);
    lathe(back, 112, pos, nor, bi);
    return { pos, nor, idx: fi.concat(bi), split: fi.length, count: fi.length + bi.length, strips: front.concat(back) };
  }
  function boxMesh() {
    const pos = [], nor = [], idx = [];
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [x, y, z] of F) {
      const u = Math.abs(y) === 1 ? [1, 0, 0] : [0, 1, 0];
      const v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
      const b = pos.length / 3;
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(0.5 * (x + s * u[0] + t * v[0]), 0.5 * (y + s * u[1] + t * v[1]), 0.5 * (z + s * u[2] + t * v[2]));
        nor.push(x, y, z);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return { pos, nor, idx, count: 36 };
  }
  /* the note as construction lines: rings at each break of the profile, meridians every 15 degrees */
  function coinWire() {
    const { front, back } = profile();
    const out = [], rings = [];
    const pts = [front[0][1], front[1][1], front[2][0], front[2][front[2].length - 1], back[0][0], back[1][0], back[2][0]];
    for (const [r, z] of pts) rings.push([r, z]);
    for (const [r, z] of rings) for (let k = 0; k < 72; k++) {
      const a = (k / 72) * TAU, b = ((k + 1) / 72) * TAU;
      out.push(r * Math.cos(a), r * Math.sin(a), z, r * Math.cos(b), r * Math.sin(b), z);
    }
    const prof = [[0, FZ], [RI, FZ], [RW, RZ], [RO, RZ], [1, RZ - BR], [1, -(RZ - BR)], [RO, -RZ], [RW, -RZ], [RI, -FZ], [0, -FZ]];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU, c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < prof.length - 1; i++) out.push(prof[i][0] * c, prof[i][0] * s, prof[i][1], prof[i + 1][0] * c, prof[i + 1][0] * s, prof[i + 1][1]);
    }
    return out;
  }

  /* ---------- faces, drawn once per kind (512 px: height in red, material in green: 0 metal, .5 seal, 1 enamel) ---------- */
  const FS = 512, FC = FS / 2, FPX = FS / 2 / 0.866;
  const fx = (x) => FC + x * FPX, fy = (y) => FC - y * FPX, fl = (v) => v * FPX;
  function faceCanvas(kind) {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = FS; return c.getContext('2d', { willReadFrequently: true }); };
    const H = mk(), Mt = mk();
    const g = (v) => `rgb(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)})`;
    const put = (h, m, fn) => {
      for (const [x, v] of [[H, h], [Mt, m]]) {
        if (v == null) continue;
        x.save(); x.fillStyle = x.strokeStyle = g(v); x.lineCap = 'round'; x.lineJoin = 'round'; fn(x); x.restore();
      }
    };
    put(0.3, 0, (x) => x.fillRect(0, 0, FS, FS));
    put(0.62, null, (x) => { x.lineWidth = fl(0.022); x.beginPath(); x.arc(FC, FC, fl(0.8), 0, TAU); x.stroke(); });
    const text = (str, y, size, weight, family, h = 0.95, m = 0) => put(h, m, (x) => {
      x.font = `${weight} ${fl(size)}px ${family}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(str, FC, fy(y));
    });
    const SANS = '"Schibsted Grotesk", sans-serif', MONO = '"IBM Plex Mono", monospace';
    const band = (x0, y0, x1, y1) => put(0.12, 0.5, (x) => { x.beginPath(); x.roundRect ? x.roundRect(fx(x0), fy(y1), fl(x1 - x0), fl(y1 - y0), fl(0.03)) : x.rect(fx(x0), fy(y1), fl(x1 - x0), fl(y1 - y0)); x.fill(); });
    if (kind === 'tac' || kind === 'teth' || kind === 'cbtc' || kind === 'cusd') {
      const cy = 0.32, k = 0.25 / 13;
      const P = (u, v) => [fx((u - 16) * k), fy(cy - (v - 16) * k)];
      if (kind === 'tac') {
        put(1, 0, (x) => { x.lineWidth = fl(2.6 * k * 1.25); x.beginPath(); x.arc(fx(0), fy(cy), fl(13 * k), 0, TAU); x.stroke(); });
        put(0.92, 1, (x) => {
          x.lineWidth = fl(2.9 * k * 1.3);
          x.beginPath(); x.moveTo(...P(17.5, 7)); x.lineTo(...P(13, 22.5)); x.quadraticCurveTo(...P(13, 25), ...P(18, 24)); x.stroke();
          x.lineWidth = fl(2.5 * k * 1.3); x.beginPath(); x.moveTo(...P(10, 11)); x.lineTo(...P(21, 11)); x.stroke();
        });
      } else if (kind === 'teth') {
        const s = 0.23, D = (u, v) => [fx(u * s), fy(cy + v * s)];
        put(1, 0, (x) => {
          x.beginPath(); x.moveTo(...D(0, 1.1)); x.lineTo(...D(0.66, 0.02)); x.lineTo(...D(0, -0.36)); x.lineTo(...D(-0.66, 0.02)); x.closePath(); x.fill();
          x.beginPath(); x.moveTo(...D(-0.66, -0.16)); x.lineTo(...D(0, -0.54)); x.lineTo(...D(0.66, -0.16)); x.lineTo(...D(0, -1.1)); x.closePath(); x.fill();
        });
        put(0.55, null, (x) => { x.beginPath(); x.moveTo(...D(0, 1.1)); x.lineTo(...D(-0.66, 0.02)); x.lineTo(...D(0, -0.36)); x.closePath(); x.fill(); });
      } else {
        put(1, 0, (x) => {
          x.font = `700 ${fl(0.5)}px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillText(kind === 'cbtc' ? 'B' : '$', fx(0), fy(cy - 0.01));
          if (kind === 'cbtc') { x.lineWidth = fl(0.045); x.lineCap = 'butt'; for (const u of [-0.04, 0.05]) { x.beginPath(); x.moveTo(fx(u), fy(cy + 0.31)); x.lineTo(fx(u), fy(cy + 0.2)); x.moveTo(fx(u), fy(cy - 0.21)); x.lineTo(fx(u), fy(cy - 0.32)); x.stroke(); } }
        });
      }
      band(-0.56, -0.25, 0.56, -0.03);
      text({ tac: 'TAC', teth: 'tETH', cbtc: 'cBTC', cusd: 'cUSD' }[kind], -0.47, 0.2, 700, SANS);
    } else if (kind === 'curve') {
      /* secp256k1: y^2 = x^3 + 7, drawn as a raised line over its axes */
      const sx = 0.115, sy = 0.068, ox = -0.12, oy = 0.08;
      const X = (u) => fx(ox + u * sx), Y = (v) => fy(oy + v * sy);
      put(0.55, null, (x) => {
        x.lineWidth = fl(0.012);
        x.beginPath(); x.moveTo(X(-2.6), Y(0)); x.lineTo(X(3.4), Y(0)); x.moveTo(X(0), Y(-5.6)); x.lineTo(X(0), Y(5.6)); x.stroke();
      });
      put(1, 0, (x) => {
        x.lineWidth = fl(0.04);
        x.beginPath();
        const x0 = -Math.cbrt(7);
        let first = true;
        for (let i = 0; i <= 120; i++) { const u = x0 + (3.15 - x0) * (1 - Math.cos((i / 120) * Math.PI / 2)); const v = Math.sqrt(Math.max(0, u * u * u + 7)); if (first) { x.moveTo(X(u), Y(v)); first = false; } else x.lineTo(X(u), Y(v)); }
        x.moveTo(X(x0), Y(0));
        for (let i = 0; i <= 120; i++) { const u = x0 + (3.15 - x0) * (1 - Math.cos((i / 120) * Math.PI / 2)); const v = Math.sqrt(Math.max(0, u * u * u + 7)); x.lineTo(X(u), Y(-v)); }
        x.stroke();
      });
      text('secp256k1', 0.6, 0.13, 500, MONO);
      text('y² = x³ + 7', -0.56, 0.15, 500, MONO);
    } else if (kind === 'seal') {
      put(0.2, 0.5, (x) => { x.beginPath(); x.arc(FC, FC, fl(0.76), 0, TAU); x.fill(); });
    }
    const h = H.getImageData(0, 0, FS, FS).data, m = Mt.getImageData(0, 0, FS, FS).data;
    const out = new Uint8Array(FS * FS * 4);
    for (let i = 0; i < out.length; i += 4) { out[i] = h[i]; out[i + 1] = m[i]; out[i + 2] = 0; out[i + 3] = 255; }
    return out;
  }

  /* ---------- the GL context, shared ---------- */
  let gl = null, glc = null, state = 'idle', P = {}, MESH = {}, TEX = {}, WIRE = null, lineBuf = null;
  function compile(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u, aP: gl.getAttribLocation(p, 'aP'), aN: gl.getAttribLocation(p, 'aN') };
  }
  function upload(m) {
    const o = { count: m.count, split: m.split };
    o.pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o.pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.pos), gl.STATIC_DRAW);
    o.nor = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o.nor); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.nor), gl.STATIC_DRAW);
    o.idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.idx), gl.STATIC_DRAW);
    return o;
  }
  function texFrom(data, w, h, opts = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    if (opts.nearest) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function face(kind) {
    if (!TEX[kind]) TEX[kind] = texFrom(faceCanvas(kind), FS, FS);
    return TEX[kind];
  }
  function ensure() {
    if (state === 'ready') return true;
    if (state !== 'idle') return false;
    state = 'loading';
    const fonts = document.fonts ? Promise.all([
      document.fonts.load('700 40px "Schibsted Grotesk"'), document.fonts.load('500 40px "IBM Plex Mono"'),
    ]).catch(() => null) : Promise.resolve();
    fonts.then(() => {
      try {
        glc = document.createElement('canvas'); glc.width = glc.height = GS;
        gl = glc.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false, depth: true });
        if (!gl) throw new Error('no webgl');
        gl.getExtension('OES_standard_derivatives');
        P.coin = compile(VS_MESH, FS_COIN);
        P.flat = compile(VS_MESH, FS_FLAT);
        P.line = compile(VS_LINE, FS_LINE);
        MESH.coin = upload(coinMesh());
        MESH.box = upload(boxMesh());
        WIRE = coinWire();
        lineBuf = gl.createBuffer();
        /* the seal: '#%#x#%##x%###%#x#%##x%##', as the intensities that post() turns back into those glyphs */
        const SEAL = '#%#x#%##x%###%#x#%##x%##', lv = { '#': 0.794, '%': 0.694, x: 0.595 };
        const pat = new Uint8Array(24 * 4);
        for (let i = 0; i < 24; i++) { const v = Math.round(lv[SEAL[i]] * 255); pat.set([v, v, v, 255], i * 4); }
        TEX._pat = texFrom(pat, 24, 1, { nearest: true });
        state = 'ready';
        glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); state = 'lost'; });
        glc.addEventListener('webglcontextrestored', () => { state = 'idle'; TEX = {}; want(); });
        want();
      } catch (err) {
        state = 'failed';
        console.warn('d3: drawing unavailable', err && err.message);
      }
    });
    return false;
  }

  /* ---------- colours of a view, from its own section ---------- */
  function colorsOf(el) {
    const cs = getComputedStyle(el);
    return {
      base: cs.getPropertyValue('--ink-2').trim() || '#9A9BA1',
      ink: cs.color || cs.getPropertyValue('--ink').trim() || '#E4E4E1',
      sig: cs.getPropertyValue('--signal').trim() || '#F7931A',
    };
  }
  const ORANGE = [1, 0.576, 0.102], WHITE = [1, 1, 1];

  /* ---------- the drawing context handed to a scene ---------- */
  function context(v, t, s, f, W, H, cols, rows) {
    let VP = null, cam = [0, 0, 6];
    const aspect = (cols * v.m.w) / (rows * v.m.h);
    const tick = reduce ? 0 : Math.floor(t / 0.4);
    const ctx = {
      t, s, f, W, H, cols, rows, aspect, px: v.sc.ptr.x, py: v.sc.ptr.y, M, lerp, clamp, smooth, TAU, reduce, phone: v.phone,
      cam(eye, target, fov = 0.42) {
        cam = eye;
        VP = M.mul(M.persp(fov, aspect, 0.1, 100), M.look(eye, target));
        return VP;
      },
      /* distance at which a sphere of this radius fills this share of the frame's shorter side */
      fit(radius, fill = 0.8, fov = 0.42) { return radius / (fill * Math.tan(fov / 2) * Math.min(1, aspect)); },
      project(x, y, z) { const c = M.apply(VP, x, y, z); return [c[0] / c[3], c[1] / c[3], c[2] / c[3]]; },
      coin(model, o = {}) {
        const p = P.coin, u = p.u;
        gl.useProgram(p.p);
        gl.uniformMatrix4fv(u.uM, false, model); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix3fv(u.uNM, false, M.nrm(model));
        gl.uniform3fv(u.uCam, cam); gl.uniform3fv(u.uTone, o.tone || ORANGE);
        gl.uniform4fv(u.uClipO, o.clipO || [0, 0, 0, 1]); gl.uniform4fv(u.uClipW, o.clipW || [0, 0, 0, 1]);
        gl.uniform1f(u.uA, o.a == null ? 1 : o.a); gl.uniform1f(u.uEmboss, o.emboss == null ? 1 : o.emboss);
        gl.uniform1f(u.uInk, o.ink == null ? 1 : o.ink); gl.uniform1f(u.uTick, tick + (o.tick || 0));
        gl.uniform1f(u.uGain, o.gain == null ? 1 : o.gain); gl.uniform1f(u.uCutI, o.cut == null ? 0.3 : o.cut);
        gl.uniform2f(u.uCells, cols, rows); gl.uniform2f(u.uFrame, GS, GS);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TEX._pat); gl.uniform1i(u.uPat, 1);
        gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
        const m = MESH.coin;
        bind(p, m);
        const mirrored = M.det3(model) < 0;
        gl.frontFace(mirrored ? gl.CW : gl.CCW);
        if (o.clipO || o.open) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
        blend(o.a != null && o.a < 1);
        gl.bindTexture(gl.TEXTURE_2D, face(o.front || 'tac')); gl.uniform1f(u.uSide, 1);
        gl.drawElements(gl.TRIANGLES, m.split, gl.UNSIGNED_SHORT, 0);
        gl.bindTexture(gl.TEXTURE_2D, face(o.back || 'curve')); gl.uniform1f(u.uSide, -1);
        gl.drawElements(gl.TRIANGLES, m.count - m.split, gl.UNSIGNED_SHORT, m.split * 2);
        gl.frontFace(gl.CCW);
      },
      box(model, o = {}) {
        const p = P.flat, u = p.u;
        gl.useProgram(p.p);
        gl.uniformMatrix4fv(u.uM, false, model); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix3fv(u.uNM, false, M.nrm(model));
        gl.uniform3fv(u.uCam, cam); gl.uniform3fv(u.uTone, o.orange ? ORANGE : WHITE);
        gl.uniform1f(u.uA, o.a == null ? 1 : o.a); gl.uniform1f(u.uGain, o.gain == null ? 1 : o.gain);
        gl.uniform4fv(u.uClipW, o.clipW || [0, 0, 0, 1]);
        bind(p, MESH.box);
        gl.enable(gl.CULL_FACE);
        blend(o.a != null && o.a < 1);
        gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
      },
      /* segments in world space (x,y,z, x,y,z, ...), drawn as bands o.w glyph cells wide */
      lines(seg, o = {}, model = null) {
        const w = o.w || 0.9, out = [];
        const hw = w / cols, hh = w / rows;
        for (let i = 0; i + 5 < seg.length; i += 6) {
          let a = [seg[i], seg[i + 1], seg[i + 2]], b = [seg[i + 3], seg[i + 4], seg[i + 5]];
          if (model) { a = M.apply(model, ...a); b = M.apply(model, ...b); }
          const A = M.apply(VP, a[0], a[1], a[2]), B = M.apply(VP, b[0], b[1], b[2]);
          if (A[3] < 0.1 || B[3] < 0.1) continue;
          const ax = A[0] / A[3], ay = A[1] / A[3], az = A[2] / A[3], bx = B[0] / B[3], by = B[1] / B[3], bz = B[2] / B[3];
          let dx = (bx - ax) * cols, dy = (by - ay) * rows;
          const l = Math.hypot(dx, dy);
          if (l < 1e-6) continue;
          dx /= l; dy /= l;
          const nx = -dy * hw, ny = dx * hh;
          out.push(ax - nx, ay - ny, az, bx - nx, by - ny, bz, bx + nx, by + ny, bz, ax - nx, ay - ny, az, bx + nx, by + ny, bz, ax + nx, ay + ny, az);
        }
        if (!out.length) return;
        const p = P.line;
        gl.useProgram(p.p);
        gl.uniform3fv(p.u.uTone, o.orange ? ORANGE : WHITE); gl.uniform1f(p.u.uA, o.a == null ? 0.5 : o.a);
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(p.aP); gl.vertexAttribPointer(p.aP, 3, gl.FLOAT, false, 0, 0);
        gl.disable(gl.CULL_FACE);
        if (o.noDepth) gl.disable(gl.DEPTH_TEST);
        blend(true);
        gl.depthMask(false);
        gl.drawArrays(gl.TRIANGLES, 0, out.length / 3);
        gl.depthMask(true);
        gl.enable(gl.DEPTH_TEST);
      },
      /* the note as construction lines; keep(x0, x1) filters segments by their object-space x */
      wire(model, o = {}, keep = null) {
        let seg = WIRE;
        if (keep) { seg = []; for (let i = 0; i + 5 < WIRE.length; i += 6) if (keep(WIRE[i], WIRE[i + 3])) for (let j = 0; j < 6; j++) seg.push(WIRE[i + j]); }
        ctx.lines(seg, o, model);
      },
      /* a polyline through world points */
      path(pts, o = {}) {
        const seg = [];
        for (let i = 0; i + 1 < pts.length; i++) seg.push(...pts[i], ...pts[i + 1]);
        ctx.lines(seg, o);
      },
    };
    return ctx;
  }
  function bind(p, m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(p.aP); gl.vertexAttribPointer(p.aP, 3, gl.FLOAT, false, 0, 0);
    if (p.aN >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, m.nor); gl.enableVertexAttribArray(p.aN); gl.vertexAttribPointer(p.aN, 3, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
  }
  function blend(on) {
    if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
  }

  /* ---------- views and the frame loop ---------- */
  const live = new Set();
  let raf = 0, last = 0;
  function want() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0;
    if (!live.size) return;
    if (!reduce) raf = requestAnimationFrame(loop);
    if (!reduce && now - last < 33) return;
    last = now;
    if (!ensure()) return;
    for (const v of live) render(v, reduce ? 0 : now / 1000);
  }
  function glyphSize(W, H, phone) {
    if (phone) return W < 420 ? 8 : 9;
    return Math.max(7, Math.min(12, Math.round(Math.min(W, H * 1.25) / 96)));
  }
  function render(v, t) {
    const r = v.cv.getBoundingClientRect();
    const W = Math.round(r.width), H = Math.round(r.height);
    if (W < 8 || H < 8 || !window.TacitAscii || !TacitAscii.post) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (v.cv.width !== Math.round(W * dpr) || v.cv.height !== Math.round(H * dpr)) { v.cv.width = Math.round(W * dpr); v.cv.height = Math.round(H * dpr); }
    v.phone = v.kind === 'fig' || (v.kind === 'band' && W < 640);
    const size = glyphSize(W, H, v.phone);
    v.m = TacitAscii.measure(size);
    const cols = Math.ceil(W / v.m.w), rows = Math.ceil(H / v.m.h);
    const { s, f } = v.state();
    gl.viewport(0, 0, GS, GS);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const ctx = context(v, t, reduce ? Math.round(s) : s, f, W, H, cols, rows);
    try { v.sc.draw(ctx, v); } catch (err) { console.warn('d3 scene', v.sc.key, err && err.message); }
    if (!v.col) v.col = colorsOf(v.cv);
    TacitAscii.post(glc, v.cv, { W, H, dpr, size, base: v.col.base, ink: v.col.ink, sig: v.col.sig });
    if (v.sc.after) v.sc.after(ctx, v);
  }

  /* ---------- a pinned scene: a sticky stage on desktop, a figure above each step on a phone ---------- */
  const scenes = [];
  function scene(cfg) {
    const root = cfg.root;
    if (!root) return null;
    const steps = [...root.querySelectorAll('.d3-step')];
    const n = Math.max(1, steps.length);
    const sc = { key: cfg.key, root, draw: cfg.draw, after: cfg.after, n, steps, views: [], ptr: { x: 0, y: 0, tx: 0, ty: 0 }, on: false };
    /* where the story is: f runs from 0 to n as the steps pass the middle of the window; s holds on each step */
    const focus = () => {
      const vc = innerHeight * 0.5;
      let f = 0;
      for (const st of steps) { const r = st.getBoundingClientRect(); f += clamp((vc - r.top) / (r.height || 1)); }
      return f;
    };
    const held = (f) => { const x = clamp(f - 0.5, 0, n - 1), k = Math.floor(x); return Math.min(n - 1, k + smooth(0.22, 0.78, x - k)); };
    sc.at = () => { const f = focus(); return { f, s: held(f) }; };
    const stageCv = root.querySelector('.d3-stage canvas');
    if (stageCv) sc.views.push({ sc, cv: stageCv, kind: 'stage', state: () => sc.at() });
    /* a band: one canvas shown at every width, its state from cfg.bandState() */
    if (cfg.band) sc.views.push({ sc, cv: cfg.band, kind: 'band', state: cfg.bandState || (() => ({ s: 0, f: 0 })) });
    steps.forEach((st, k) => {
      const fig = st.querySelector('.d3-fig');
      if (!fig) return;
      const cv = document.createElement('canvas');
      cv.setAttribute('aria-hidden', 'true');
      fig.appendChild(cv);
      sc.views.push({ sc, cv, kind: 'fig', k, state: () => {
        const r = fig.getBoundingClientRect();
        const pass = clamp((innerHeight - r.top) / (innerHeight * 0.75));
        const s = cfg.figState ? cfg.figState(k, pass) : clamp(k - 0.55 * (1 - pass), 0, n - 1);
        return { s, f: s + 0.5 };
      } });
    });
    const io = new IntersectionObserver((es) => {
      for (const e of es) { const v = sc.views.find((x) => x.cv === e.target); if (v) { v.vis = e.isIntersecting; sync(sc); } }
    }, { rootMargin: '120px 0px' });
    sc.views.forEach((v) => io.observe(v.cv));
    if (cfg.pointer && !reduce && matchMedia('(pointer: fine)').matches) {
      root.addEventListener('pointermove', (e) => { sc.ptr.tx = (e.clientX / innerWidth) * 2 - 1; sc.ptr.ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
      root.addEventListener('pointerleave', () => { sc.ptr.tx = 0; sc.ptr.ty = 0; });
    }
    sc.sync = () => sync(sc);
    scenes.push(sc);
    sync(sc);
    return sc;
  }
  function sync(sc) {
    sc.on = !sc.root.hidden && !!sc.root.closest('main') && sc.root.getClientRects().length > 0;
    for (const v of sc.views) { if (sc.on && v.vis) live.add(v); else live.delete(v); }
    if (live.size) want();
  }
  /* pointer easing, once per frame */
  setInterval(() => { for (const sc of scenes) { sc.ptr.x += (sc.ptr.tx - sc.ptr.x) * 0.12; sc.ptr.y += (sc.ptr.ty - sc.ptr.y) * 0.12; } }, 33);
  document.addEventListener('tacit:show', () => requestAnimationFrame(() => scenes.forEach(sync)));
  document.addEventListener('tacit:theme', () => { for (const sc of scenes) for (const v of sc.views) v.col = null; want(); });
  addEventListener('resize', () => { for (const sc of scenes) for (const v of sc.views) v.col = null; scenes.forEach(sync); want(); });
  if (reduce) addEventListener('scroll', want, { passive: true });
  /* steps a scene's head can follow: data-d3-goto="k" scrolls to step k */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-d3-goto]');
    if (!b) return;
    const sc = scenes.find((x) => x.root.contains(b));
    const st = sc && sc.steps[+b.dataset.d3Goto];
    if (!st) return;
    e.preventDefault();
    const r = st.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: reduce ? 'auto' : 'smooth' });
  });

  window.D3N = { scene, M, clamp, smooth, lerp, TAU, reduce };
})();

/* ---- direction 4 ---- */
/* Direction 4, shared. D4.mount runs a section's motion only while its variant is shown and on screen.
   D4.chain reads the Bitcoin tip from mempool.space once a minute for whoever listens, and stays quiet on failure. */
(() => {
  const D4 = (window.D4 = window.D4 || {});
  D4.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  D4.mount = (key, init) => {
    const el = document.querySelector(`#${key} > .v[data-v="4"]`);
    if (!el) return;
    const api = init(el) || {};
    let on = false, seen = false;
    const sync = () => {
      const want = seen && !el.hidden && !document.hidden;
      if (want === on) return;
      on = want;
      const f = on ? api.start : api.stop;
      if (f) f();
    };
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }, { rootMargin: '120px 0px' }).observe(el);
    document.addEventListener('tacit:show', sync);
    document.addEventListener('visibilitychange', sync);
  };

  const subs = new Set();
  let last = null, timer = 0, busy = false;
  const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  async function pull() {
    if (busy) return;
    busy = true;
    const [blocks, fees] = await Promise.all([get('https://mempool.space/api/v1/blocks'), get('https://mempool.space/api/v1/fees/recommended')]);
    busy = false;
    const b = Array.isArray(blocks) ? blocks[0] : null;
    if (b && Number.isFinite(b.height)) last = { ok: true, height: b.height, time: b.timestamp * 1000, fee: Number(fees && fees.fastestFee) || 0 };
    else if (!last) last = { ok: false };
    subs.forEach((f) => f(last));
  }
  D4.chain = (fn) => {
    subs.add(fn);
    if (last) fn(last);
    if (!timer) { pull(); timer = setInterval(pull, 60000); }
    return () => { subs.delete(fn); if (!subs.size) { clearInterval(timer); timer = 0; } };
  };

  D4.num = (n) => Number(n).toLocaleString('en-US');
  /* "4 min 12 s ago"; coarse drops the seconds */
  D4.ago = (t, coarse) => {
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return coarse ? 'under a minute ago' : `${s} s ago`;
    const m = Math.floor(s / 60);
    if (m < 60) return coarse ? `${m} min ago` : `${m} min ${s % 60} s ago`;
    return `${Math.floor(m / 60)} h ${m % 60} min ago`;
  };
})();

/* ---- direction 5 ---- */
/* Direction 5, Live network: one public feed shared by every v5 section.
   Sources, all public and keyless: mempool.space (tip height, recent blocks, fee rates), the app's own price read
   (window.Tacit.prices(), the tacit:prices event) and api.tacit.finance (farms). Reads are cached in memory and in
   sessionStorage, shared by the sections, and refreshed only while a v5 variant is shown and the tab is visible.
   Markup: <span data-d5="key[:arg]"> is filled in place. A read that fails shows a quiet word, never a guess.
   Drawings go through window.TacitAscii.post(), as the app's menu art does. */
(() => {
  const MS = 'https://mempool.space/api';
  const FARM = 'https://api.tacit.finance/farm/program?network=mainnet';
  const TTL = { tip: 30e3, blocks: 240e3, fees: 60e3, farm: 120e3, deep: 300e3 };
  const RETRY = 30e3;
  const S = { tip: null, blocks: null, deep: null, fees: null, farm: null, px: null, farmMeta: null };
  const at = {}, bad = {}, badAt = {}, busy = {}, subs = {}, want = new Set();
  const store = (() => { try { return window.sessionStorage; } catch (e) { return null; } })();

  /* ---------- cache: a reload shows the last read at once, with its true age, then refreshes ---------- */
  ['tip', 'blocks', 'deep', 'fees', 'farm', 'farmMeta'].forEach((k) => {
    try {
      const c = JSON.parse(store?.getItem('tacit-d5-' + k) || 'null');
      if (c && Date.now() - c.at < 15 * 60e3) { S[k] = c.v; at[k] = c.at; }
    } catch (e) {}
  });
  const save = (k) => { try { store?.setItem('tacit-d5-' + k, JSON.stringify({ v: S[k], at: at[k] })); } catch (e) {} };

  /* ---------- reads ---------- */
  const signal = () => (window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(12e3) : undefined);
  async function get(u, text) {
    const t0 = performance.now();
    const r = await fetch(u, { signal: signal() });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const body = text ? await r.text() : await r.json();
    return { body, status: r.status, ms: Math.round(performance.now() - t0) };
  }
  const slim = (b) => (b && b.height ? {
    height: b.height, id: b.id, ts: b.timestamp, tx: b.tx_count, size: b.size, weight: b.weight,
    median: b.extras?.medianFee, range: b.extras?.feeRange, fees: b.extras?.totalFees, pool: b.extras?.pool?.name || '',
  } : null);
  function put(k, v) { S[k] = v; at[k] = Date.now(); bad[k] = false; save(k); emit(k); }
  function miss(k) { bad[k] = true; badAt[k] = Date.now(); emit(k); }

  async function pull(k) {
    if (busy[k]) return;
    busy[k] = true;
    try {
      if (k === 'tip') {
        const { body } = await get(MS + '/blocks/tip/height', true);
        const n = parseInt(body, 10);
        if (!(n > 0)) throw new Error('tip');
        const moved = n !== S.tip;
        put('tip', n);
        if (moved || !S.blocks || S.blocks[0].height !== n) { busy.tip = false; pull('blocks'); }
      } else if (k === 'blocks') {
        const { body } = await get(MS + '/v1/blocks');
        const list = (Array.isArray(body) ? body : []).map(slim).filter(Boolean);
        if (!list.length) throw new Error('blocks');
        put('blocks', list);
        if (!(S.tip >= list[0].height)) put('tip', list[0].height);
        if (want.has('deep') && (!S.deep || S.deep[0].height !== list[list.length - 1].height - 1)) { busy.blocks = false; pull('deep'); }
      } else if (k === 'deep') {
        const low = S.blocks?.[S.blocks.length - 1]?.height;
        if (!low) { busy.deep = false; return; }
        const { body } = await get(MS + '/v1/blocks/' + (low - 1));
        const list = (Array.isArray(body) ? body : []).map(slim).filter(Boolean);
        if (!list.length) throw new Error('deep');
        put('deep', list);
      } else if (k === 'fees') {
        const { body } = await get(MS + '/v1/fees/recommended');
        if (!(Number(body?.fastestFee) > 0)) throw new Error('fees');
        put('fees', body);
      } else if (k === 'farm') {
        const r = await get(FARM);
        if (!r.body || !Array.isArray(r.body.pools)) throw new Error('farm');
        S.farmMeta = { status: r.status, ms: r.ms };
        at.farmMeta = Date.now(); save('farmMeta');
        put('farm', r.body);
      }
    } catch (e) { miss(k); }
    busy[k] = false;
  }

  /* prices: the app reads them once per visit; we take its read */
  function takePx(p) {
    if (!p) return;
    S.px = p; at.px = Date.now(); bad.px = !(p.btc > 0 || p.eth > 0 || p.tac > 0); emit('px');
  }
  document.addEventListener('tacit:prices', (e) => takePx(e.detail));
  function askPx() {
    const T = window.Tacit;
    if (T && T.px && T.px()) return takePx(T.px());
    if (T && T.prices) T.prices().then(takePx).catch(() => miss('px'));
    setTimeout(() => { if (!S.px) miss('px'); }, 20e3);
  }

  /* ---------- schedule: only while a v5 variant is shown and the tab is visible ---------- */
  const shown = () => [...document.querySelectorAll('.v[data-v="5"]')].some((v) => !v.hidden && v.offsetParent !== null);
  function tick() {
    if (document.hidden || !shown()) return;
    const now = Date.now();
    want.forEach((k) => {
      if (busy[k]) return;
      if (bad[k] && now - (badAt[k] || 0) < RETRY) return;
      if (!at[k] || now - at[k] > TTL[k]) pull(k);
    });
  }
  let pxAsked = false;
  function need(keys) {
    [].concat(keys).forEach((k) => {
      if (k === 'px') { if (!pxAsked) { pxAsked = true; askPx(); } return; }
      if (!TTL[k]) return;
      want.add(k);
      if (k === 'blocks' || k === 'deep') want.add('tip');
      if (k === 'deep') want.add('blocks');
    });
    queueMicrotask(tick);
  }
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  document.addEventListener('tacit:show', () => setTimeout(tick, 50));

  /* ---------- formats ---------- */
  const int = (n) => Math.round(n).toLocaleString('en-US');
  const usd = (v) => (!(v > 0) ? null : v >= 1000 ? '$' + int(v) : v >= 1 ? '$' + v.toFixed(2) : '$' + (+v.toPrecision(3)));
  const pad = (n) => String(n).padStart(2, '0');
  function dur(s) {
    s = Math.max(0, Math.round(s));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' min ' + pad(s % 60) + ' s';
    const h = Math.floor(m / 60);
    if (h < 48) return h + ' h ' + pad(m % 60) + ' min';
    return Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
  }
  const short = (s) => {
    s = Math.max(0, Math.round(s));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    return h < 48 ? h + ' h ' + pad(m % 60) + ' min' : Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
  };
  const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const fee = (v) => (v >= 10 ? int(v) : (+(+v).toFixed(1)).toString());
  /* the farms, named as the app names them (its pid map), with the app's own APR formula */
  const FARMS = { 0: ['tETH and TAC', 'teth', 'tac'], 1: ['tETH and cUSD', 'teth', 'cusd'], 2: ['tETH and cBTC', 'teth', 'cbtc'], 1000: ['SPX and TAC', 'spx', 'tac'], 1001: ['tETH and SPX', 'teth', 'spx'] };
  const CETH = '0x3cba71e1114af183cdeacc6b8457a474d17529fd28704480ca799d0d03126f34';
  const TAC_ID = '0xf0bbe868af10c6c67652a99709bf32048d1aa7194efe3e9a1ef1bde43f94762b';
  function farms() {
    const f = S.farm;
    if (!f) return null;
    const px = S.px || {}, tacEth = px.tac > 0 && px.eth > 0 ? px.tac / px.eth : 0;
    return f.pools.map((p) => {
      const r = p.reserves || {}, ida = String(r.assetA).toLowerCase(), idb = String(r.assetB).toLowerCase();
      const a = Number(r.reserveA) / 1e8, b = Number(r.reserveB) / 1e8;
      let worth = null;
      if (ida !== CETH) {
        if (idb === CETH) worth = 2 * b;
        else if (tacEth > 0 && (ida === TAC_ID || idb === TAC_ID)) worth = 2 * (ida === TAC_ID ? a : b) * tacEth;
      } else {
        const other = String(p.pair || '').split('/').find((x) => x !== 'cETH');
        const unit = other === 'TAC' ? tacEth : other === 'cUSD' ? (px.eth > 0 ? 1 / px.eth : 0) : other === 'cBTC' ? (px.eth > 0 && px.btc > 0 ? px.btc / px.eth : 0) : 0;
        worth = unit > 0 ? a + b * unit : 2 * a;
      }
      const total = Number(r.lpTotalShares || 0), staked = Number(p.totalShares || 0), day = Number(p.tacPerDayForPool) || 0;
      const inFarm = worth != null && total > 0 && staked > 0 ? (worth * staked) / total : null;
      const apr = inFarm > 0 && tacEth ? (day * 365 * tacEth / inFarm) * 100 : null;
      const ep = p.epoch || f.epoch || {};
      return { pid: p.pid, name: (FARMS[p.pid] || [String(p.pair || '').replace('cETH', 'tETH').replace('/', ' and ')])[0], icons: (FARMS[p.pid] || []).slice(1), day, apr, idle: !!p.idle, feeBps: p.feeBps, ends: ep.periodFinish, a, b, ida, idb, pair: p.pair };
    });
  }
  const pct = (n) => (n >= 100 ? int(n) : n.toLocaleString('en-US', { maximumFractionDigits: 1 })) + '%';

  /* ---------- bindings: data-d5="key[:arg]" ---------- */
  const B = {
    tip: { src: 'tip', v: () => S.tip && int(S.tip) },
    fee: { src: 'fees', v: () => S.fees && fee(S.fees.fastestFee) },
    halfhour: { src: 'fees', v: () => S.fees && fee(S.fees.halfHourFee) },
    hour: { src: 'fees', v: () => S.fees && fee(S.fees.hourFee) },
    economy: { src: 'fees', v: () => S.fees && fee(S.fees.economyFee) },
    btc: { src: 'px', v: () => usd(S.px?.btc) },
    eth: { src: 'px', v: () => usd(S.px?.eth) },
    tac: { src: 'px', v: () => usd(S.px?.tac) },
    farmday: { src: 'farm', v: () => S.farm && int(Number(S.farm.epoch?.ratePerDayTac) || 0) },
    farms: { src: 'farm', v: () => S.farm && String(S.farm.pools.length) },
    ethblock: { src: 'farm', v: () => S.farm && S.farm.block > 0 && int(S.farm.block) },
    sincedeploy: { src: 'farm', v: (a) => S.farm && S.farm.block > +a && int(S.farm.block - +a) },
    depth: { src: 'tip', v: (a) => S.tip && int(S.tip - +a + 1) },
    since: { src: 'tip', v: (a) => S.tip && int(S.tip - +a) },
    back: { src: 'tip', v: (a) => S.tip && int(S.tip - +a) },
    tacusd: { src: 'px', v: (a) => (S.px?.tac > 0 ? usd(S.px.tac * +a) : null) },
    ago: { src: 'blocks', tick: true, v: () => S.blocks && dur(Date.now() / 1000 - S.blocks[0].ts) },
    pool: { src: 'blocks', v: () => S.blocks && (S.blocks[0].pool || 'unknown pool') },
    read: { src: (a) => a, tick: true, v: (a) => at[a] && 'Read at ' + clock(at[a]) },
    age: { src: (a) => a, tick: true, v: (a) => at[a] && 'read ' + short((Date.now() - at[a]) / 1000) + ' ago' },
  };
  function fill(el) {
    const [k, a] = el.dataset.d5.split(':');
    const b = B[k];
    if (!b) return;
    const src = typeof b.src === 'function' ? b.src(a) : b.src;
    let v = null;
    try { v = b.v(a); } catch (e) { v = null; }
    if (v != null && v !== false && v !== '') {
      if (el.textContent !== v) el.textContent = v;
      el.dataset.state = 'ok';
    } else {
      const off = bad[src] || (at[src] && !busy[src]);
      const w = off ? ('off' in el.dataset ? el.dataset.off : 'unavailable') : ('wait' in el.dataset ? el.dataset.wait : 'reading');
      if (el.textContent !== w) el.textContent = w;
      el.dataset.state = off ? 'off' : 'wait';
    }
  }
  let pend = 0;
  function bindAll() {
    pend = 0;
    document.querySelectorAll('.v[data-v="5"]:not([hidden]) [data-d5]').forEach(fill);
  }
  const later = () => { if (!pend) pend = requestAnimationFrame(bindAll); };
  function emit(k) {
    (subs[k] || []).forEach((fn) => { try { fn(S[k], S); } catch (e) { console.error(e); } });
    later();
  }
  function on(k, fn) {
    (subs[k] = subs[k] || []).push(fn);
    if (S[k] != null || bad[k]) { try { fn(S[k], S); } catch (e) { console.error(e); } }
  }
  /* clocks: one second, only what is on screen */
  setInterval(() => {
    if (document.hidden) return;
    document.querySelectorAll('.v[data-v="5"]:not([hidden]) [data-d5^="ago"], .v[data-v="5"]:not([hidden]) [data-d5^="read"], .v[data-v="5"]:not([hidden]) [data-d5^="age"]').forEach(fill);
    (subs.second || []).forEach((fn) => fn());
  }, 1000);
  /* every binding on a shown v5 variant asks for its own source */
  function autoNeed() {
    const keys = new Set();
    document.querySelectorAll('.v[data-v="5"]:not([hidden]) [data-d5]').forEach((el) => {
      const [k, a] = el.dataset.d5.split(':'), b = B[k];
      if (b) keys.add(typeof b.src === 'function' ? b.src(a) : b.src);
    });
    if (keys.size) need([...keys]);
  }
  document.addEventListener('tacit:show', () => { later(); setTimeout(autoNeed, 0); });

  /* ---------- drawing: any canvas frame, posted as characters like the app's art ---------- */
  function inks(el) {
    const cs = getComputedStyle(el);
    return { base: cs.getPropertyValue('--ink-2').trim() || '#9A9BA1', ink: cs.getPropertyValue('--ink').trim() || '#E4E4E1', sig: cs.getPropertyValue('--signal').trim() || '#F7931A' };
  }
  function post(src, view, W, H, size, el) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    const c = inks(el || view);
    if (window.TacitAscii && TacitAscii.post) TacitAscii.post(src, view, { W, H, dpr, size: size || 10, base: c.base, ink: c.ink, sig: c.sig });
    else { const x = view.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.drawImage(src, 0, 0, w, h); }
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.D5 = { S, at, bad, need, on, fill: later, farms, post, reduce, fmt: { int, usd, dur, short, clock, fee, pct } };
})();

/* ---- direction 6 ---- */
/* Direction 6: shared helpers. Art zones are drawn on a small offscreen canvas and redrawn as characters with
   TacitAscii.post(), like the app's menu art. A zone runs only while its variant is shown and on screen, at 24 frames
   a second, and draws one still frame under prefers-reduced-motion. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prop = (el, n, fb) => (getComputedStyle(el).getPropertyValue(n).trim() || fb);

  function art(host, draw, o = {}) {
    const A = window.TacitAscii;
    if (!A || !host) return null;
    const size = o.size || 12, k = o.k || 2;
    const view = document.createElement('canvas');
    view.className = 'd6-cv'; view.setAttribute('aria-hidden', 'true');
    host.prepend(view);
    const src = document.createElement('canvas'), sx = src.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, on = false, t = o.t0 || 0, last = 0, acc = 0, col = null;
    const st = {};
    function colors() { col = { base: prop(host, '--tint', '#7C7D85'), ink: prop(host, '--ink', '#E4E4E1'), sig: prop(host, '--signal', '#F7931A') }; }
    function resize() {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      view.width = Math.round(W * dpr); view.height = Math.round(H * dpr);
      src.width = Math.max(1, Math.round(W / k)); src.height = Math.max(1, Math.round(H / k));
      return true;
    }
    function frame() {
      if (!W) return;
      if (!col) colors();
      sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, src.width, src.height);
      sx.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
      st.t = t;
      draw(sx, W, H, t, st);
      A.post(src, view, { W, H, dpr, size, base: col.base, ink: col.ink, sig: col.sig });
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; acc += dt;
      if (acc < 1 / 24) return;
      t += acc; acc = 0; frame();
    }
    const visible = () => on && host.offsetParent !== null && !document.hidden;
    function start() {
      if (raf || !visible()) return;
      if (!W && !resize()) return;
      frame();
      if (!reduce && !o.still) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && resize()) frame(); }).observe(host);
    new IntersectionObserver((es) => { on = es[0].isIntersecting; on ? start() : stop(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { colors(); if (resize()) frame(); start(); } }); });
    document.addEventListener('tacit:theme', () => { colors(); frame(); });
    return { start, stop, redraw: frame, state: st, reduce };
  }

  /* a token's mark as a canvas, its dark disc taken out so only the ring and the letter print */
  const icons = {};
  function icon(id, onready) {
    const e = icons[id] || (icons[id] = { ready: false, c: document.createElement('canvas'), wait: [] });
    if (e.ready) return e.c;
    if (onready) e.wait.push(onready);
    if (!e.img) {
      e.img = new Image();
      e.img.onload = () => {
        const S = 256; e.c.width = e.c.height = S;
        const x = e.c.getContext('2d', { willReadFrequently: true });
        x.drawImage(e.img, 0, 0, S, S);
        const d = x.getImageData(0, 0, S, S), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const l = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 255; if (l < 0.16) p[i + 3] = 0; }
        x.putImageData(d, 0, 0);
        e.ready = true; e.wait.forEach((f) => f()); e.wait = [];
      };
      e.img.src = 'assets/tokens/' + id + '.svg';
    }
    return null;
  }

  /* a sideways strip: the items twice, so the loop is seamless; its speed follows its length */
  function marquee(root) {
    root.querySelectorAll('.d6-marq-track').forEach((tr) => {
      if (!tr.dataset.dup) {
        tr.dataset.dup = '1';
        [...tr.children].forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); tr.appendChild(c); });
      }
      requestAnimationFrame(() => { const w = tr.scrollWidth / 2; if (w) tr.style.setProperty('--d6-marq-dur', Math.round(w / 38) + 's'); });
      const box = tr.parentElement;
      new IntersectionObserver((es) => box.classList.toggle('paused', !es[0].isIntersecting)).observe(box);
    });
  }

  /* tabs in the app's manner: arrow keys move, one panel shown; optional auto advance that pauses on hover and focus */
  function tabs(list, panels, o = {}) {
    const btns = [...list.querySelectorAll('[role="tab"]')];
    let i = 0, timer = 0, held = false, live = false;
    function pick(n, user) {
      i = (n + btns.length) % btns.length;
      btns.forEach((b, j) => { const on = j === i; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.remove('run'); });
      panels.forEach((p, j) => { p.hidden = j !== i; });
      if (o.onpick) o.onpick(i, btns[i]);
      if (user) { held = true; stop(); }
      if (live && !held) run();
    }
    function run() {
      stop();
      if (reduce || !o.every) return;
      const b = btns[i];
      void b.offsetWidth; b.classList.add('run');
      b.style.setProperty('--d6-every', o.every + 'ms');
      timer = setTimeout(() => pick(i + 1), o.every);
    }
    function stop() { clearTimeout(timer); timer = 0; btns.forEach((b) => b.classList.remove('run')); }
    btns.forEach((b, j) => {
      b.addEventListener('click', () => pick(j, true));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); pick(i + d, true); btns[i].focus(); }
      });
    });
    const area = o.area || list;
    area.addEventListener('pointerenter', () => { held = true; stop(); });
    area.addEventListener('pointerleave', () => { held = false; if (live) run(); });
    new IntersectionObserver((es) => { live = es[0].isIntersecting && area.offsetParent !== null; live && !held ? run() : stop(); }, { threshold: 0.35 }).observe(area);
    pick(0);
    return { pick, get i() { return i; } };
  }

  window.TacitD6 = { art, icon, marquee, tabs, reduce, prop };
})();

/* ---- direction 7 ---- */
/* Direction 7: shared helpers for every section's v7.
   Z7.art(host, opts) keeps one drawing alive only while its variant is shown, on screen and the tab is visible;
   it either fills a small source canvas that TacitAscii.post() turns into characters, or paints glyph layers itself.
   Pixel ratio capped at 2; with prefers-reduced-motion each drawing is one still frame. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const measure = (s) => (window.TacitAscii ? TacitAscii.measure(s) : { w: s * 0.6, h: Math.round(s * 1.32), size: s });
  const prop = (el, n, fb) => getComputedStyle(el).getPropertyValue(n).trim() || fb;
  const colors = (el) => ({ base: prop(el, '--ink-3', '#86878D'), ink: prop(el, '--ink', '#E4E4E1'), dim: prop(el, '--ink-2', '#9A9BA1'), sig: prop(el, '--signal', '#F7931A') });

  /* paint glyph layers: [[color, alpha, [c, r, ch, c, r, ch ...]], ...] */
  function paint(ctx, m, layers, ox = 0, oy = 0) {
    ctx.font = FONT(m.size);
    ctx.textBaseline = 'top';
    for (const [color, alpha, arr] of layers) {
      if (!arr.length) continue;
      ctx.fillStyle = color; ctx.globalAlpha = alpha;
      for (let i = 0; i < arr.length; i += 3) ctx.fillText(arr[i + 2], ox + arr[i] * m.w, oy + arr[i + 1] * m.h);
    }
    ctx.globalAlpha = 1;
  }

  /* opts: size (px or fn of width), fps, res ('cell' | number = scale of the pixel size), draw(S, t) -> true to post() src */
  function art(host, o) {
    const cv = host.querySelector('canvas') || host.appendChild(Object.assign(document.createElement('canvas'), { ariaHidden: 'true' }));
    cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('2d');
    const src = document.createElement('canvas');
    const sx = src.getContext('2d', { willReadFrequently: true });
    const S = { host, cv, ctx, src, sx, W: 0, H: 0, dpr: 1, m: null, cols: 0, rows: 0, col: colors(host), ptr: null };
    let raf = 0, t = Math.random() * 20, last = 0, acc = 0, onScreen = false;
    const fps = o.fps || 24;

    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      S.dpr = Math.min(2, devicePixelRatio || 1);
      S.W = r.width; S.H = r.height;
      cv.width = Math.round(S.W * S.dpr); cv.height = Math.round(S.H * S.dpr);
      const size = typeof o.size === 'function' ? o.size(S.W, S.H) : o.size || 12;
      S.m = measure(size);
      S.cols = Math.ceil(S.W / S.m.w); S.rows = Math.ceil(S.H / S.m.h);
      if (o.res === 'cell') { src.width = S.cols; src.height = S.rows; S.k = 1; }
      else { S.k = (o.res || 0.5) * S.dpr; src.width = Math.max(1, Math.round(S.W * S.k)); src.height = Math.max(1, Math.round(S.H * S.k)); }
      S.col = colors(host);
      o.resize && o.resize(S);
      return true;
    }
    function draw() {
      if (!S.W && !resize()) return;
      const post = o.draw(S, t);
      if (post && window.TacitAscii) {
        TacitAscii.post(src, cv, { W: S.W, H: S.H, dpr: S.dpr, size: S.m.size, base: S.col.base, ink: S.col.ink, sig: S.col.sig });
      }
    }
    const live = () => onScreen && !document.hidden && host.offsetParent !== null;
    function frame(now) {
      raf = 0;
      if (!live()) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now; acc += dt;
      if (acc < 1 / fps) return;
      t += acc; acc = 0;
      draw();
    }
    function start() {
      if (raf || !live()) return;
      if (!resize()) return;
      draw();
      if (!reduce && !o.still) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && resize()) draw(); }).observe(host);
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; onScreen ? start() : stop(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { S.W = 0; start(); } }); });
    document.addEventListener('tacit:theme', () => { S.col = colors(host); if (S.W) draw(); });
    if (o.pointer && !reduce) {
      host.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); S.ptr = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }, { passive: true });
      host.addEventListener('pointerleave', () => { S.ptr = null; });
    }
    return { S, draw, start, stop, get t() { return t; }, set t(v) { t = v; } };
  }

  /* an image (token mark) as coloured glyphs, the way the app strikes a mark across a field */
  const RAMP = "'-+/\\|!*=%#&$@";
  function img(src) { return new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; }); }

  window.Z7 = { art, paint, measure, colors, FONT, reduce, RAMP, img };
})();

/* ---- hero v1 ---- */
/* Hero, product first: the app's box plays a swap, a bridge and a send by itself, typing its amounts and signing.
   The ledger under the headline then prints what anyone reading the chain sees: seals where the amounts were.
   Quotes and fees come from the public prices the app reads (window.Tacit), with quiet fallbacks. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#hero > .v[data-v="1"]');
  if (!D || !root) return;
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];
  const k = (r, key) => r.querySelector('[data-k="' + key + '"]');

  const ORDER = ['swap', 'bridge', 'send'];
  const WHERE = { swap: 'On Ethereum', bridge: 'Bitcoin to Ethereum', send: 'On the Tacit chain' };
  const SEEN = { swap: 'Ethereum, in the pool', bridge: 'Bitcoin, in a Taproot envelope', send: 'The Tacit chain, settled on Ethereum' };
  const DEMO = { swap: '0.25', bridge: '250', send: '40' };
  const TO = 'alice.wei';

  const tabs = $$('.h1-tabs [data-m]');
  const scenes = {};
  $$('.h1-scene').forEach((s) => { scenes[s.dataset.m] = s; });
  const ledger = $('.h1-ledger'), where = $('.h1-where'), seen = k(ledger, 'where');
  const filled = {};
  let mode = 'swap';

  /* the box's body takes the height of the action shown; the stage keeps room for the tallest, so the text never moves */
  const wrapEl = $('.h1-scenes'), box = $('.h1-box'), stage = $('.h1-stage');
  wrapEl.classList.remove('is-static');
  function size() {
    const hs = ORDER.map((x) => scenes[x].offsetHeight), max = Math.max(...hs);
    wrapEl.style.height = scenes[mode].offsetHeight + 'px';
    stage.style.minHeight = (box.offsetHeight - wrapEl.offsetHeight + max) + 'px';
  }
  let rs = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(size); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);

  function show(m) {
    mode = m;
    tabs.forEach((t) => { const on = t.dataset.m === m; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    ORDER.forEach((x) => scenes[x].classList.toggle('on', x === m));
    $$('.h1-ch', ledger).forEach((c) => c.classList.toggle('on', c.dataset.m === m));
    where.textContent = WHERE[m];
    seen.textContent = SEEN[m];
    size();
  }

  function button(m, state) {
    const g = k(scenes[m], 'go'), t = g.querySelector('span');
    g.classList.toggle('is-idle', state === 'idle');
    g.classList.toggle('is-busy', state === 'busy');
    t.textContent = state === 'idle' ? 'Enter an amount' : g.dataset[state];
  }

  /* the amounts a box shows for what has been typed; out: the receiving side is filled in */
  function values(m, typed, out) {
    const s = scenes[m], p = D.px() || {}, a = parseFloat(typed) || 0;
    filled[m] = !!out;
    k(s, 'amt').textContent = typed;
    const priceA = m === 'swap' ? p.eth : p.tac;
    k(s, 'usd-a').textContent = !a ? '≈ $0' : priceA ? '≈ $' + D.usd(a * priceA) : '';
    if (m === 'swap') {
      const o = k(s, 'out'), ub = k(s, 'usd-b'), rate = k(s, 'rate');
      const q = p.eth > 0 && p.tac > 0 ? p.eth / p.tac : 0;
      o.classList.remove('is-text');
      rate.classList.toggle('n', !!(out && q));
      if (!out) { o.textContent = ''; ub.textContent = '≈ $0'; rate.textContent = 'Quoted when you review'; }
      else if (q) { o.textContent = D.num(a * q); ub.textContent = '≈ $' + D.usd(a * p.eth); rate.textContent = '1 ETH = ' + D.num(q) + ' TAC'; }
      else { o.textContent = 'Quoted by the pool'; o.classList.add('is-text'); ub.textContent = ''; rate.textContent = 'Quoted when you review'; }
    }
    if (m === 'bridge') {
      k(s, 'out').textContent = out ? typed : '';
      k(s, 'usd-b').textContent = out && a && p.tac ? '≈ $' + D.usd(a * p.tac) : '≈ $0';
    }
  }

  function fee() {
    const p = D.px() || {};
    k(scenes.bridge, 'fee').textContent = p.satvb > 0 ? p.satvb + ' sat/vB now' : 'Paid in sats';
  }

  function reset(m) {
    values(m, '', false);
    if (m === 'send') k(scenes.send, 'to').textContent = '';
    button(m, 'idle');
    ledger.classList.remove('is-printed');
  }
  function final(m) {
    values(m, DEMO[m], true);
    if (m === 'send') k(scenes.send, 'to').textContent = TO;
    button(m, 'done');
  }

  async function type(ctl, field, text, put) {
    field.classList.add('typing');
    for (let i = 1; i <= text.length; i++) {
      await ctl.wait(90 + Math.random() * 90);
      put(text.slice(0, i));
    }
    await ctl.wait(260);
    field.classList.remove('typing');
  }

  async function run(ctl, m) {
    const s = scenes[m];
    reset(m);
    await ctl.wait(700);
    if (m === 'send') await type(ctl, k(s, 'f-to'), TO, (v) => { k(s, 'to').textContent = v; });
    await type(ctl, k(s, 'a'), DEMO[m], (v) => values(m, v, false));
    if (m !== 'send') {
      const flip = $('.h1-flip:not(.h1-flip-x)', s);
      if (flip) flip.classList.toggle('is-turn');
      await ctl.wait(220);
      values(m, DEMO[m], true);
    }
    await ctl.wait(520);
    button(m, 'ready');
    await ctl.wait(1200);
    button(m, 'busy');
    await ctl.wait(1700);
    button(m, 'done');
    ledger.classList.add('is-printed');
    await ctl.wait(3600);
  }

  function stamps() {
    if (window.Tacit && window.Tacit.stamp) $$('.fld[data-stamp]').forEach((f) => window.Tacit.stamp(f));
  }

  const ctl = D.scene('hero', async (c) => {
    fee();
    size();
    requestAnimationFrame(stamps);
    if (c.reduce) {
      ORDER.forEach(final);
      show(mode);
      ledger.classList.add('is-printed');
      return;
    }
    let i = ORDER.indexOf(mode);
    for (;;) {
      const m = ORDER[i % ORDER.length];
      show(m);
      await run(c, m);
      i++;
    }
  });

  D.onPrices(() => {
    fee();
    ORDER.forEach((m) => { if (filled[m]) values(m, DEMO[m], true); });
  });

  /* the visitor picks a tab: that action plays from the start, then the others follow */
  function pick(m) {
    show(m);
    if (ctl) ctl.restart();
  }
  tabs.forEach((t) => t.addEventListener('click', () => pick(t.dataset.m)));
  $('.h1-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = ORDER.indexOf(mode), n = ORDER[(i + (e.key === 'ArrowRight' ? 1 : ORDER.length - 1)) % ORDER.length];
    pick(n);
    tabs.find((t) => t.dataset.m === n).focus();
    e.preventDefault();
  });

  /* a still, complete frame until the scene starts (no script timing, reduced motion, hidden tab) */
  show('swap');
  final('swap');
  ledger.classList.add('is-printed');
})();

/* ---- hero v2 ---- */
(() => {
  const root = document.querySelector('#hero > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* the note's engraving: a woven border with a rosette in each corner, and two guilloché rings linked like chain
     links, Bitcoin in orange over Ethereum at the top crossing and under it at the bottom one */
  const NOTE = `
vec4 layer(vec4 col, float sd, float ln, vec4 ink) { col *= 1. - fill(sd - 4.); return over(col, ink * ln); }
vec2 link(vec2 q, float r0, float a, float k, float ph) {
  float r = length(q);
  float ln = band(q, r0, a, k, 4., ph, 1.7);
  ln = max(ln, .7 * stroke(r - (r0 - a - 5.), 1.));
  ln = max(ln, .7 * stroke(r - (r0 + a + 5.), 1.));
  return vec2(ln, abs(r - r0) - (a + 6.));
}
void main() {
  vec2 p = start(2.5);
  vec2 sz = uV;
  float f = clamp(min(sz.x, sz.y) / 440., .7, 1.3);
  vec4 col = vec4(0.);
  float bc = 24. * f, bA = 13. * f, cR = 22. * f;
  float ex = min(p.x, sz.x - p.x), ey = min(p.y, sz.y - p.y);
  vec2 cn = vec2(p.x < sz.x * .5 ? bc : sz.x - bc, p.y < sz.y * .5 ? bc : sz.y - bc);
  float dc = length(p - cn);
  if (min(ex, ey) < bc + bA + 2.) {
    float fr;
    if (ex < ey) fr = wave(vec2(p.y, ex - bc), vec2(0., 1.), vec2(p.x < sz.x * .5 ? 1. : -1., 0.), bA, 64. * f, 2., uT * .35, 1.);
    else fr = wave(vec2(p.x, ey - bc), vec2(1., 0.), vec2(0., p.y < sz.y * .5 ? 1. : -1.), bA, 64. * f, 2., uT * .35, 1.);
    col = over(col, DIM(.9 * fr * smoothstep(cR + 2., cR + 7., dc)));
  }
  if (dc < cR + 2.) {
    vec2 q = p - cn;
    float md = max(band(q, cR * .55, cR * .4, 5., 2., uT * .6, 1.), stroke(length(q) - cR, 1.));
    col = over(col, SIG(md));
  }
  float inner = sdBox(p, sz * .5, sz * .5 - (bc + bA + 8. * f), 6.);
  if (inner < 0.) {
    vec2 c = sz * .5;
    float r0 = min(sz.x * .21, sz.y * .3);
    float dx = r0 * .64, a = r0 * .2;
    vec2 cA = c - vec2(dx, 0.), cB = c + vec2(dx, 0.);
    if (false) col = over(col, DIM(.3 * tint(p - c, 26. * f, 8. * f, 90. * f, uT * .05, .8) * fill(-inner - 10.)));
    float ri = r0 - a - 12.;
    float eA = rose(p - cA, 24. * f, 9., .14, uT * .08, .9) * fill(length(p - cA) - ri);
    float eB = rose(p - cB, 24. * f, 12., .14, -uT * .08, .9) * fill(length(p - cB) - ri);
    col *= 1. - fill(length(p - cA) - ri - 2.) * .9;
    col *= 1. - fill(length(p - cB) - ri - 2.) * .9;
    col = over(col, SIG(.45 * eA));
    col = over(col, DIM(.6 * eB));
    vec2 A = link(p - cA, r0, a, 9., uT * .18);
    vec2 B = link(p - cB, r0, a, 12., -uT * .15);
    if (p.y < c.y) { col = layer(col, B.y, B.x, INK(.95)); col = layer(col, A.y, A.x, SIG(1.)); }
    else { col = layer(col, A.y, A.x, SIG(1.)); col = layer(col, B.y, B.x, INK(.95)); }
  }
  col = over(col, INK(rim(2.2)));
  o = col;
}`;

  /* the seal: security tint over the amount, two crossing families of waves, never a digit */
  const SEAL = `
void main() {
  vec2 p = start(2.2);
  float c = tint(p + vec2(uT * 6., 0.), 12., 6., 42., 0., 1.);
  dX = dX.yx; dY = dY.yx;
  float c2 = tint(p.yx + vec2(uT * 3., 0.), 18., 5., 60., 1.3, .8);
  dX = dX.yx; dY = dY.yx;
  vec4 col = DIM(.55 * c2);
  col = over(col, INK(.9 * c));
  col = over(col, INK(rim(2.)));
  o = col;
}`;

  const art = root.querySelector('.hn-art');
  const seal = root.querySelector('.hn-seal');
  const big = (W) => (W < 520 ? 6 : 7);
  if (art) D2.plate(art, { frag: NOTE, anim: true, fps: 24, size: big, loupe: (p) => Math.round(Math.min(p.W, p.H) * 0.2) });
  if (seal) D2.plate(seal, { frag: SEAL, weight: 1.6, anim: true, fps: 12, size: 7, loupe: 34 });
})();

/* ---- hero v3 ---- */
/* Hero, direction 3: the note above the line (Bitcoin) and its reflection below (Ethereum). Scrolling to the second
   step sends the note through the line: the bright one is now on Ethereum, turned to its secp256k1 side. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, smooth, lerp } = D3N;
  const seg = root.querySelectorAll('[data-chain]');
  const home = root.querySelector('[data-h3-home]');
  let shown = -1;
  D3N.scene({
    key: 'hero', root, pointer: true,
    draw(c) {
      const e = smooth(0.2, 0.8, c.s);
      c.cam([0, 0, c.fit(2.12, 1.02)], [0, 0, 0]);
      const Y = 1.07, y = lerp(Y, -Y, e);
      const yaw = -0.72 + Math.sin(c.t * 0.5) * 0.32 + c.px * 0.35 + e * Math.PI;
      const pitch = 0.08 * Math.sin(c.t * 0.37) + c.py * 0.16;
      const note = M.of(M.T(0, y, 0), M.RY(yaw), M.RX(pitch), M.RZ(-0.06));
      const twin = M.mul(M.S(1, -1, 1), note);
      const top = lerp(1, 0.34, e), bot = lerp(0.34, 1, e);
      const meet = 1 - 0.9 * Math.exp(-(((e - 0.5) / 0.1) ** 2));
      const up = [0, 1, 0, 0], down = [0, -1, 0, 0];
      c.coin(note, { clipW: up, a: top });
      c.coin(note, { clipW: down, a: bot });
      c.coin(twin, { clipW: up, a: top * meet });
      c.coin(twin, { clipW: down, a: bot * meet });
      c.lines([-9, 0, 0, 9, 0, 0], { a: 0.45, w: 0.8 });
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = c.s > 0.5 ? 1 : 0;
      if (k === shown) return;
      shown = k;
      seg.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.chain === k)));
      if (home) home.textContent = k ? 'On Ethereum, reflected on Bitcoin' : 'On Bitcoin, reflected on Ethereum';
    },
  });
})();

/* ---- hero v4 ---- */
/* Hero v4: the Bitcoin tip, read live from mempool.space, its age counted while the hero is on screen. */
(() => {
  window.D4 && D4.mount('hero', (el) => {
    const out = el.querySelector('[data-d4="tip"]');
    if (!out) return {};
    let tip = null, off = null, clock = 0;
    const paint = () => {
      if (!tip) return;
      if (!tip.ok) { out.textContent = 'Not reachable right now'; return; }
      out.textContent = `Block ${D4.num(tip.height)}, found ${D4.ago(tip.time, D4.reduce)}`;
    };
    return {
      start() {
        off = D4.chain((t) => { tip = t; paint(); });
        clock = setInterval(paint, D4.reduce ? 30000 : 1000);
      },
      stop() { if (off) off(); off = null; clearInterval(clock); },
    };
  });
})();

/* ---- hero v5 ---- */
/* Hero, direction 5: the last Bitcoin blocks, live from mempool.space, drawn as characters through TacitAscii.post().
   Newest block on the right, then the next block's slot. A block fills with its transaction count (up to 5,000),
   each row as dense as the fees paid at that height of the block. When a block lands the chain slides one place left.
   Calm motion: the fill on arrival, the slide, a slow shimmer of a few characters. Reduced motion: a still frame. */
(() => {
  const v = document.querySelector('#hero > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const band = v.querySelector('.hx5-chain'), cv = band.querySelector('canvas');
  const ls = band.querySelector('.hx5-ls'), ln = band.querySelector('.hx5-ln');
  const ref = v.querySelector('.hx5-box');
  const src = document.createElement('canvas'), sx = src.getContext('2d');
  const SIZE = 9, PAD = 6, FULL = 5000, SLIDE = 1500, GROW = 1200;
  const PCT = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
  const fmt = D5.fmt;
  let W = 0, H = 0, T = 0, G = 0, R = 0, cw = 6, ch = 12;
  let blocks = [], shiftN = 0, shiftT0 = -1e9, grow = new Map();
  let raf = 0, inView = false, last = 0, labelsFor = '';

  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
  const lvl = (f) => 0.46 + 0.54 * Math.min(1, Math.max(0, Math.log(Math.max(f, 1)) / Math.log(40)));
  function feeAt(b, p) {
    const r = b.range;
    if (!Array.isArray(r) || r.length < 2) return b.median || 1;
    const ps = r.length === 7 ? PCT : r.map((_, i) => i / (r.length - 1));
    for (let i = 1; i < r.length; i++) if (p <= ps[i]) { const t = (p - ps[i - 1]) / (ps[i] - ps[i - 1] || 1); return r[i - 1] + (r[i] - r[i - 1]) * t; }
    return r[r.length - 1];
  }

  function geom() {
    const r = band.getBoundingClientRect();
    if (!r.width) return false;
    W = Math.round(r.width);
    T = Math.round(Math.min(168, Math.max(96, W * 0.094)));
    G = Math.round(T * 0.24);
    H = T + PAD * 2;
    const rr = ref.getBoundingClientRect();
    R = Math.round(rr.right - r.left);
    if (!(R > T + 8) || R > W) R = W - 20;
    band.style.setProperty('--hx5-h', H + 'px');
    band.style.setProperty('--hx5-t', T + 'px');
    src.width = W; src.height = H;
    const m = window.TacitAscii ? TacitAscii.measure(SIZE) : { w: 5.4, h: 12 };
    cw = W / Math.ceil(W / m.w); ch = H / Math.ceil(H / m.h);
    labelsFor = '';
    return true;
  }

  const slideOff = (now) => (shiftN && now - shiftT0 < SLIDE ? (1 - ease((now - shiftT0) / SLIDE)) * shiftN * (T + G) : 0);
  const grown = (h, now) => { const t0 = grow.get(h); if (t0 == null || D5.reduce) return 1; return ease((now - t0) / GROW); };
  const xOf = (i) => R - T - (i + 1) * (T + G);

  function frameRect(x, y, s, a) {
    sx.globalAlpha = a;
    sx.fillRect(x, y, s, 2); sx.fillRect(x, y + s - 2, s, 2);
    sx.fillRect(x, y, 2, s); sx.fillRect(x + s - 2, y, 2, s);
  }

  function draw(now) {
    if (!W && !geom()) return;
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.clearRect(0, 0, W, H);
    sx.fillStyle = '#fff';
    const off = slideOff(now), mid = PAD + T / 2;
    const xn = R - T;
    // the next block's slot: an outline, nothing in it yet
    frameRect(xn, PAD, T, 1); frameRect(xn + 2, PAD + 2, T - 4, 0.6);
    blocks.forEach((b, i) => {
      const x = xOf(i) + off;
      if (x + T + G < 0 || x > W) return;
      // the link to the block after it
      sx.globalAlpha = 0.5;
      sx.fillRect(x + T, mid - 1, (i === 0 ? xn - (x + T) : G), 2);
      // the block: its outline, then its fill from the bottom
      frameRect(x, PAD, T, 0.9);
      const inner = T - 8, full = Math.min(1, (b.tx || 0) / FULL), hf = Math.round(inner * full * grown(b.height, now));
      for (let y = 0; y < hf; y += 2) {
        const p = full > 0 ? y / (inner * full) : 0;
        sx.globalAlpha = lvl(feeAt(b, Math.min(1, p)));
        sx.fillRect(x + 4, PAD + T - 4 - y - 2, T - 8, 2);
      }
      // a slow shimmer: a few cells of the fill step up one glyph
      if (!D5.reduce && hf > ch) {
        const n = Math.max(1, Math.round((T * hf) / (cw * ch) * 0.025));
        for (let k = 0; k < n; k++) {
          const cx = Math.floor((x + 3 + Math.random() * (T - 6)) / cw) * cw, cy = Math.floor((PAD + T - 3 - Math.random() * hf) / ch) * ch;
          sx.globalAlpha = 0.16; sx.fillRect(cx, cy, cw, ch);
        }
      }
    });
    sx.globalAlpha = 1;
    ls.style.transform = off ? `translateX(${off}px)` : '';
    D5.post(src, cv, W, H, SIZE, v);
  }

  function labels() {
    const key = W + ':' + blocks.map((b) => b.height).join(',');
    if (key === labelsFor) return;
    labelsFor = key;
    ls.innerHTML = blocks.map((b, i) => {
      const x = xOf(i);
      if (x + T < 0) return '';
      return `<div class="hx5-l" style="transform:translateX(${x}px)"><b>${fmt.int(b.height)}</b><span>${fmt.int(b.tx || 0)} tx</span><span>${b.median != null ? fmt.fee(b.median) + ' sat/vB' : ''}</span><span class="q" data-ts="${b.ts}">${fmt.short(Date.now() / 1000 - b.ts)} ago</span></div>`;
    }).join('');
    ln.style.transform = `translateX(${R - T}px)`;
  }
  function ages() { ls.querySelectorAll('[data-ts]').forEach((el) => { el.textContent = fmt.short(Date.now() / 1000 - +el.dataset.ts) + ' ago'; }); }

  function update(list) {
    if (!Array.isArray(list) || !list.length) { if (!blocks.length) { labels(); kick(); } return; }
    const fresh = list.slice(0, 15), top = blocks[0]?.height, now = performance.now();
    const n = top ? fresh.findIndex((b) => b.height === top) : -1;
    if (!top) fresh.forEach((b, i) => grow.set(b.height, now + 200 + (fresh.length - 1 - i) * 70));
    else if (n > 0) {
      if (inView && !D5.reduce) { shiftN = Math.min(n, 4); shiftT0 = now; }
      fresh.slice(0, n).forEach((b) => grow.set(b.height, now + SLIDE * 0.55));
    }
    blocks = fresh;
    if (W) labels();
    kick();
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const moving = now - shiftT0 < SLIDE || [...grow.values()].some((t0) => now - t0 < GROW);
    if (!moving && now - last < 220) return;
    last = now;
    draw(now);
  }
  function kick() {
    if (!inView || v.hidden) return;
    if (D5.reduce) { draw(performance.now()); return; }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  new IntersectionObserver((es) => { inView = es[0].isIntersecting; inView ? kick() : stop(); }).observe(band);
  new ResizeObserver(() => { if (v.hidden) return; if (geom()) { labels(); draw(performance.now()); } }).observe(band);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : kick()));
  document.addEventListener('tacit:theme', () => { if (!v.hidden && W) draw(performance.now()); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section !== 'hero' && d.section !== '*') return;
    if (v.hidden) { stop(); return; }
    D5.need(['tip', 'blocks', 'fees', 'px', 'farm']);
    requestAnimationFrame(() => { if (geom()) { labels(); draw(performance.now()); } kick(); });
  });
  D5.on('blocks', update);
  D5.on('second', ages);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!v.hidden && geom()) { labels(); draw(performance.now()); } });
})();

/* ---- hero v6 ---- */
/* Hero, direction 6: Tacit's mark rising under the panel's edge, in characters, like a sun on the horizon. The ring
   carries a band of security tint and a lit arc that keeps going round (the books being checked); the orange t rises
   inside it. Rings travel outward like a horizon, a few notes (orange: yours) ride them, and a press in the art sends
   a ring of its own. The strip at the panel's foot lists facts; one item is the Bitcoin height, read from
   mempool.space, hidden if that fails. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#hero > .v[data-v="6"]');
  if (!D || !root) return;

  fetch('https://mempool.space/api/blocks/tip/height').then((r) => (r.ok ? r.text() : null)).then((h) => {
    const n = parseInt(h, 10);
    if (!(n > 0)) return;
    root.querySelectorAll('[data-live="height"]').forEach((li) => { li.querySelector('b').textContent = n.toLocaleString('en-US'); li.hidden = false; });
    D.marquee(root);
  }).catch(() => {});
  D.marquee(root);

  const host = root.querySelector('.h6-art');
  const presses = [];
  const TAU = Math.PI * 2, PI = Math.PI;
  const ease = (u) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
  let rise0 = null;

  const art = D.art(host, (x, W, H, t) => {
    /* the mark rises once when first shown, then stays */
    if (rise0 === null) rise0 = t;
    const rise = D.reduce ? 1 : ease((t - rise0) / 2.6);
    const R = Math.max(90, Math.min(W * 0.29, (H * 0.9) / 0.78));
    const cx = W / 2, cy = H + R * 0.22 + (1 - rise) * R * 0.9;
    const far = Math.hypot(Math.max(cx, W - cx), cy) + 40;
    const gap = Math.max(22, R * 0.09), ph = (t * 10) % gap;
    x.lineCap = 'butt';

    /* the horizon: rings travelling outward, brighter where a slow wave passes */
    x.lineWidth = Math.max(6, gap * 0.4);
    for (let k = 0; ; k++) {
      const r = R + gap * 2.2 + k * gap + ph;
      if (r > far) break;
      const f = 1 - (r - R) / (far - R);
      const segs = 90;
      for (let s = 0; s < segs; s++) {
        const a0 = PI + (s / segs) * PI, a1 = a0 + PI / segs + 0.002;
        const w = 0.35 + 0.65 * Math.sin(a0 * 6 - t * 0.45 + k * 0.8) ** 2;
        x.strokeStyle = `rgba(235,235,232,${(0.1 + 0.9 * f * f) * w})`;
        x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke();
      }
    }

    /* a guilloche band hugging the ring: two crossing waves, as on a banknote's border */
    x.lineWidth = Math.max(5, R * 0.02);
    for (const [n, sgn, al] of [[22, 1, 0.95], [22, -1, 0.7], [15, 1, 0.45]]) {
      x.strokeStyle = `rgba(235,235,232,${al})`;
      x.beginPath();
      for (let i = 0; i <= 360; i++) {
        const a = PI + (i / 360) * PI;
        const r = R + gap * (1.1 + 0.55 * Math.sin(n * a + sgn * t * 0.35));
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
    }

    /* the disc: sealed tint inside, drawn as slow inward rings */
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
    x.fillStyle = 'rgba(235,235,232,.1)'; x.fillRect(0, 0, W, H);
    const g2 = gap * 0.62, ph2 = (t * 5) % g2;
    x.lineWidth = g2 * 0.3;
    for (let r = R - g2 * 0.9 - ph2; r > 4; r -= g2) {
      x.strokeStyle = `rgba(235,235,232,${0.22 + 0.4 * (r / R)})`;
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
    }
    x.restore();

    /* the ring itself, and the lit arc going round it */
    const ringW = Math.max(16, R * 0.085);
    x.strokeStyle = 'rgba(244,244,241,.82)'; x.lineWidth = ringW;
    x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke();
    const sweep = PI + ((t * 0.32) % 1) * PI;
    for (let i = 0; i < 14; i++) {
      const a1 = sweep - i * 0.035, a0 = a1 - 0.036;
      x.strokeStyle = `rgba(255,255,255,${1 - i / 14})`; x.lineWidth = ringW * 1.12;
      x.beginPath(); x.arc(cx, cy, R, a0, a1); x.stroke();
    }

    /* the t, in orange, on the logo's own 32 grid (ring r = 13 at 16,16) */
    const s = R / 13, ox = cx - 16 * s, oy = cy - 16 * s;
    x.strokeStyle = '#F7931A'; x.lineCap = 'round'; x.lineJoin = 'round';
    x.lineWidth = 2.8 * s;
    x.beginPath(); x.moveTo(ox + 17.5 * s, oy + 7 * s); x.lineTo(ox + 13 * s, oy + 22.5 * s);
    x.quadraticCurveTo(ox + 13 * s, oy + 25 * s, ox + 18 * s, oy + 24 * s); x.stroke();
    x.lineWidth = 2.4 * s;
    x.beginPath(); x.moveTo(ox + 10 * s, oy + 11 * s); x.lineTo(ox + 21 * s, oy + 11 * s); x.stroke();
    x.lineCap = 'butt';

    /* notes riding the rings */
    x.fillStyle = '#F7931A';
    const notes = [[R + gap * 1.1, 0.14, 0.4], [R + gap * 1.1, 0.14, 2.3], [R + gap * 4.2, -0.08, 1], [R + gap * 7.2, 0.06, 2.8], [R + gap * 10.2, -0.045, 0.2]];
    for (const [r, v, p] of notes) {
      const a = PI + ((((p + t * v) % PI) + PI) % PI);
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (py > H + 4) continue;
      x.beginPath(); x.arc(px, py, Math.max(7, R * 0.024), 0, TAU); x.fill();
    }

    /* rings sent by a press */
    for (let i = presses.length - 1; i >= 0; i--) {
      const p = presses[i], age = t - p.t;
      if (age > 3.2) { presses.splice(i, 1); continue; }
      x.strokeStyle = `rgba(247,147,26,${0.9 * (1 - age / 3.2)})`; x.lineWidth = 5;
      x.beginPath(); x.arc(p.x, p.y, 10 + age * 260, 0, TAU); x.stroke();
    }
  }, { size: 12, k: 2 });
  if (!art) return;
  host.addEventListener('pointerdown', (e) => {
    if (art.reduce) return;
    const r = host.getBoundingClientRect();
    presses.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: art.state.t || 0 });
  });
})();

/* ---- hero v7 ---- */
/* Hero v7: a slow mesh of light drawn in characters in the panel's right column, with one orange note crossing it
   from the Bitcoin side to the Ethereum side. The drawing has its own zone: no words ever sit on it. Its edge
   toward the copy and toward the figures thins out, so the field reads as bleeding off the panel's corner. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const host = root.querySelector('.z7h-art');
  let img = null;

  const lights = [
    { x: .34, y: .26, ax: .16, ay: .12, w: .21, s: .9, r: .40, k: 1 },
    { x: .70, y: .18, ax: .18, ay: .10, w: .13, s: 1.7, r: .32, k: .9 },
    { x: .80, y: .62, ax: .12, ay: .18, w: .17, s: 3.1, r: .38, k: 1 },
    { x: .40, y: .74, ax: .20, ay: .10, w: .11, s: 4.4, r: .34, k: .8 },
  ];
  const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  Z7.art(host, {
    section: 'hero', res: 'cell', fps: 20, pointer: true,
    size: (W) => (W > 900 ? 14 : W > 500 ? 12 : 11),
    resize: (S) => { img = S.sx.createImageData(S.cols, S.rows); },
    draw(S, t) {
      if (!img || img.width !== S.cols || img.height !== S.rows) img = S.sx.createImageData(S.cols, S.rows);
      const d = img.data, C = S.cols, R = S.rows, asp = S.H / S.W;
      const phone = S.W > S.H * 1.6;
      const px = S.ptr ? S.ptr.x - .5 : 0, py = S.ptr ? S.ptr.y - .5 : 0;
      const L = lights.map((l) => ({ x: l.x + l.ax * Math.sin(t * l.w + l.s) + px * .05, y: l.y + l.ay * Math.cos(t * l.w * 1.3 + l.s) + py * .05, r2: l.r * l.r, k: l.k }));
      /* the note: crosses left to right every 14 seconds along a gentle wave */
      const ph = (t / 14) % 1, nx = -0.1 + ph * 1.2, ny = .42 + .14 * Math.sin(ph * Math.PI * 2 + 1);
      for (let r = 0; r < R; r++) {
        const y = r / R;
        /* thin out toward the figures below (desktop) or the headline below (phone) */
        const fy = 1 - smooth(phone ? .62 : .78, 1, y);
        for (let c = 0; c < C; c++) {
          const x = c / C, i = (r * C + c) * 4;
          const fx = phone ? 1 : smooth(0, .16, x);
          let v = 0;
          for (const l of L) { const dx = x - l.x, dy = (y - l.y) * asp; v += l.k * Math.exp(-(dx * dx + dy * dy) / l.r2 * 2.2); }
          const band = 0.5 + 0.5 * Math.sin((x * 9 + y * 5) + v * 6 - t * .35);
          v = Math.min(1, v * (0.5 + 0.55 * band)) * fx * fy;
          const ndx = (x - nx), ndy = (y - ny) * asp;
          const trail = ndx < 0 && ndx > -0.32 ? Math.exp(-(ndy * ndy) / 0.00035) * (1 + ndx / 0.32) : 0;
          const head = Math.exp(-(ndx * ndx + ndy * ndy) / 0.0007);
          const o = Math.max(head, trail * .8) * Math.min(fx * 1.4, 1) * fy;
          if (o > 0.18) { d[i] = 247; d[i + 1] = 147; d[i + 2] = 26; d[i + 3] = Math.min(255, 120 + o * 160); }
          else { const vv = Math.pow(v, 1.35), g = 150 + vv * 90; d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = v < 0.08 ? 0 : vv * 190; }
        }
      }
      S.sx.putImageData(img, 0, 0);
      return true;
    },
  });
})();

/* ---- actions v1 ---- */
/* Product, product first: a command palette over everything the app does. It types a few searches by itself
   until the visitor takes it over; arrows move, Enter opens the action in the app. The pane shows the app's menu art
   for the action, drawn in glyphs (window.Tacit.glyph), and a live figure where a public source has one. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#actions > .v[data-v="1"]');
  if (!D || !root) return;
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];

  const pal = $('.a1-pal'), q = $('.a1-q'), ghost = $('.a1-ghost'), ghostV = $('.a1-ghost-v'), count = $('.a1-count');
  const list = $('.a1-list'), none = $('.a1-none'), cv = $('.a1-art canvas');
  const items = $$('.a1-it'), groups = $$('.a1-g');
  const det = { t: $('.a1-d-t'), s: $('.a1-d-s'), where: $('[data-k="where"]'), hid: $('[data-k="hid"]'), liveR: $('[data-k="live-r"]'), liveL: $('[data-k="live-l"]'), live: $('[data-k="live"]'), go: $('.a1-d-go') };
  const FARM = 'https://api.tacit.finance/farm/program?network=mainnet';
  let sel = null, user = false, farm = 0;

  /* what a search matches: the title, the line, the place and a few words people use */
  const hay = new Map();
  let group = '';
  [...list.children].forEach((li) => {
    if (li.classList.contains('a1-g')) { group = li.textContent; return; }
    const a = li.querySelector('.a1-it');
    if (a) hay.set(a, (a.textContent + ' ' + (a.dataset.kw || '') + ' ' + group).toLowerCase());
  });
  items.forEach((a, i) => { a.id = 'a1-o' + i; a.tabIndex = -1; a.setAttribute('aria-selected', 'false'); });

  function filter(v) {
    const words = v.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let n = 0;
    items.forEach((a) => { const ok = words.every((w) => hay.get(a).includes(w)); a.parentElement.hidden = !ok; if (ok) n++; });
    groups.forEach((g) => {
      let el = g.nextElementSibling, any = false;
      while (el && !el.classList.contains('a1-g')) { if (!el.hidden && el.querySelector('.a1-it')) any = true; el = el.nextElementSibling; }
      g.hidden = !any;
    });
    none.hidden = n > 0;
    count.textContent = n === 1 ? '1 action' : n + ' actions';
    if (!sel || sel.parentElement.hidden) select(items.find((a) => !a.parentElement.hidden) || null);
    if (!words.length) list.scrollTop = 0;
  }

  const shown = () => items.filter((a) => !a.parentElement.hidden);
  function keep(a) {
    const lr = list.getBoundingClientRect(), ar = a.getBoundingClientRect();
    if (ar.top < lr.top + 6) list.scrollTop -= lr.top - ar.top + 6;
    else if (ar.bottom > lr.bottom - 6) list.scrollTop += ar.bottom - lr.bottom + 6;
  }
  function select(a, scroll) {
    if (sel === a) return;
    if (sel) sel.setAttribute('aria-selected', 'false');
    sel = a;
    if (!a) { q.removeAttribute('aria-activedescendant'); return; }
    a.setAttribute('aria-selected', 'true');
    q.setAttribute('aria-activedescendant', a.id);
    if (scroll) keep(a);
    det.t.textContent = a.querySelector('b').textContent;
    det.s.textContent = a.querySelector('span').textContent;
    det.where.textContent = a.dataset.where || '';
    det.hid.textContent = a.dataset.hid || '';
    det.go.href = a.getAttribute('href');
    live();
    art();
  }

  /* a figure read now from a public source, for the actions that have one */
  function live() {
    if (!sel) return;
    const kind = sel.dataset.live, p = D.px() || {};
    let label = 'Now', val = '';
    if (kind === 'rate' && p.eth > 0 && p.tac > 0) { label = 'Rate now'; val = '1 ETH = ' + D.num(p.eth / p.tac) + ' TAC'; }
    if (kind === 'cbtc' && p.btc > 0) { label = 'One cBTC now'; val = '1 BTC, $' + D.usd(p.btc); }
    if (kind === 'cusd' && p.btc > 0) { label = 'One locked BTC now'; val = 'Up to $' + D.usd(p.btc / 1.5) + ' cUSD'; }
    if (kind === 'fee' && p.satvb > 0) { label = 'Bitcoin fee now'; val = p.satvb + ' sat/vB'; }
    if (kind === 'farm' && farm > 0) { label = 'Paid to the farms now'; val = D.num(farm) + ' TAC a day'; }
    det.liveR.hidden = !val;
    det.liveL.textContent = label;
    det.live.textContent = val;
  }

  function art() {
    const T = window.Tacit;
    if (sel && T && T.glyph && cv.getBoundingClientRect().width) T.glyph(cv, sel.dataset.art || 'tac', true, 9);
  }
  document.addEventListener('tacit:theme', art);
  addEventListener('resize', () => requestAnimationFrame(art));

  D.onPrices(live);
  D.json(FARM).then((p) => {
    const e = p && p.epoch;
    if (e && e.active !== false && Number(e.ratePerDayTac) > 0) { farm = Number(e.ratePerDayTac); live(); }
  });

  function setQ(v) { q.value = v; ghostV.textContent = v; filter(v); }

  /* the visitor takes over: the palette stops typing and answers them */
  function take() {
    if (user) return;
    user = true;
    pal.classList.remove('is-auto');
    ghost.classList.remove('typing');
    if (scene) scene.restart();
  }
  q.addEventListener('focus', () => { take(); q.select(); });
  q.addEventListener('input', () => { take(); filter(q.value); });
  q.addEventListener('keydown', (e) => {
    const vis = shown(), i = vis.indexOf(sel);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!vis.length) return;
      const n = e.key === 'ArrowDown' ? Math.min(vis.length - 1, i + 1) : Math.max(0, i - 1);
      select(vis[n], true);
    } else if (e.key === 'Enter' && sel) {
      e.preventDefault();
      location.hash = sel.getAttribute('href');
    } else if (e.key === 'Escape') {
      setQ('');
    }
  });
  list.addEventListener('pointermove', (e) => {
    const a = e.target.closest('.a1-it');
    if (!a) return;
    take();
    select(a);
  });

  const QUERIES = ['swap', 'borrow', 'bitcoin', 'send privately'];
  async function type(c, word) {
    for (let j = 1; j <= word.length; j++) { await c.wait(95 + Math.random() * 85); setQ(word.slice(0, j)); }
  }
  async function erase(c) {
    for (let j = q.value.length - 1; j >= 0; j--) { await c.wait(38); setQ(q.value.slice(0, j)); }
  }

  const scene = D.scene('actions', async (c) => {
    requestAnimationFrame(art);
    if (user || c.reduce) return;
    pal.classList.add('is-auto');
    ghost.classList.add('typing');
    let i = 0;
    for (;;) {
      await c.wait(q.value ? 600 : 1100);
      await erase(c);
      await c.wait(420);
      await type(c, QUERIES[i % QUERIES.length]);
      const vis = shown();
      for (let k = 1; k < Math.min(vis.length, 3); k++) { await c.wait(1500); select(vis[k], true); }
      await c.wait(2400);
      i++;
    }
  });

  filter('');
  select(items[0]);
})();

/* ---- actions v2 ---- */
(() => {
  const root = document.querySelector('#actions > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root) return;

  /* one plate per place, blended by uW: Bitcoin a woven border in orange, the pool two crossing tints,
     the Tacit chain a row of linked rosettes (one block, one proof), between chains orange meeting ink */
  const BAND = `
uniform vec4 uW;
void main() {
  vec2 p = start(1.);
  vec2 sz = uV;
  float cy = sz.y * .5, a = sz.y * .34;
  vec4 col = vec4(0.);
  vec2 l = vec2(p.x, p.y - cy);
  float bw = wave(l, vec2(1., 0.), vec2(0., 1.), a, 150., 3., uT * .5, 1.2);
  col = over(col, SIG(uW.x * bw));
  float pl = tint(p - vec2(0., cy), 30., a * .55, 120., uT * .3, 1.1) * smoothstep(a * 1.05, a * .7, abs(p.y - cy));
  col = over(col, INK(uW.y * pl * .9));
  float step_ = sz.y * .9, cx = (floor(p.x / step_) + .5) * step_;
  vec2 q = p - vec2(cx, cy);
  float r0 = sz.y * .3;
  float ch = max(band(q, r0, r0 * .32, 6., 2., uT * .4 + floor(p.x / step_), 1.1), stroke(length(q) - r0 * 1.42, 1.));
  float idx = floor(p.x / step_);
  float mine = step(abs(idx - floor(sz.x / step_ * .5)), .5);
  col = over(col, mix(INK(.95), SIG(1.), mine) * uW.z * ch);
  float m = smoothstep(sz.x * .38, sz.x * .62, p.x);
  float bl = wave(l, vec2(1., 0.), vec2(0., 1.), a, 110., 2., -uT * .6, 1.2);
  float br = wave(l, vec2(1., 0.), vec2(0., 1.), a, 110., 2., uT * .6, 1.2);
  col = over(col, SIG(uW.w * bl * (1. - m)));
  col = over(col, INK(uW.w * br * m * .95));
  o = col;
}`;

  const band = root.querySelector('.ac-band');
  const plate = D2 && band ? D2.plate(band, { frag: BAND, anim: true, fps: 20, size: (W) => (W < 520 ? 7 : 8), u: { uW: [1, 0, 0, 0] }, before }) : null;
  const ROUTES = ['#/swap', '#/shield', '#/tac', '#/bridge'];
  let w = [1, 0, 0, 0], target = 0;
  function before() {
    let moving = false;
    w = w.map((v, i) => { const t = i === target ? 1 : 0, n = v + (t - v) * 0.12; if (Math.abs(t - n) > 0.004) moving = true; return Math.abs(t - n) > 0.004 ? n : t; });
    if (plate) plate.u.uW = w;
    return moving;
  }
  const tabs = [...root.querySelectorAll('.box-tabs a')];
  const lists = [...root.querySelectorAll('.ac-list')];
  const open = root.querySelector('[data-role="open"]');
  function pick(k) {
    target = k;
    tabs.forEach((t) => { const on = +t.dataset.k === k; t.toggleAttribute('aria-current', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    lists.forEach((l) => (l.hidden = +l.dataset.k !== k));
    if (open) open.href = ROUTES[k];
    if (D2 && D2.reduce) { w = w.map((_, i) => (i === k ? 1 : 0)); }
    if (plate) { plate.u.uW = w; plate.redraw(); }
  }
  tabs.forEach((t) => {
    t.addEventListener('click', (e) => { e.preventDefault(); pick(+t.dataset.k); });
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const k = (target + (e.key === 'ArrowRight' ? 1 : 3)) % 4;
      pick(k); tabs[k].focus(); e.preventDefault();
    });
  });
})();

/* ---- actions v3 ---- */
/* Product, direction 3: one note, three places. On Bitcoin the note is struck (a die comes down and the relief rises);
   in the pool it trades places with a tETH note; on the Tacit chain it joins a row of payments on one block. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, smooth, lerp, clamp } = D3N;
  const tabs = root.querySelectorAll('[data-a3]');
  const cap = root.querySelector('[data-a3-cap]');
  const CAPS = [
    'Struck on Bitcoin: the asset is public, the amount is sealed.',
    'In the pool, a TAC note and a tETH note trade places. Neither size shows.',
    'On the Tacit chain, payments ride one block and one proof.',
  ];
  const w = (s, k) => clamp(1 - Math.abs(s - k) * 1.6);
  let shown = -1;
  D3N.scene({
    key: 'actions', root,
    draw(c) {
      const s = c.s, t = c.t;
      c.cam([0, 0.35, c.fit(1.75, 0.92)], [0, 0, 0]);
      /* issue: a die strikes every few seconds */
      const w0 = w(s, 0);
      if (w0 > 0.01) {
        const ph = c.reduce ? 0.9 : (t % 3.2) / 3.2;
        const hit = smooth(0.38, 0.46, ph) * (1 - smooth(0.6, 0.9, ph));
        const emboss = c.reduce ? 1 : lerp(0.25, 1, smooth(0.42, 0.5, ph)) * (1 - smooth(0.94, 1, ph) * 0.75);
        c.coin(M.of(M.T(0, -0.15, 0), M.RX(-0.18), M.RY(-0.35), M.S(0.9)), { a: w0, emboss, ink: emboss });
        const dy = lerp(1.9, 1.02, hit);
        c.box(M.of(M.T(0, -0.15 + dy * 0.9, -0.05), M.RX(-0.18), M.S(1.3, 0.5, 1.3)), { a: w0 * 0.7, gain: 0.8 });
      }
      /* swap: two notes orbit and trade places */
      const w1 = w(s, 1);
      if (w1 > 0.01) {
        const a = (c.reduce ? 0.6 : t * 0.45) % Math.PI;
        const turn = smooth(0.15, 0.85, a / Math.PI) * Math.PI;
        for (const [k, face] of [[0, 'tac'], [1, 'teth']]) {
          const ang = turn + k * Math.PI;
          const x = Math.cos(ang) * 0.98, z = Math.sin(ang) * 0.7;
          c.coin(M.of(M.T(x, 0, z), M.RY(-0.55 + ang * 0.15), M.RX(0.12), M.S(0.78)), { front: face, a: w1 });
        }
      }
      /* the Tacit chain: a block with a row of payments and one proof over them */
      const w2 = w(s, 2);
      if (w2 > 0.01) {
        const base = M.of(M.RX(0.32), M.RY(-0.5));
        c.box(M.of(base, M.T(0, -0.55, 0), M.S(2.7, 0.32, 1.1)), { a: w2, gain: 0.75 });
        const n = 6, slide = c.reduce ? 0 : (t * 0.35) % 1;
        for (let i = 0; i < n; i++) {
          const x = -1.1 + (i + slide) * (2.2 / n);
          const edge = smooth(-1.25, -0.95, x) * (1 - smooth(0.95, 1.25, x));
          c.coin(M.of(base, M.T(x, -0.03, 0), M.RY(0.5), M.S(0.33)), { a: w2 * edge });
        }
        c.lines([-1.3, 0.55, 0, 1.3, 0.55, 0], { a: 0.5 * w2, w: 0.7 }, base);
      }
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = Math.round(c.s);
      if (k === shown) return;
      shown = k;
      tabs.forEach((a) => { if (+a.dataset.a3 === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (cap) cap.textContent = CAPS[k];
    },
  });
})();

/* ---- actions v4 ---- */
/* Product v4: the segmented switch filters the ledger to what runs in one place. */
(() => {
  const box = document.querySelector('#actions > .v[data-v="4"] .ac4');
  if (!box) return;
  box.dataset.on = 'all';
  box.addEventListener('tacit:seg', (e) => {
    const on = (e.detail && e.detail.value) || 'all';
    box.dataset.on = on;
    box.querySelectorAll('tbody tr').forEach((tr) => { tr.hidden = on !== 'all' && !tr.dataset.on.split(' ').includes(on); });
  });
})();

/* ---- actions v6 ---- */
/* Product, direction 6: a strip of actions along the top of one panel, the picked one below it: what it does on the
   left, the app's own fields on the right. It moves on by itself until the visitor points at it or picks one.
   The farm line reads what the farms pay a day from tacit.finance's public API, and keeps its plain words if that fails. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#actions > .v[data-v="6"]');
  if (!D || !root) return;
  D.tabs(root.querySelector('.a6-tabs'), [...root.querySelectorAll('.a6-p')], { every: 7000, area: root.querySelector('.a6-panel') });

  fetch('https://api.tacit.finance/farm/program?network=mainnet').then((r) => (r.ok ? r.json() : null)).then((j) => {
    const n = parseFloat(j && j.epoch && j.epoch.active ? j.epoch.ratePerDayTac : '');
    const dd = root.querySelector('[data-live="apr"]');
    if (dd && n > 0) dd.textContent = Math.round(n).toLocaleString('en-US') + ' TAC a day, read now';
  }).catch(() => {});
})();

/* ---- actions v7 ---- */
/* Product v7: the slider (tabs, swipe, arrow keys, an advance every 7 s until the visitor takes over) and each
   action's drawing: the app's menu glyph traced large in characters, then a slow light passing over it. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const track = root.querySelector('.z7a-track');
  const slides = [...root.querySelectorAll('.z7a-slide')];
  const tabs = [...root.querySelectorAll('.z7a-tabs a')];
  let at = 0, auto = !Z7.reduce, timer = 0;
  const arts = [];

  function go(i, user) {
    at = (i + slides.length) % slides.length;
    track.style.transform = `translateX(calc(${-at} * (100% + 16px)))`;
    slides.forEach((s, k) => { s.classList.toggle('on', k === at); s.inert = k !== at; });
    tabs.forEach((a, k) => { k === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(k === at)); });
    const a = arts[at]; if (a) { a.t = 0; a.draw(); }
    if (user) { auto = false; clearTimeout(timer); }
  }
  tabs.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); go(k, true); }));
  root.querySelector('.z7a-tabs').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1), true); tabs[at].focus(); }
  });
  let x0 = null;
  track.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  track.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1), true); });
  root.addEventListener('pointerenter', () => { auto = false; clearTimeout(timer); });

  let visible = false;
  const tick = () => { clearTimeout(timer); if (auto && visible) timer = setTimeout(() => { if (auto && visible && root.offsetParent) { go(at + 1); tick(); } }, 7000); };
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; tick(); }, { threshold: 0.4 }).observe(track);

  /* the glyph shapes, read from the app's own menu drawings */
  function shapes(key) {
    const t = document.createElement('template');
    t.innerHTML = window.Tacit?.svg ? Tacit.svg(key) : '';
    return [...t.content.querySelectorAll('path,circle,ellipse,rect')].map((n) => {
      const a = (k) => +n.getAttribute(k);
      if (n.tagName === 'path') return new Path2D(n.getAttribute('d'));
      const p = new Path2D();
      if (n.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, Math.PI * 2);
      else if (n.tagName === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2);
      else p.rect(a('x'), a('y'), a('width'), a('height'));
      return p;
    });
  }

  slides.forEach((slide) => {
    const host = slide.querySelector('.z7a-media');
    const ps = shapes(slide.dataset.g);
    arts.push(Z7.art(host, {
      section: 'actions', fps: 24, res: 0.5,
      size: (W) => (W > 700 ? 11 : 10),
      draw(S, t) {
        const x = S.sx, w = S.src.width, h = S.src.height;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, w, h);
        /* a faint envelope tint behind the drawing */
        x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = Math.max(1, w / 260);
        const step = w / 26;
        x.beginPath();
        for (let k = -h; k < w + h; k += step) { x.moveTo(k, 0); x.lineTo(k + h * .6, h); }
        x.stroke();
        const s = Math.min(w, h) / 24 * 0.86;
        x.setTransform(s, 0, 0, s, (w - 24 * s) / 2, (h - 24 * s) / 2);
        x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2.3;
        ps.forEach((p, i) => {
          const draw = Z7.reduce ? 1 : Math.min(1, Math.max(0, (t - i * 0.35) / 1.6));
          x.setLineDash(draw >= 1 ? [] : [draw * 90, 200]);
          x.strokeStyle = i === ps.length - 1 ? '#F7931A' : '#fff';
          x.stroke(p);
        });
        x.setLineDash([]);
        /* the passing light: dims the drawing outside a slow band */
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = 'destination-out';
        const b = ((t * 0.12) % 1.6) - 0.3;
        const g = x.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, 'rgba(0,0,0,.45)');
        g.addColorStop(Math.max(0, Math.min(1, b - .15)), 'rgba(0,0,0,.45)');
        g.addColorStop(Math.max(0, Math.min(1, b)), 'rgba(0,0,0,0)');
        g.addColorStop(Math.max(0, Math.min(1, b + .15)), 'rgba(0,0,0,.45)');
        g.addColorStop(1, 'rgba(0,0,0,.45)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = 'source-over';
        return true;
      },
    }));
  });
  go(0);
})();

/* ---- privacy v1 ---- */
/* Privacy, product first: the receipt switches between your view and the chain's view by itself until the
   visitor uses the switch. The amount received is the hero's swap, quoted from the public prices. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#privacy > .v[data-v="1"]');
  if (!D || !root) return;
  const box = root.querySelector('.p1-box'), sw = root.querySelector('.p1-sw'), get = root.querySelector('[data-k="get"]');
  let user = false;

  function set(on) {
    sw.setAttribute('aria-checked', String(on));
    box.classList.toggle('is-chain', !on);
  }

  const scene = D.scene('privacy', async (c) => {
    if (user || c.reduce) return;
    for (;;) {
      await c.wait(2400);
      set(false);
      await c.wait(4200);
      set(true);
    }
  });

  sw.addEventListener('click', () => {
    user = true;
    set(sw.getAttribute('aria-checked') !== 'true');
    if (scene) scene.restart();
  });

  D.onPrices((p) => {
    if (p && p.eth > 0 && p.tac > 0) get.textContent = '≈ ' + D.num(0.25 * p.eth / p.tac) + ' TAC';
  });
})();

/* ---- privacy v2 ---- */
(() => {
  const root = document.querySelector('#privacy > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* the inside of a security envelope: three families of waves crossing, printed still;
     the window (uWin) is cut out with a clean margin, and the pointer tilts the print a little */
  const ENV = `
uniform vec4 uWin;
uniform vec2 uTilt;
void main() {
  vec2 p = start(1.);
  vec2 t = uTilt * 8.;
  float a = tint(p + t, 15., 7., 64., 0., 1.);
  float b = tint(p - t * .6 + vec2(17., 5.), 23., 10., 96., 2., .9);
  dX = dX.yx; dY = dY.yx;
  float c = tint(p.yx + t.yx * .4, 38., 9., 120., 1., .9);
  dX = dX.yx; dY = dY.yx;
  vec4 col = DIM(.4 * b);
  col = over(col, DIM(.3 * c));
  col = over(col, DIM(.7 * a));
  float sd = sdBox(p, uWin.xy + uWin.zw * .5, uWin.zw * .5, 20.);
  col *= 1. - fill(sd - 14.);
  col = over(col, INK(.8 * stroke(sd - 7., 1.)));
  o = col;
}`;

  const tintEl = root.querySelector('.pv-tint'), win = root.querySelector('.pv-window');
  if (!tintEl || !win) return;
  let tilt = [0, 0], aim = [0, 0];
  const layout = (p) => {
    const a = tintEl.getBoundingClientRect(), b = win.getBoundingClientRect();
    p.u.uWin = [b.left - a.left, b.top - a.top, b.width, b.height];
  };
  const plate = D2.plate(tintEl, { frag: ENV, weight: .8, size: (W) => (W < 520 ? 7 : 8), u: { uWin: [0, 0, 0, 0], uTilt: [0, 0] }, layout, before() {
    const nx = tilt[0] + (aim[0] - tilt[0]) * 0.15, ny = tilt[1] + (aim[1] - tilt[1]) * 0.15;
    const moving = Math.abs(nx - aim[0]) + Math.abs(ny - aim[1]) > 0.002;
    tilt = moving ? [nx, ny] : aim.slice();
    if (moving || plate.u.uTilt[0] !== tilt[0] || plate.u.uTilt[1] !== tilt[1]) { plate.u.uTilt = tilt; plate.dirty = true; }
    return moving;
  } });
  if (D2.reduce) return;
  const env = root.querySelector('.pv-env');
  env.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = env.getBoundingClientRect();
    aim = [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
    plate.kick();
  });
  env.addEventListener('pointerleave', () => { aim = [0, 0]; plate.kick(); });
  new ResizeObserver(() => { layout(plate); plate.redraw(); }).observe(win);
})();

/* ---- privacy v3 ---- */
/* Privacy, direction 3: the note taken apart. Front plate (the asset, public), a sealed middle (the amount), back plate
   (the commitment). Scrolling lights the sealed layer, then the public plates, then closes the note again. */
(() => {
  const root = document.querySelector('#privacy > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, smooth, lerp, clamp } = D3N;
  const seg = root.querySelectorAll('[data-p3]');
  let shown = -1;
  D3N.scene({
    key: 'privacy', root,
    draw(c) {
      const s = c.s;
      const open = smooth(0, 0.35, c.f / 1.2) * (1 - smooth(1.45, 2, s));
      const hid = clamp(1 - s), pub = clamp(1 - Math.abs(s - 1)), whole = clamp(s - 1);
      c.cam([0, 0.35, c.fit(2.05, 0.95)], [0, 0, 0]);
      const spin = c.reduce ? 0 : Math.sin(c.t * 0.35) * 0.16;
      const base = M.of(M.RY(-1.08 + spin), M.RX(0.2), M.S(0.86));
      const gap = 1.3 * open;
      const plate = (z, o) => c.coin(M.of(base, M.T(0, 0, z), M.S(1, 1, 0.42)), o);
      const dimP = lerp(0.3, 1, Math.max(pub, whole)), dimS = lerp(0.3, 1, Math.max(hid, whole));
      plate(-gap, { front: 'seal', back: 'curve', a: dimP, gain: 0.95 });
      plate(0, { front: 'seal', back: 'seal', a: dimS });
      plate(gap, { front: 'tac', back: 'seal', a: dimP });
      if (gap > 0.05) {
        const seg = [];
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + 0.4, x = Math.cos(a), y = Math.sin(a);
          seg.push(x, y, -gap, x, y, gap);
        }
        c.lines(seg, { a: 0.32 * open, w: 0.55 }, base);
      }
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = Math.round(c.s);
      if (k === shown) return;
      shown = k;
      seg.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.p3 === k)));
    },
  });
})();

/* ---- privacy v4 ---- */
/* Privacy v4: the switch reads the sealed page as anyone or as your key. */
(() => {
  const box = document.querySelector('#privacy > .v[data-v="4"] .pv4-sealed');
  if (!box) return;
  const say = box.querySelector('.pv4-say');
  box.addEventListener('tacit:seg', (e) => {
    const key = e.detail && e.detail.value === 'key';
    box.dataset.read = key ? 'key' : 'anyone';
    if (say) say.textContent = key ? 'Your key opens your own lines, and nobody else\'s.' : 'Anyone can check the proofs. Nobody can read these lines.';
  });
})();

/* ---- privacy v5 ---- */
/* Privacy, direction 5: a drawing of a block opened, your transfer one transaction among the others (orange, yours),
   led out to the note it carries: the asset on top, the amount under a crossing tint, the proofs below. Drawn on a
   canvas and posted as characters (TacitAscii.post). The tint drifts slowly while on screen; reduced motion, still.
   The public list reads the tETH and TAC pool's reserves from tacit.finance's farm data. */
(() => {
  const v = document.querySelector('#privacy > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const art = v.querySelector('.pv5-art'), cv = art.querySelector('canvas');
  const res = v.querySelector('[data-pv5="res"]');
  const src = document.createElement('canvas'), x = src.getContext('2d');
  const ORANGE = '#F7931A';
  let W = 0, H = 0, raf = 0, inView = false, last = 0, drift = 0, cells = null;

  /* a fixed, seeded layout of transactions, so the drawing is the same on every visit */
  function layout(rows) {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const out = [];
    for (let r = 0; r < rows; r++) {
      let c = 0;
      while (c < 1) { const w = Math.min(1 - c, 0.06 + rnd() * 0.22); out.push({ r, c, w, a: 0.28 + rnd() * 0.5 }); c += w; }
    }
    return out;
  }
  function size() {
    const r = art.getBoundingClientRect();
    if (!r.width) return false;
    W = Math.round(r.width); H = Math.round(r.height);
    src.width = W; src.height = H;
    return true;
  }
  function draw() {
    if (!W && !size()) return;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    const pad = Math.round(H * 0.1), S = Math.round(Math.min(H - 2 * pad, W * 0.44)), bx = pad + 4, by = Math.round((H - S) / 2);
    const rows = 9, rh = S / rows;
    if (!cells) cells = layout(rows);
    // the block outline
    x.fillStyle = '#fff'; x.globalAlpha = 0.85;
    x.fillRect(bx, by, S, 2); x.fillRect(bx, by + S - 2, S, 2); x.fillRect(bx, by, 2, S); x.fillRect(bx + S - 2, by, 2, S);
    // its transactions; yours is the fifth row's widest cell
    let mine = null;
    cells.forEach((c) => { if (c.r === 4 && (!mine || c.w > mine.w)) mine = c; });
    cells.forEach((c) => {
      const cx = bx + 6 + c.c * (S - 12), cy = by + 6 + c.r * ((S - 12) / rows), w = c.w * (S - 12) - 3, h = (S - 12) / rows - 3;
      if (c === mine) { x.globalAlpha = 1; x.fillStyle = ORANGE; x.fillRect(cx, cy, w, h); x.fillStyle = '#fff'; mine.box = [cx, cy, w, h]; return; }
      x.globalAlpha = c.a; x.fillRect(cx, cy, w, h);
    });
    // the note, led out of the block
    const nx = bx + S + Math.max(28, W * 0.07), nw = W - nx - pad - 4, nh = Math.round(S * 0.86), ny = Math.round((H - nh) / 2);
    if (nw > 60 && mine && mine.box) {
      const [mx, my, mw, mh] = mine.box, ly = my + mh / 2;
      x.globalAlpha = 1; x.fillStyle = ORANGE;
      x.fillRect(mx + mw, ly - 1, nx - (mx + mw), 2);
      x.fillRect(nx, ny, nw, 3); x.fillRect(nx, ny + nh - 3, nw, 3); x.fillRect(nx, ny, 3, nh); x.fillRect(nx + nw - 3, ny, 3, nh);
      // the asset, public
      x.fillStyle = '#fff'; x.globalAlpha = 0.9;
      const ip = 14, iw = nw - 2 * ip;
      x.fillRect(nx + ip, ny + ip, Math.min(iw * 0.42, 140), Math.max(8, nh * 0.1));
      // the amount, under a crossing tint
      const tx = nx + ip, ty = ny + ip + nh * 0.22, tw = iw, th = nh * 0.4;
      x.save(); x.beginPath(); x.rect(tx, ty, tw, th); x.clip();
      x.globalAlpha = 0.55; x.lineWidth = 1.6; x.strokeStyle = '#fff';
      const step = 9, d = drift % step;
      for (let k = -th; k < tw + th; k += step) {
        x.beginPath(); x.moveTo(tx + k + d, ty); x.lineTo(tx + k + d + th, ty + th); x.stroke();
        x.beginPath(); x.moveTo(tx + k - d, ty + th); x.lineTo(tx + k - d + th, ty); x.stroke();
      }
      x.restore();
      // the proofs, public
      x.globalAlpha = 0.5;
      x.fillRect(nx + ip, ny + nh * 0.7, iw * 0.78, Math.max(4, nh * 0.05));
      x.fillRect(nx + ip, ny + nh * 0.82, iw * 0.52, Math.max(4, nh * 0.05));
    }
    x.globalAlpha = 1;
    D5.post(src, cv, W, H, 9, v);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 180) return;
    last = now; drift += 1; draw();
  }
  function start() { if (!inView || v.hidden) return; draw(); if (!D5.reduce && !raf) raf = requestAnimationFrame(loop); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  function reserves() {
    const f = D5.farms();
    if (!f) { if (D5.bad.farm) { res.textContent = 'unavailable'; res.className = 'pv5-wait'; } return; }
    const p = f.find((q) => q.pid === 0) || f[0];
    if (!p) return;
    const tac = p.ida === '0xf0bbe868af10c6c67652a99709bf32048d1aa7194efe3e9a1ef1bde43f94762b' ? p.a : p.b, eth = tac === p.a ? p.b : p.a;
    const n = (q, d) => q.toLocaleString('en-US', { maximumFractionDigits: d });
    res.textContent = `${n(eth, 2)} tETH and ${n(tac, 0)} TAC`;
    res.className = '';
  }

  new IntersectionObserver((es) => { inView = es[0].isIntersecting; inView ? start() : stop(); }).observe(art);
  new ResizeObserver(() => { if (!v.hidden && size()) draw(); }).observe(art);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  document.addEventListener('tacit:theme', () => { if (!v.hidden && W) draw(); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section !== 'privacy' && d.section !== '*') return;
    if (v.hidden) { stop(); return; }
    D5.need(['farm', 'tip']);
    requestAnimationFrame(() => { if (size()) draw(); start(); });
  });
  D5.on('farm', reserves);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!v.hidden && size()) draw(); });
})();

/* ---- privacy v6 ---- */
/* Privacy, direction 6: two cards, hidden and public. At the foot of the public card, the transaction graph anyone can
   read, drawn in characters: addresses as small rings, payments as lines travelling right, into the pool's ring on the
   right edge. A note that enters the pool (orange) is visible up to the boundary and gone past it: inside the ring
   only the tint shows. The graph is fixed per size; only the payments move. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#privacy > .v[data-v="6"]');
  if (!D || !root) return;
  const TAU = Math.PI * 2;
  let nodes = null, edges = null, pool = null, key = '';

  function build(W, H) {
    let s = 11;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pr = Math.min(H * 0.4, W * 0.15);
    pool = { x: W - pr - Math.max(18, W * 0.04), y: H / 2, r: pr };
    const left = 26, right = pool.x - pr - 40;
    const cols = Math.max(4, Math.round((right - left) / 96));
    nodes = [];
    for (let c = 0; c < cols; c++) {
      const per = 2 + Math.floor(rnd() * 2);
      for (let k = 0; k < per; k++) {
        nodes.push({ c, x: left + (c + 0.15 + rnd() * 0.5) * ((right - left) / (cols - 0.4)), y: 22 + ((k + 0.2 + rnd() * 0.6) / per) * (H - 44) });
      }
    }
    edges = [];
    nodes.forEach((n, i) => {
      const next = nodes.map((m, j) => [m, j]).filter(([m]) => m.c === n.c + 1);
      if (!next.length) {
        /* last column: every other address deposits into the pool */
        if (rnd() > 0.35) edges.push({ a: n, b: { x: pool.x, y: pool.y + (rnd() - 0.5) * pool.r * 0.6 }, r: rnd(), into: true });
        return;
      }
      const t1 = next[Math.floor(rnd() * next.length)][0];
      edges.push({ a: n, b: t1, r: rnd() });
      if (rnd() > 0.5) { const t2 = next[Math.floor(rnd() * next.length)][0]; if (t2 !== t1) edges.push({ a: n, b: t2, r: rnd() }); }
    });
  }

  D.art(root.querySelector('.p6-art'), (x, W, H, t) => {
    const k = Math.round(W) + 'x' + Math.round(H);
    if (k !== key) { key = k; build(W, H); }
    x.lineCap = 'round';
    /* the open graph */
    x.strokeStyle = "rgba(235,235,232,.55)"; x.lineWidth = 6;
    for (const e of edges) { x.beginPath(); x.moveTo(e.a.x, e.a.y); x.lineTo(e.b.x, e.b.y); x.stroke(); }
    x.lineWidth = 8; x.strokeStyle = "rgba(244,244,241,1)";
    for (const p of nodes) { x.beginPath(); x.arc(p.x, p.y, 13, 0, TAU); x.stroke(); }
    /* the pool: tint inside a ring */
    x.save(); x.beginPath(); x.arc(pool.x, pool.y, pool.r, 0, TAU); x.clip();
    x.fillStyle = 'rgba(235,235,232,.18)'; x.fillRect(0, 0, W, H);
    x.lineWidth = 3; x.strokeStyle = 'rgba(235,235,232,.42)';
    const ph = (t * 6) % 12;
    for (let d = -H - pool.r * 2; d < W; d += 12) { x.beginPath(); x.moveTo(d + ph, 0); x.lineTo(d + ph + H, H); x.stroke(); }
    x.restore();
    x.lineWidth = Math.max(10, pool.r * 0.12); x.strokeStyle = 'rgba(244,244,241,.95)';
    x.beginPath(); x.arc(pool.x, pool.y, pool.r, 0, TAU); x.stroke();
    /* payments on the graph; the ones heading into the pool are notes (orange), cut at the ring */
    edges.forEach((e) => {
      const f = (t * 0.16 + e.r) % 1;
      const px = e.a.x + (e.b.x - e.a.x) * f, py = e.a.y + (e.b.y - e.a.y) * f;
      if (e.into && Math.hypot(px - pool.x, py - pool.y) < pool.r + 4) return;
      x.fillStyle = e.into ? '#F7931A' : 'rgba(255,255,255,1)';
      x.beginPath(); x.arc(px, py, e.into ? 13 : 9, 0, TAU); x.fill();
    });
  }, { size: 11, k: 2 });
})();

/* ---- privacy v7 ---- */
/* Privacy v7: two drawings in characters. Hidden: the envelope tint, with one note sealed in the middle, its
   outline dashed like a private field. Public: the transaction graph, readable by anyone, value moving along it. */
(() => {
  const root = document.querySelector('#privacy > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const SEAL = '#%#x#%##x%###%#x';

  Z7.art(root.querySelector('[data-art="tint"]'), {
    section: 'privacy', res: 'cell', fps: 10,
    size: (W) => (W > 600 ? 13 : 11),
    draw(S, t) {
      const { cols: C, rows: R, ctx, m, col } = S;
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
      const low = [], mid = [], seal = [], edge = [];
      const nw = Math.max(10, Math.round(C * 0.5)), nh = Math.max(4, Math.round(R * 0.34));
      const x0 = Math.floor((C - nw) / 2), y0 = Math.floor((R - nh) / 2), x1 = x0 + nw, y1 = y0 + nh;
      const step = Math.floor(t * 2.5);
      for (let r = 0; r < R; r++) {
        const wob = Math.round(1.4 * Math.sin(r * 0.35 + t * 0.5));
        for (let c = 0; c < C; c++) {
          const inX = c >= x0 && c < x1, inY = r >= y0 && r < y1;
          if (inX && inY) {
            const onEdge = r === y0 || r === y1 - 1 || c === x0 || c === x1 - 1;
            if (onEdge) { if ((c + r) % 3 !== 2) edge.push(c, r, r === y0 || r === y1 - 1 ? '-' : '|'); continue; }
            if (c > x0 + 1 && c < x1 - 2 && r > y0 && r < y1 - 1) seal.push(c, r, SEAL[(c + step + r * 5) % SEAL.length]);
            continue;
          }
          const a = ((c + wob + 2 * r) % 6 + 6) % 6 === 0, b = ((c - wob - 2 * r) % 6 + 6) % 6 === 0;
          if (!a && !b) continue;
          const dx = Math.abs(c / C - 0.5) * 2, dy = Math.abs(r / R - 0.5) * 2;
          (Math.max(dx, dy) < 0.75 ? mid : low).push(c, r, a && b ? 'X' : a ? '/' : '\\');
        }
      }
      Z7.paint(ctx, m, [[col.base, 0.32, low], [col.base, 0.6, mid], [col.dim, 0.85, seal], [col.sig, 0.9, edge]]);
    },
  });

  const N = [[.14, .30], [.30, .62], [.36, .20], [.52, .44], [.50, .80], [.70, .24], [.74, .62], [.88, .40], [.18, .82], [.90, .80]];
  const E = [[0, 2], [0, 1], [1, 3], [2, 3], [3, 5], [3, 6], [5, 7], [6, 7], [1, 8], [4, 6], [6, 9], [4, 8], [1, 4]];
  Z7.art(root.querySelector('[data-art="graph"]'), {
    section: 'privacy', res: 0.5, fps: 20,
    size: (W) => (W > 600 ? 12 : 10),
    draw(S, t) {
      const x = S.sx, w = S.src.width, h = S.src.height, u = Math.min(w, h);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      const P = N.map(([a, b], i) => [w * (a + 0.012 * Math.sin(t * 0.4 + i)), h * (b + 0.015 * Math.cos(t * 0.33 + i * 2))]);
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = u * 0.012;
      for (const [a, b] of E) { x.beginPath(); x.moveTo(...P[a]); x.lineTo(...P[b]); x.stroke(); }
      x.lineWidth = u * 0.022; x.strokeStyle = '#fff';
      P.forEach(([px, py], i) => { x.beginPath(); x.arc(px, py, u * (i % 3 === 0 ? 0.055 : 0.04), 0, Math.PI * 2); x.stroke(); });
      E.forEach(([a, b], i) => {
        const f = ((t * 0.18 + i * 0.37) % 1);
        const px = P[a][0] + (P[b][0] - P[a][0]) * f, py = P[a][1] + (P[b][1] - P[a][1]) * f;
        x.fillStyle = '#fff'; x.fillRect(px - u * 0.018, py - u * 0.018, u * 0.036, u * 0.036);
      });
      return true;
    },
  });
})();

/* ---- assets v1 ---- */
/* Assets, product first: live public prices in the portfolio rows (window.Tacit prices), the app's own action icons,
   and rows that open in place. One row open at a time. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#assets > .v[data-v="1"]');
  if (!D || !root) return;
  const $$ = (s) => [...root.querySelectorAll(s)];

  const T = window.Tacit;
  if (T && T.svg) $$('.s1-ic[data-svg]').forEach((s) => { s.innerHTML = T.svg(s.dataset.svg); });

  $$('.s1-item > .s1-r').forEach((b) => b.addEventListener('click', () => {
    const it = b.parentElement, open = !it.classList.contains('is-open');
    $$('.s1-item').forEach((x) => { x.classList.remove('is-open'); x.querySelector('.s1-r').setAttribute('aria-expanded', 'false'); });
    if (open) { it.classList.add('is-open'); b.setAttribute('aria-expanded', 'true'); }
  }));

  const asof = root.querySelector('[data-k="asof"]');
  D.onPrices((p) => {
    if (!p) return;
    let any = false;
    $$('.s1-px[data-px]').forEach((el) => {
      const k = el.dataset.px, v = k === 'usd' ? 1 : p[k];
      if (v > 0) { el.textContent = '$' + D.usd(v); any = true; }
    });
    if (any) asof.textContent = 'Prices read at ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + ', CoinGecko and DexScreener';
  });
})();

/* ---- assets v2 ---- */
(() => {
  const root = document.querySelector('#assets > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root) return;

  /* four notes of one series, fanned; each has its own medallion (lobes 5, 7, 9, 11) and a sealed amount.
     Layers come back to front: uL = (x, y, angle, strength), uK = which note each layer is. */
  const STACK = `
uniform vec4 uL0; uniform vec4 uL1; uniform vec4 uL2; uniform vec4 uL3; uniform vec4 uK;
uniform vec2 uN;
vec4 note(vec4 col, vec2 p, vec4 L, float k) {
  vec2 d = p - L.xy;
  float c = cos(L.z), s = sin(L.z);
  vec2 q = vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
  vec2 dx0 = dX, dy0 = dY;
  dX = vec2(c * dX.x + s * dX.y, -s * dX.x + c * dX.y);
  dY = vec2(c * dY.x + s * dY.y, -s * dY.x + c * dY.y);
  float w = uN.x * .5, h = uN.y * .5;
  float sd = sdBox(q, vec2(0.), vec2(w, h), 12.);
  if (sd > 6.) { dX = dx0; dY = dy0; return col; }
  col *= 1. - fill(sd - 3.);
  bool orange = k < .5 || (k > 1.5 && k < 2.5);
  float ln = .8 * stroke(sd, 1.2);
  ln = max(ln, .55 * stroke(sd + 10., 1.));
  float edge = wave(vec2(q.x, abs(q.y) - (h - 21.)), vec2(1., 0.), vec2(0., 1.), 6., 46., 2., uT * .3 + k, 1.);
  ln = max(ln, .7 * edge * step(abs(q.x), w - 16.));
  vec2 mc = q - vec2(-w * .42, 0.);
  float mr = h * .56;
  float med = band(mc, mr * .72, mr * .26, 5. + 2. * k, 3., uT * .25 * (mod(k, 2.) * 2. - 1.), 1.1);
  med = max(med, .7 * stroke(length(mc) - mr, 1.));
  med = max(med, .5 * rose(mc, 13., 5. + 2. * k, .16, uT * .1, .9) * fill(length(mc) - mr * .4));
  vec2 sc = q - vec2(w * .34, h * .18);
  float sb = sdBox(sc, vec2(0.), vec2(w * .26, h * .22), 6.);
  float seal = tint(sc + vec2(uT * 5., 0.), 10., 4., 34., 0., 1.) * fill(sb);
  seal = max(seal, .6 * stroke(sb, 1.));
  float tx = .5 * stroke(q.y - (-h * .3), 1.) * step(abs(q.x - w * .34), w * .26);
  vec4 ink = orange ? SIG(1.) : INK(.95);
  col = over(col, DIM(L.w * ln));
  col = over(col, ink * (L.w * med));
  col = over(col, INK(L.w * .9 * max(seal, tx)));
  dX = dx0; dY = dy0;
  return col;
}
void main() {
  vec2 p = start(1.);
  vec4 col = vec4(0.);
  col = note(col, p, uL0, uK.x);
  col = note(col, p, uL1, uK.y);
  col = note(col, p, uL2, uK.z);
  col = note(col, p, uL3, uK.w);
  o = col;
}`;

  const stackEl = root.querySelector('.as-stack');
  const tabs = [...root.querySelectorAll('.seg button')];
  const panels = [...root.querySelectorAll('.as-p')];
  let front = 0;
  // each note's place, eased toward its slot
  const cur = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, a: 0, s: 0 }));
  let W = 0, H = 0, placed = false;
  function slots() {
    // slot 0 is the front; the others fan behind, up and to the right
    const nw = Math.min(W * 0.74, H * 1.3), nh = nw * 0.52;
    const out = [];
    for (let i = 0; i < 4; i++) {
      const order = (i - front + 4) % 4;
      out[i] = { x: W * 0.5 + (order * W * 0.035) - W * 0.04, y: H * 0.58 - order * nh * 0.2, a: -0.05 + order * 0.07, s: order === 0 ? 1 : 0.42 - order * 0.06, order };
    }
    return { out, nw, nh };
  }
  let plate = null;
  function apply() {
    if (!plate) return;
    const { out, nw, nh } = slots();
    const layers = [0, 1, 2, 3].sort((a, b) => out[b].order - out[a].order);
    plate.u.uN = [nw, nh];
    layers.forEach((i, n) => { const c = cur[i]; plate.u['uL' + n] = [c.x, c.y, c.a, c.s]; });
    plate.u.uK = layers;
  }
  function before() {
    if (!W) return false;
    const { out } = slots();
    let moving = false;
    cur.forEach((c, i) => {
      const t = out[i];
      if (!placed || D2.reduce) Object.assign(c, { x: t.x, y: t.y, a: t.a, s: t.s });
      else for (const k of ['x', 'y', 'a', 's']) { const n = c[k] + (t[k] - c[k]) * 0.14; if (Math.abs(t[k] - n) > (k === 'x' || k === 'y' ? 0.2 : 0.001)) { c[k] = n; moving = true; } else c[k] = t[k]; }
    });
    placed = true;
    apply();
    if (moving) plate.dirty = true;
    return moving;
  }
  if (D2 && stackEl) plate = D2.plate(stackEl, { frag: STACK, weight: 1.7, anim: true, fps: 20, size: (w) => (w < 520 ? 7 : 8), u: { uN: [1, 1], uK: [0, 1, 2, 3], uL0: [0, 0, 0, 0], uL1: [0, 0, 0, 0], uL2: [0, 0, 0, 0], uL3: [0, 0, 0, 0] }, layout: (p) => { W = p.W; H = p.H; placed = false; before(); }, before });

  function pick(k) {
    front = k;
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === k)));
    panels.forEach((p) => (p.hidden = +p.dataset.k !== k));
    if (plate) plate.redraw();
  }
  tabs.forEach((b) => b.addEventListener('click', () => pick(+b.dataset.k)));
  if (stackEl) stackEl.addEventListener('click', () => pick((front + 1) % 4));
})();

/* ---- assets v3 ---- */
/* Assets, direction 3: four notes stacked like coins. The one being read slides out of the stack and stands up to show
   its face; the amount band stays sealed on every one. */
(() => {
  const root = document.querySelector('#assets > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const seg = root.querySelectorAll('[data-a3s]');
  const FACES = ['tac', 'teth', 'cbtc', 'cusd'];
  let shown = -1;
  D3N.scene({
    key: 'assets', root,
    draw(c) {
      const s = c.s;
      c.cam([0, 1.2, c.fit(2.05, 0.9)], [0, 0.05, 0]);
      const sway = c.reduce ? 0 : Math.sin(c.t * 0.45) * 0.18;
      for (let k = 3; k >= 0; k--) {
        const out = smooth(0, 1, 1 - Math.abs(s - k));
        const y = -1.05 + (3 - k) * 0.17;
        /* blend the two poses through their translations and a turn about x */
        const tx = lerp(-0.55, 0.55, out), ty = lerp(y, 0.35 + Math.sin(out * Math.PI) * 0.25, out), tz = lerp(-0.2, 0.35, out);
        const m = M.of(M.T(tx, ty, tz), M.RY(lerp(0.3 + k * 0.07, -0.35 + sway, out)), M.RX(lerp(-Math.PI / 2, 0.05, out)), M.S(lerp(0.8, 0.9, out)));
        c.coin(m, { front: FACES[k], a: lerp(0.62, 1, out) });
      }
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = clamp(Math.round(c.s), 0, 3);
      if (k === shown) return;
      shown = k;
      seg.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.a3s === k)));
    },
  });
})();

/* ---- assets v4 ---- */
/* Assets v4: live prices in the register (the app's own price read), and the exit fee row that is yours. */
(() => {
  const el = document.querySelector('#assets > .v[data-v="4"]');
  if (!el) return;
  const fmt = (v) => '$' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toPrecision(3));
  const paint = (p) => {
    el.querySelectorAll('[data-px]').forEach((c) => {
      const k = c.dataset.px, v = k === 'cusd' ? (p && p.usd) : (p && p[k]);
      c.textContent = v > 0 ? fmt(v) : 'Not available';
    });
  };
  paint({ usd: 1 });
  el.querySelectorAll('[data-px]').forEach((c) => { if (c.dataset.px !== 'cusd') c.textContent = 'Reading'; });
  const T = window.Tacit;
  if (T && T.px && T.px()) paint(T.px());
  else if (T && T.prices) T.prices().then(paint, () => paint({ usd: 1 }));
  document.addEventListener('tacit:prices', (e) => paint(e.detail));

  const inp = el.querySelector('#as4-in');
  const rows = [...el.querySelectorAll('.as4-tiers tbody tr')];
  if (!inp) return;
  /* on the document, after the kit has cleaned the field */
  document.addEventListener('input', (e) => {
    if (e.target !== inp) return;
    const raw = inp.value.trim(), v = parseFloat(raw);
    let mine = null;
    if (raw !== '' && v >= 0) rows.forEach((r) => { if (v >= +r.dataset.min) mine = r; });
    rows.forEach((r) => r.classList.toggle('on', r === mine));
  });
})();

/* ---- assets v5 ---- */
/* Assets, direction 5: the farm list, read live from tacit.finance's public farm data and laid out as the DeFi page
   lays it out (TAC a day, APR worked out the app's way). Nothing is shown when the read fails but a quiet line. */
(() => {
  const v = document.querySelector('#assets > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const list = v.querySelector('[data-as5="farms"]'), epoch = v.querySelector('[data-as5="epoch"]');
  const KEY = { 0: 'teth-tac', 1: 'teth-cusd', 2: 'teth-cbtc', 1000: 'spx-tac', 1001: 'teth-spx' };
  const icon = (id) => `assets/tokens/${id}${id === 'spx' ? '.webp' : '.svg'}`;
  const fmt = D5.fmt;
  const day = (n) => (n >= 100 ? fmt.int(n) : n.toLocaleString('en-US', { maximumFractionDigits: 1 })) + ' TAC';

  function render() {
    const f = D5.farms();
    if (!f) {
      if (D5.bad.farm) list.innerHTML = '<p class="as5-empty">tacit.finance\'s farm data did not answer. The rates show again once it does.</p>';
      return;
    }
    list.innerHTML = f.map((p) => {
      const ic = p.icons.length ? `<span class="d5-ic${p.icons.length > 1 ? ' two' : ''}">${p.icons.map((i) => `<img src="${icon(i)}" alt="">`).join('')}</span>` : '<span class="d5-ic"></span>';
      const from = p.pid === 1000 ? 'Private, from SPX and TAC' : 'Private, from ETH';
      const href = KEY[p.pid] ? `#/defi/farm?p=${KEY[p.pid]}` : '#/defi';
      return `<a class="as5-fr" href="${href}">${ic}<span class="d5-n"><b>${p.name}</b><small>${from}</small></span>`
        + `<span class="as5-d">${p.idle ? 'Paused' : day(p.day)}</span><span class="as5-a">${p.apr != null && !p.idle ? fmt.pct(p.apr) : ''}</span></a>`;
    }).join('');
    const end = Number(D5.S.farm?.epoch?.periodFinish) || 0, left = end - Date.now() / 1000;
    epoch.textContent = left > 0 ? `This epoch pays until ${new Date(end * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}, in ${fmt.short(left)}` : 'TAC every second, no lock';
  }
  D5.on('farm', render);
  D5.on('px', render);
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if ((d.section === 'assets' || d.section === '*') && !v.hidden) D5.need(['farm', 'px', 'tip']);
  });
})();

/* ---- assets v6 ---- */
/* Assets, direction 6: the four marks, drawn in characters, ride a rail across the top of the panel. Picking a tab
   slides its mark to the middle at full size; the others wait smaller at the sides. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#assets > .v[data-v="6"]');
  if (!D || !root) return;
  const IDS = ['tac', 'teth', 'cbtc', 'cusd'];
  let pos = 0, goal = 0;
  const art = D.art(root.querySelector('.s6-art'), (x, W, H, t) => {
    pos += (goal - pos) * (art && art.reduce ? 1 : 0.12);
    const S = Math.min(H * 0.86, 300), step = Math.min(W * 0.3, S * 1.5);
    IDS.forEach((id, i) => {
      const c = D.icon(id, () => art && art.redraw());
      if (!c) return;
      const d = i - pos, ad = Math.abs(d);
      const s = S * (1 - Math.min(ad, 1.5) * 0.38) * (1 + 0.015 * Math.sin(t * 1.4 + i));
      const cx = W / 2 + d * step, cy = H / 2;
      if (cx + s / 2 < -10 || cx - s / 2 > W + 10) return;
      x.globalAlpha = Math.max(0.45, 1 - ad * 0.5);
      x.drawImage(c, cx - s / 2, cy - s / 2, s, s);
    });
    x.globalAlpha = 1;
  }, { size: 11, k: 2 });
  D.tabs(root.querySelector('.s6-seg'), [...root.querySelectorAll('.s6-p')], {
    area: root.querySelector('.s6-panel'),
    every: 6500,
    onpick: (i) => { goal = i; if (art) art.redraw(); },
  });
})();

/* ---- assets v7 ---- */
/* Assets v7: each coin's own mark struck in coloured characters, as the app strikes a mark across a field,
   with a slow band of light passing over it now and then. */
(() => {
  const root = document.querySelector('#assets > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const R = Z7.RAMP;
  const ICON = { tac: 'tac.svg', teth: 'teth.svg', cbtc: 'cbtc.svg', cusd: 'cusd.svg' };
  root.querySelectorAll('.z7s-tile').forEach((tile, k) => {
    let im = null;
    Z7.img('assets/tokens/' + ICON[tile.dataset.asset]).then((i) => { im = i; a.draw(); });
    const a = Z7.art(tile.querySelector('.z7s-art'), {
      section: 'assets', res: 'cell', fps: 12,
      size: () => 10,
      draw(S, t) {
        const { cols: C, rows: Rw, ctx, m, sx } = S;
        ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
        if (!im) return;
        sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, C, Rw);
        const dW = Math.min(S.W, S.H) * 0.78, sxk = C / S.W, syk = Rw / S.H;
        sx.setTransform(sxk, 0, 0, syk, S.W / 2 * sxk, S.H / 2 * syk);
        sx.rotate(0.05 * Math.sin(t * 0.3 + k));
        sx.drawImage(im, -dW / 2, -dW / 2, dW, dW);
        const d = sx.getImageData(0, 0, C, Rw).data;
        const band = ((t * 0.11 + k * 0.27) % 1.5) - 0.25;
        const groups = new Map();
        for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) {
          const i = (r * C + c) * 4, al = d[i + 3] / 255;
          if (al < 0.1) continue;
          const pk = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
          let light = Math.max(0.18, pk / 255) * al;
          const pos = (c / C + r / Rw) / 2, hit = Math.max(0, 1 - Math.abs(pos - band) / 0.08);
          light = Math.min(1, light + hit * 0.35);
          const ch = R[Math.min(R.length - 1, Math.floor(light * R.length))];
          const grey = pk - lo < Math.max(14, pk * 0.14);
          const hue = grey ? S.col.ink : `rgb(${[d[i], d[i + 1], d[i + 2]].map((v) => Math.round((v / (pk || 1)) * 255)).join(',')})`;
          const lv = Math.min(5, Math.floor(light * 6));
          const key = hue + '|' + lv;
          if (!groups.has(key)) groups.set(key, [hue, 0.3 + lv * 0.13, []]);
          groups.get(key)[2].push(c, r, ch);
        }
        Z7.paint(ctx, m, [...groups.values()]);
      },
    });
  });
})();

/* ---- how v1 ---- */
/* How it works, product first: one bridge followed through its four steps, the confirmations counted up to 24.
   The current Bitcoin height and fee rate come from mempool.space, with quiet fallbacks. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#how > .v[data-v="1"]');
  if (!D || !root) return;
  const k = (key) => root.querySelector('[data-k="' + key + '"]');
  const steps = [...root.querySelectorAll('.w1-steps li')], stops = [...root.querySelectorAll('.w1-track b')];
  const track = root.querySelector('.w1-track'), conf = k('conf'), state = k('state');
  const STATE = ['Burned on Bitcoin', 'Waiting for 24 confirmations', 'Proving on Ethereum', 'Arrived, private in the pool'];

  function at(i, c) {
    steps.forEach((s, j) => { s.classList.toggle('is-on', j === i); s.classList.toggle('is-done', j < i); });
    const p = i === 0 ? 0 : i === 1 ? c / 24 / 3 : i / 3;
    stops.forEach((b, j) => b.classList.toggle('is-done', j / 3 <= p + 1e-6));
    track.style.setProperty('--p', p);
    conf.textContent = String(c);
    state.textContent = STATE[i];
  }

  /* live Bitcoin: the tip height and the fee rate a burn would pay now */
  D.json('https://mempool.space/api/blocks/tip/height').then((h) => {
    if (!(+h > 0)) return;
    k('tip').textContent = 'Bitcoin is at block ' + (+h).toLocaleString('en-US');
    k('clear').textContent = 'A burn made now clears after block ' + (+h + 24).toLocaleString('en-US') + '.';
  });
  D.json('https://mempool.space/api/v1/fees/recommended').then((f) => {
    if (f && +f.fastestFee > 0) k('fee').textContent = 'Fee rate now: ' + f.fastestFee + ' sat/vB.';
  });

  D.scene('how', async (c) => {
    if (c.reduce) { at(3, 24); return; }
    for (;;) {
      at(0, 0);
      await c.wait(1800);
      for (let n = 1; n <= 24; n++) { at(1, n); await c.wait(n < 22 ? 190 : 320); }
      await c.wait(500);
      at(2, 24);
      await c.wait(2000);
      at(3, 24);
      await c.wait(4200);
    }
  });
  at(3, 24);
})();

/* ---- how v2 ---- */
(() => {
  const root = document.querySelector('#how > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root) return;

  /* see-through register: the left half of a rosette is printed on the Bitcoin side (orange), the right half on the
     Ethereum side (ink). Apart, each half is only half a figure; in register the lines run on across the seam. */
  const REG = `
uniform float uSep;
uniform vec2 uLit;
uniform float uSw;
float rosette(vec2 q, float R) {
  float l = band(q, R * .8, R * .17, 8., 3., uT * .2, 1.1);
  l = max(l, band(q, R * .46, R * .12, 12., 2., -uT * .25, 1.1));
  l = max(l, .8 * stroke(length(q) - R, 1.1));
  l = max(l, .6 * stroke(length(q) - R * .6, 1.));
  l = max(l, .55 * rose(q, 12., 6., .2, uT * .1, .9) * fill(length(q) - R * .3));
  return l;
}
void main() {
  vec2 p = start(1.);
  vec2 sz = uV, c = sz * .5;
  float R = min(sz.x * .36, sz.y * .4);
  vec4 col = vec4(0.);
  vec2 qL = p - (c - vec2(uSep, 0.)), qR = p - (c + vec2(uSep, 0.));
  float hl = rosette(qL, R) * fill(qL.x);
  float hr = rosette(qR, R) * fill(-qR.x);
  col = over(col, SIG(uLit.x * hl));
  col = over(col, INK(.95 * uLit.y * hr));
  float seam = .45 * (stroke(qL.x, 1.) + stroke(qR.x, 1.)) * step(abs(p.y - c.y), R * 1.08) * step(1.5, uSep);
  col = over(col, DIM(seam));
  if (uSw > -.5) {
    float x = mix(c.x - R * 1.1, c.x + R * 1.1, uSw);
    float sw = stroke(p.x - x, 2.) * step(abs(p.y - c.y), R * 1.12);
    col = over(col, SIG(sw));
  }
  float frm = .5 * wave(vec2(p.x, p.y - 22.), vec2(1., 0.), vec2(0., 1.), 9., 56., 2., uT * .3, 1.);
  frm = max(frm, .5 * wave(vec2(p.x, sz.y - 22. - p.y), vec2(1., 0.), vec2(0., -1.), 9., 56., 2., uT * .3, 1.));
  col = over(col, DIM(frm));
  o = col;
}`;

  const art = root.querySelector('.hw-art');
  const steps = [...root.querySelectorAll('.hw-s')];
  // per step: separation (fraction of the window), light of each half, sweep direction
  const STATE = [{ sep: 0.2, lit: [1, 0.3], sw: 0 }, { sep: 0, lit: [1, 1], sw: 1 }, { sep: 0, lit: [0.45, 1], sw: 0 }, { sep: 0, lit: [1, 1], sw: -1 }];
  let k = 0, since = performance.now(), auto = true, sep = 0.2, lit = [1, 0.3];
  const SPAN = 5200;
  let plate = null;
  function before(p, now) {
    if (auto && !D2.reduce && now - since > SPAN) set((k + 1) % 4, now);
    const s = STATE[k], e = D2.reduce ? 1 : 0.08;
    sep += (s.sep - sep) * e;
    lit = lit.map((v, i) => v + (s.lit[i] - v) * e);
    const ph = Math.min(1, (now - since) / 2600);
    p.u.uSep = sep * p.W;
    p.u.uLit = lit;
    p.u.uSw = s.sw === 0 || D2.reduce ? -1 : s.sw > 0 ? ph : 1 - ph;
    if (ph >= 1) p.u.uSw = -1;
    return !D2.reduce;
  }
  function set(n, now) {
    k = n; since = now || performance.now();
    steps.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === k)));
    if (plate) plate.redraw();
  }
  if (D2 && art) plate = D2.plate(art, { frag: REG, anim: true, weight: 1.7, fps: 24, size: (W) => (W < 520 ? 7 : 8), u: { uSep: 0, uLit: [1, 1], uSw: -1 }, before });
  steps.forEach((b) => b.addEventListener('click', () => { auto = false; set(+b.dataset.k); }));
})();

/* ---- how v3 ---- */
/* How it works, direction 3: two rails of blocks, Bitcoin above the line and Ethereum below. The note sits on a
   Bitcoin block, waits out 24 confirmations, crosses by proof, works in the pool, and comes back. Where it left,
   only its outline stays: a note is never live on both chains. */
(() => {
  const root = document.querySelector('#how > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const nameEl = root.querySelector('[data-w3-n]');
  const confEl = root.querySelector('[data-w3-c]');
  const NAMES = ['Sealed on Bitcoin', 'Proven across', 'Private on Ethereum', 'Back to Bitcoin'];
  const KEY = [[-1.4, -1.1], [0, 0], [1.4, 1.1], [-0.3, -1.1]];
  let shownK = -1, shownC = -1;
  const at = (s) => {
    const k = Math.min(2, Math.floor(s)), e = smooth(0, 1, s - k);
    const a = KEY[k], b = KEY[Math.min(3, k + 1)];
    return [lerp(a[0], b[0], e), lerp(a[1], b[1], e)];
  };
  D3N.scene({
    key: 'how', root,
    draw(c) {
      const s = c.s, t = c.t;
      c.cam([0.7, 4.3, c.fit(2.3, 0.98) * 0.66], [0, -0.1, 0.25]);
      const view = M.RY(-0.22);
      const at3 = (x, y, z) => M.apply(view, x, y, z).slice(0, 3);
      /* Bitcoin at the back: big blocks, slow. Ethereum in front: thin blocks, quick. The line between is the proof boundary. */
      const bs = c.reduce ? 0 : (t * 0.05) % 1, es = c.reduce ? 0 : (t * 0.45) % 1;
      for (let i = -4; i <= 4; i++) {
        const x = (i - bs) * 0.95, edge = 1 - smooth(2.1, 2.9, Math.abs(x));
        if (edge > 0.02) c.box(M.of(view, M.T(x, 0, -1.1), M.S(0.7, 0.45, 0.7)), { a: 0.6 * edge, gain: 0.95 });
      }
      for (let i = -9; i <= 9; i++) {
        const x = (i - es) * 0.42, edge = 1 - smooth(2.1, 2.9, Math.abs(x));
        if (edge > 0.02) c.box(M.of(view, M.T(x, -0.08, 1.1), M.S(0.3, 0.16, 0.55)), { a: 0.4 * edge, gain: 0.85 });
      }
      c.lines([-4, -0.2, 0, 4, -0.2, 0], { a: 0.4, w: 0.7 }, view);
      /* the 24 confirmations, a row of small blocks along the Bitcoin rail */
      const conf = Math.round(24 * smooth(0.15, 0.95, s));
      for (let i = 0; i < conf; i++) c.box(M.of(view, M.T(-1.15 + i * 0.15, -0.15, -0.55), M.S(0.1)), { a: 0.85, gain: 1.1 });
      /* the proof path the note travels */
      const sEnd = Math.min(3, s), pts = [];
      for (let i = 0; i <= 40; i++) { const p = at((i / 40) * sEnd); pts.push(at3(p[0], 0.75 + Math.sin(((i / 40) * sEnd % 1) * Math.PI) * 0.5, p[1])); }
      if (sEnd > 0.05) c.path(pts, { a: 0.32, w: 0.55 });
      /* the outline left on the chain the note crossed out of */
      const ghost = s > 1.6 && s < 2.6 ? KEY[0] : s >= 2.6 ? KEY[2] : null;
      if (ghost) c.wire(M.of(view, M.T(ghost[0], 0.75, ghost[1]), M.RY(0.3), M.S(0.5)), { a: 0.4, w: 0.5 });
      const p = at(s), hop = Math.sin((s % 1) * Math.PI) * 0.5 * (s < 3 ? 1 : 0);
      const spin = (c.reduce ? 0 : t * 0.7) + s * Math.PI;
      c.coin(M.of(view, M.T(p[0], 0.75 + hop, p[1]), M.RY(0.3 + Math.sin(spin) * 0.35), M.RX(-0.25), M.S(0.5)), { front: 'tac', back: 'curve' });
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = clamp(Math.round(c.s), 0, 3), n = Math.round(24 * smooth(0.15, 0.95, c.s));
      if (k !== shownK && nameEl) { shownK = k; nameEl.textContent = NAMES[k]; }
      if (n !== shownC && confEl) { shownC = n; confEl.textContent = `${n} of 24`; }
    },
  });
})();

/* ---- how v4 ---- */
/* How it works v4: the Bitcoin tip the reflection guest is reading now, from mempool.space. */
(() => {
  window.D4 && D4.mount('how', (el) => {
    const h = el.querySelector('[data-d4="tip"]'), a = el.querySelector('[data-d4="ago"]');
    if (!h || !a) return {};
    let tip = null, off = null, clock = 0;
    const paint = () => {
      if (!tip) return;
      if (!tip.ok) { h.textContent = 'Not reachable now'; a.textContent = ''; return; }
      h.textContent = `Block ${D4.num(tip.height)}`;
      a.textContent = D4.ago(tip.time, true);
    };
    return {
      start() { off = D4.chain((t) => { tip = t; paint(); }); clock = setInterval(paint, 15000); },
      stop() { if (off) off(); off = null; clearInterval(clock); },
    };
  });
})();

/* ---- how v5 ---- */
/* How it works, direction 5: two lanes in characters. Above, the last thirty Bitcoin blocks from mempool.space: the
   ones 24 or more confirmations deep are filled (their roots can be accepted), the newer ones are outlined. Below,
   the pool on Ethereum. Between them, the proof paths: headers and an SP1 proof down at the 24-deep line, the
   light-client proof back up. The drawing is still; it redraws when a block lands. */
(() => {
  const v = document.querySelector('#how > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const fig = v.querySelector('.hw5-fig'), art = v.querySelector('.hw5-art'), cv = art.querySelector('canvas');
  const age = v.querySelector('[data-hw5="age"]');
  const src = document.createElement('canvas'), x = src.getContext('2d');
  const DEEP = 24;
  let W = 0, H = 0;

  function chain() {
    const all = [...(D5.S.blocks || []), ...(D5.S.deep || [])], seen = new Set();
    return all.filter((b) => (seen.has(b.height) ? false : seen.add(b.height))).sort((a, b) => b.height - a.height);
  }
  function size() {
    const r = art.getBoundingClientRect();
    if (!r.width) return false;
    W = Math.round(r.width); H = Math.round(r.height);
    src.width = W; src.height = H;
    return true;
  }
  const rect = (rx, ry, w, h, a, t) => { x.globalAlpha = a; x.fillRect(rx, ry, w, t); x.fillRect(rx, ry + h - t, w, t); x.fillRect(rx, ry, t, h); x.fillRect(rx + w - t, ry, t, h); };

  function draw() {
    if (!W && !size()) return;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#fff';
    const pad = Math.max(12, Math.round(W * 0.02));
    const b = Math.round(Math.max(10, Math.min(30, (W - 2 * pad) / (30 * 1.36)))), g = Math.round(b * 0.36);
    const n = Math.floor((W - 2 * pad + g) / (b + g));
    const topY = Math.round(H * 0.1), bh = Math.round(H * 0.36), poolH = Math.round(Math.max(b * 1.3, H * 0.2)), poolY = H - Math.round(H * 0.1) - poolH;
    const list = chain(), tip = D5.S.tip || list[0]?.height || 0;
    const xOf = (i) => W - pad - b - i * (b + g);
    let bx = null;
    // the Bitcoin lane
    for (let i = 0; i < n; i++) {
      const bk = list[i], xx = xOf(i);
      if (xx < pad - 2) break;
      const depth = bk ? tip - bk.height + 1 : i + 1;
      if (i < n - 1) { x.globalAlpha = 0.4; x.fillRect(xx - g, topY + bh / 2 - 1, g, 2); }
      if (!bk) { rect(xx, topY, b, bh, 0.25, 2); continue; }
      if (depth >= DEEP) { x.globalAlpha = 0.85; x.fillRect(xx, topY, b, bh); }
      else { rect(xx, topY, b, bh, 0.8, 2); }
      if (depth === DEEP) bx = xx + b / 2;
    }
    if (bx == null) bx = xOf(DEEP - 1) + b / 2;
    // the pool lane: one ledger, its notes
    rect(pad, poolY, W - 2 * pad, poolH, 0.85, 2);
    const nb = Math.max(4, Math.round(poolH * 0.32)), ng = Math.round(nb * 1.6);
    for (let px = pad + ng; px < W - pad - nb - 6; px += nb + ng) { x.globalAlpha = 0.32; x.fillRect(px, poolY + (poolH - nb) / 2, nb, nb); }
    // the proof paths
    const y1 = topY + bh + 8, y2 = poolY - 8;
    x.globalAlpha = 0.9; x.fillRect(Math.round(bx) - 1, y1, 3, y2 - y1);
    const back = xOf(0) + b / 2;
    x.globalAlpha = 0.5; for (let yy = y1; yy < y2; yy += 10) x.fillRect(Math.round(back) - 1, yy, 2, 6);
    x.globalAlpha = 1;
    fig.style.setProperty('--hw5-x', Math.round(bx) + 'px');
    D5.post(src, cv, W, H, 9, v);
  }

  function tickAge() {
    const tip = D5.S.tip, bk = tip && chain().find((q) => q.height === tip - (DEEP - 1));
    if (bk) { age.textContent = D5.fmt.dur(Date.now() / 1000 - bk.ts) + ' ago'; age.dataset.state = 'ok'; }
    else { age.textContent = D5.bad.deep || D5.bad.blocks ? 'unavailable' : 'reading'; age.dataset.state = 'wait'; }
  }
  const redraw = () => { if (!v.hidden && (W || size())) draw(); tickAge(); };

  new ResizeObserver(() => { if (!v.hidden && size()) draw(); }).observe(art);
  document.addEventListener('tacit:theme', () => { if (!v.hidden && W) draw(); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section !== 'how' && d.section !== '*') return;
    if (v.hidden) return;
    D5.need(['tip', 'blocks', 'deep']);
    requestAnimationFrame(() => { if (size()) draw(); tickAge(); });
  });
  D5.on('blocks', redraw);
  D5.on('deep', redraw);
  D5.on('tip', redraw);
  D5.on('second', tickAge);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!v.hidden && size()) draw(); });
})();

/* ---- how v6 ---- */
/* How it works, direction 6: two rings, Bitcoin and Ethereum, drawn in characters with their marks inside. One orange
   note runs a figure of eight through both; each step of the list is a quarter of its way, and picking one sends the
   note there. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#how > .v[data-v="6"]');
  if (!D || !root) return;
  const TAU = Math.PI * 2;
  let u = 0.25, goal = 0.25;          /* where the note is on its loop, 0..1, and where it heads */
  const trail = [];
  /* the loop: a lemniscate; u = 0 and 0.5 at the middle crossing, 0.25 at the far left (Bitcoin), 0.75 far right (Ethereum) */
  const at = (u, cx, cy, a) => { const s = u * TAU + Math.PI / 2, d = 1 + Math.sin(s) ** 2; return [cx + (a * Math.cos(s)) / d, cy + (a * Math.sin(s) * Math.cos(s)) / d]; };
  const art = D.art(root.querySelector('.w6-art'), (x, W, H, t) => {
    const a = Math.min(W * 0.48, H * 1.05), cx = W / 2, cy = H / 2, r = a * 0.38;
    const L = [cx - a * 0.54, cy], R = [cx + a * 0.54, cy];
    /* chains */
    x.lineWidth = Math.max(8, r * 0.09); x.strokeStyle = '#EDEDEA';
    for (const [px, py] of [L, R]) { x.beginPath(); x.arc(px, py, r, 0, TAU); x.stroke(); }
    const b = D.icon('btc', () => art && art.redraw()), e = D.icon('eth', () => art && art.redraw());
    const m = r * 1.15;
    if (b) x.drawImage(b, L[0] - m / 2, L[1] - m / 2, m, m);
    if (e) x.drawImage(e, R[0] - m / 2, R[1] - m / 2, m, m);
    /* the way */
    x.strokeStyle = 'rgba(235,235,232,.34)'; x.lineWidth = 3;
    x.beginPath();
    for (let i = 0; i <= 200; i++) { const p = at(i / 200, cx, cy, a); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }
    x.stroke();
    /* the note: eases toward its goal, then drifts on slowly */
    let d = (goal - u + 1) % 1; if (d > 0.98) d = 0;      /* always forward along the loop */
    u = (u + (art && art.reduce ? d : d * 0.06 + 0.0006)) % 1;
    if (d < 0.01) goal = u;
    trail.unshift(at(u, cx, cy, a)); if (trail.length > 14) trail.pop();
    trail.forEach((p, i) => { x.fillStyle = `rgba(247,147,26,${1 - i / 14})`; x.beginPath(); x.arc(p[0], p[1], Math.max(4, r * 0.11) * (1 - i / 22), 0, TAU); x.fill(); });
  }, { size: 12, k: 2 });
  /* steps map to quarters: on Bitcoin (left lobe), the crossing, on Ethereum (right lobe), the crossing back */
  const Q = [0.25, 0.5, 0.75, 0.0];
  D.tabs(root.querySelector('.w6-steps'), [...root.querySelectorAll('.w6-p')], {
    area: root.querySelector('.w6-panel'), every: 6000,
    onpick: (i) => { goal = Q[i]; if (art) art.redraw(); },
  });
})();

/* ---- how v7 ---- */
/* How it works v7: one scene in characters. Bitcoin's blocks on the left, the pool's ring on the right, the proof
   paths between them; the orange note goes across by proof and comes back, and the steps below follow it. */
(() => {
  const root = document.querySelector('#how > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const steps = [...root.querySelectorAll('.z7w-steps li')];
  const PH = 4;
  let phase = -1;
  function mark(p) {
    if (p === phase) return;
    phase = p;
    steps.forEach((li, k) => li.classList.toggle('on', k === p));
  }
  root.style.setProperty('--z7w-dur', PH + 's');
  const ease = (x) => x * x * (3 - 2 * x);

  Z7.art(root.querySelector('.z7w-scene'), {
    section: 'how', res: 0.5, fps: 24,
    size: (W) => (W > 900 ? 12 : W > 500 ? 10 : 9),
    draw(S, t) {
      const x = S.sx, w = S.src.width, h = S.src.height, u = Math.min(w / 16, h / 9);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.lineCap = 'round'; x.lineJoin = 'round';
      const tt = Z7.reduce ? PH * 2.5 : t;
      const p = Math.floor(tt / PH) % 4, f = (tt % PH) / PH;
      if (!Z7.reduce) mark(p);

      /* Bitcoin: a strip of blocks drifting left, a new one every cycle */
      const bs = u * 1.05, gap = u * 0.42, by = h * 0.5 - bs / 2, cyc = (tt / (PH * 4)) % 1;
      const shift = cyc * (bs + gap);
      const X0 = w * 0.40 - bs - gap * 0.5;
      x.save(); x.beginPath(); x.rect(0, 0, w * 0.41, h); x.clip();
      for (let k = 0; k < 7; k++) {
        const bx = X0 - k * (bs + gap) - shift;
        x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = u * 0.12; x.strokeRect(bx, by, bs, bs);
        x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = u * 0.06;
        x.beginPath(); for (let q = 1; q < 5; q++) { x.moveTo(bx + q * bs / 5, by + u * .2); x.lineTo(bx + q * bs / 5, by + bs - u * .2); } x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = u * 0.08;
        x.beginPath(); x.moveTo(bx + bs, h * 0.5); x.lineTo(bx + bs + gap, h * 0.5); x.stroke();
      }
      x.restore();

      /* Ethereum: the pool's ring, with other people's notes inside it */
      const cx = w * 0.74, cy = h * 0.5, rr = h * 0.3;
      x.strokeStyle = '#fff'; x.lineWidth = u * 0.16; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = u * 0.07; x.beginPath(); x.arc(cx, cy, rr * 0.72, 0, Math.PI * 2); x.stroke();
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + tt * 0.12 * (k % 2 ? 1 : -1), d = rr * (0.3 + 0.12 * (k % 3));
        x.fillStyle = 'rgba(255,255,255,.7)'; const s = u * 0.32;
        x.fillRect(cx + Math.cos(a) * d - s / 2, cy + Math.sin(a) * d - s / 2, s, s);
      }

      /* the two proof paths */
      const A = [w * 0.40, h * 0.5], B = [cx - rr, cy];
      const up = (k) => [A[0] + (B[0] - A[0]) * k, h * 0.5 - Math.sin(Math.PI * k) * h * 0.26];
      const dn = (k) => [B[0] + (A[0] - B[0]) * k, h * 0.5 + Math.sin(Math.PI * k) * h * 0.26];
      const path = (fn, lit) => { x.strokeStyle = lit ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.45)"; x.lineWidth = u * (lit ? 0.12 : 0.07); x.setLineDash([u * 0.4, u * 0.35]); x.beginPath(); for (let k = 0; k <= 40; k++) { const q = fn(k / 40); k ? x.lineTo(...q) : x.moveTo(...q); } x.stroke(); x.setLineDash([]); };
      path(up, p === 1); path(dn, p === 3);

      /* the note */
      let n;
      const lastBlock = [X0 + bs / 2 - shift, h * 0.5];
      if (p === 0) n = lastBlock;
      else if (p === 1) n = up(ease(f));
      else if (p === 2) { const a = Math.PI + f * Math.PI * 1.6; n = [cx + Math.cos(a) * rr * 0.55, cy + Math.sin(a) * rr * 0.55]; }
      else n = dn(ease(f));
      const ns = u * (p === 0 ? 0.5 + 0.06 * Math.sin(tt * 4) : 0.5);
      x.fillStyle = '#F7931A'; x.fillRect(n[0] - ns / 2, n[1] - ns / 2, ns, ns);
      return true;
    },
  });
})();

/* ---- how v8 ---- */
/* How it works v8. First the small art helper the four v8/v9 proposals of How and Verify share (window.TacitArt8):
   one canvas kept alive only while its variant is shown, on screen and the tab visible; it either fills a source canvas
   that TacitAscii.post() turns into characters, or paints glyphs itself. Pixel ratio capped at 2; with
   prefers-reduced-motion it draws one still frame, and again only when asked. Then the stepper itself. */
(() => {
  if (window.TacitArt8) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const measure = (s) => (window.TacitAscii ? TacitAscii.measure(s) : { w: s * 0.6, h: Math.round(s * 1.32), size: s });
  const prop = (el, n, fb) => getComputedStyle(el).getPropertyValue(n).trim() || fb;
  const colors = (el) => ({ base: prop(el, '--ink-3', '#86878D'), ink: prop(el, '--ink', '#E4E4E1'), dim: prop(el, '--ink-2', '#9A9BA1'), sig: prop(el, '--signal', '#F7931A'), line: prop(el, '--line-3', 'rgba(228,228,225,.22)') });

  function art(host, o) {
    const cv = host.querySelector('canvas') || host.appendChild(document.createElement('canvas'));
    cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('2d');
    const src = document.createElement('canvas');
    const sx = src.getContext('2d', { willReadFrequently: true });
    const S = { host, cv, ctx, src, sx, W: 0, H: 0, dpr: 1, m: null, cols: 0, rows: 0, col: colors(host) };
    let raf = 0, t = 0, last = 0, acc = 0, onScreen = false;
    const fps = o.fps || 24;
    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      S.dpr = Math.min(2, devicePixelRatio || 1);
      S.W = r.width; S.H = r.height;
      cv.width = Math.round(S.W * S.dpr); cv.height = Math.round(S.H * S.dpr);
      S.m = measure(typeof o.size === 'function' ? o.size(S.W, S.H) : o.size || 12);
      S.cols = Math.ceil(S.W / S.m.w); S.rows = Math.ceil(S.H / S.m.h);
      const k = (o.res || 0.5) * S.dpr;
      src.width = Math.max(1, Math.round(S.W * k)); src.height = Math.max(1, Math.round(S.H * k)); S.k = k;
      S.col = colors(host);
      return true;
    }
    function draw() {
      if (!S.W && !resize()) return;
      const post = o.draw(S, t);
      if (post && window.TacitAscii) TacitAscii.post(src, cv, { W: S.W, H: S.H, dpr: S.dpr, size: S.m.size, base: S.col.base, ink: S.col.ink, sig: S.col.sig });      if (o.after) o.after(S, t);
    }
    const live = () => onScreen && !document.hidden && host.offsetParent !== null;
    function frame(now) {
      raf = 0;
      if (!live()) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now; acc += dt;
      if (acc < 1 / fps) return;
      t += acc; acc = 0;
      draw();
    }
    function start() {
      if (raf || !live()) return;
      if (!resize()) return;
      draw();
      if (!reduce) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && resize()) draw(); }).observe(host);
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; onScreen ? start() : stop(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { S.W = 0; start(); } }); });
    document.addEventListener('tacit:theme', () => { S.col = colors(host); if (S.W) draw(); });
    return { S, draw, start, stop, get live() { return live(); } };
  }

  /* glyph layers: [[color, alpha, [c, r, ch, ...]], ...] */
  function paint(S, layers) {
    const x = S.ctx, m = S.m;
    x.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    x.font = FONT(m.size); x.textBaseline = 'top';
    for (const [color, alpha, arr] of layers) {
      if (!arr.length) continue;
      x.fillStyle = color; x.globalAlpha = alpha;
      for (let i = 0; i < arr.length; i += 3) x.fillText(arr[i + 2], arr[i] * m.w, arr[i + 1] * m.h);
    }
    x.globalAlpha = 1;
  }

  /* the Bitcoin tip height from mempool.space, shared and refreshed once a minute while someone asks */
  let tip = null, tipAt = 0, pending = null;
  async function height() {
    if (tip && Date.now() - tipAt < 60000) return tip;
    if (pending) return pending;
    pending = fetch('https://mempool.space/api/blocks/tip/height', { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((s) => { const n = parseInt(s, 10); if (n > 0) { tip = n; tipAt = Date.now(); } return tip; })
      .catch(() => tip)
      .finally(() => { pending = null; });
    return pending;
  }

  /* the Tacit mark (ring and t on a 32 grid) as per-cell coverage for a cols x rows glyph grid; k = share of the
     shorter side it fills. Cached per size. */
  const logos = new Map();
  function logo(cols, rows, m, k = 0.84) {
    const id = `${cols}x${rows}x${m.size}x${k}`;
    if (logos.has(id)) return logos.get(id);
    const R = 3, cw = cols * R, ch = Math.round(rows * R * m.h / m.w);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true });
    const s = Math.min(cw, ch) / 32 * k, ox = (cw - 32 * s) / 2, oy = (ch - 32 * s) / 2;
    x.setTransform(s, 0, 0, s, ox, oy); x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#f00'; x.lineWidth = 2.5; x.beginPath(); x.arc(16, 16, 13, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#0f0'; x.lineWidth = 2.8; x.beginPath(); x.moveTo(17.5, 7); x.lineTo(13, 22.5); x.quadraticCurveTo(13, 25, 18, 24); x.stroke();
    x.lineWidth = 2.4; x.beginPath(); x.moveTo(10, 11); x.lineTo(21, 11); x.stroke();
    const d = x.getImageData(0, 0, cw, ch).data, ry = ch / rows;
    const ring = new Float32Array(cols * rows), tee = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      let a = 0, b = 0, n = 0;
      for (let yy = Math.floor(r * ry); yy < Math.min(ch, Math.floor((r + 1) * ry)); yy++) for (let xx = q * R; xx < (q + 1) * R; xx++) { const i = (yy * cw + xx) * 4; a += d[i]; b += d[i + 1]; n++; }
      if (n) { ring[r * cols + q] = a / n / 255; tee[r * cols + q] = b / n / 255; }
    }
    const out = { ring, tee };
    logos.set(id, out);
    return out;
  }

  window.TacitArt8 = { art, paint, measure, colors, FONT, reduce, height, logo };
})();

(() => {
  const root = document.querySelector('#how > .v[data-v="8"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const tabs = [...root.querySelectorAll('.h8-bar .box-tabs a')];
  const legend = [...root.querySelectorAll('.h8-legend span')];
  const title = $('title'), text = $('text'), where = $('where'), check = $('check'), conf = $('conf');
  const prev = $('prev'), next = $('next');

  const STEPS = [
    { title: 'Your note starts on Bitcoin', where: 'Bitcoin', check: 'Any indexer running the spec', conf: 'Not needed yet', zone: 0,
      text: 'It sits in a Taproot envelope. Its amount is a Pedersen commitment with a range proof, so anyone can check that the books balance and only your key can read it.' },
    { title: 'A proof carries it across', where: 'Crossing', check: 'An SP1 program', conf: '', zone: 1,
      text: 'You burn the note on Bitcoin, paying only BTC. A relay of every Bitcoin header feeds an SP1 program, and Ethereum accepts its result after 24 confirmations.' },
    { title: 'The same note, now on Ethereum', where: 'Ethereum', check: 'The private pool', conf: '24 of 24', zone: 2,
      text: 'It is the same secp256k1 commitment on both chains, so nothing is reissued and nobody holds it for you. In the private pool you can swap, borrow, farm or pay, without gas.' },
    { title: 'And back to Bitcoin', where: 'Crossing', check: 'An SP1 light-client proof', conf: 'Not needed', zone: 1,
      text: 'To come back, an SP1 light-client proof of the pool is verified on the Bitcoin side. No multisig, federation or attestor set signs a bridge message, either way.' },
  ];
  let step = 0, since = 0, auto = !A.reduce, clock = 0;

  function set(k, user) {
    step = (k + STEPS.length) % STEPS.length;
    since = 0;
    if (user) auto = false;
    const s = STEPS[step];
    tabs.forEach((a, i) => { const on = i === step; on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(on)); });
    legend.forEach((l, i) => l.classList.toggle('on', i === s.zone));
    title.textContent = s.title; text.textContent = s.text; where.textContent = s.where; check.textContent = s.check;
    conf.textContent = s.conf || '0 of 24';
    conf.classList.toggle('n', /\d/.test(conf.textContent));
    prev.disabled = step === 0;
    next.textContent = step === STEPS.length - 1 ? 'Start again' : 'Next step';
    [where, check].forEach((el) => { el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 700); });
    if (A.reduce) { if (step === 1) conf.textContent = '24 of 24'; scene.draw(); }
  }
  tabs.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); set(i, true); }));
  prev.addEventListener('click', () => set(step - 1, true));
  next.addEventListener('click', () => set(step + 1, true));
  root.querySelector('.h8-bar .box-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); set(step + (e.key === 'ArrowRight' ? 1 : -1), true); tabs[step].focus();
  });

  /* the scene, drawn in a small source canvas and posted as characters */
  const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const note = { x: -1, y: -1 };
  let lastT = 0, marks = null;
  const scene = A.art(root.querySelector('.h8-art'), {
    res: 0.5, fps: 24,
    size: (W) => (W > 1100 ? 12 : W > 600 ? 11 : 8),
    draw(S, t) {
      const x = S.sx, w = S.src.width, h = S.src.height, narrow = w / h < 2, u = narrow ? Math.min(w / 11, h / 6) : Math.min(w / 18, h / 6.4);
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      if (!A.reduce) {
        since += dt; if (step !== 0) clock += dt;
        if (auto && since > 7.5) set(step + 1, false);
        if (step === 1) { const c = Math.min(24, Math.floor(since / 4.2 * 24)); conf.textContent = c + ' of 24'; }
      }
      const p = A.reduce ? 1 : ease(since / 4.2);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.lineCap = 'round'; x.lineJoin = 'round';
      const zone = STEPS[step].zone;
      const lit = (z) => (z === zone ? 1 : 0.55);
      const cy = h * 0.5;

      /* Bitcoin: a strip of blocks; a new one slides in now and then */
      const bs = u * 1.5, gap = u * 0.55, right = w * (narrow ? 0.3 : 0.33);
      /* blocks move only while the note is away (the clock pauses on step one), so the note never jumps */
      const slide = A.reduce ? 0 : ease(((clock % 6) - 4.8) / 1.2);
      x.save(); x.beginPath(); x.rect(0, 0, right + u * 0.2, h); x.clip();
      for (let k = -1; k < 7; k++) {
        const bx = right - bs - (k + slide) * (bs + gap);
        const a = lit(0) * (k === -1 ? slide : 1) * Math.max(0, 1 - Math.max(0, k - 2) * 0.2);
        if (a <= 0.01 || bx + bs < 0) continue;
        x.globalAlpha = a;
        x.strokeStyle = '#fff'; x.lineWidth = u * 0.16; x.strokeRect(bx, cy - bs / 2, bs, bs);
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = u * 0.07;
        x.beginPath(); for (let q = 1; q < 4; q++) { const yy = cy - bs / 2 + q * bs / 4; x.moveTo(bx + u * 0.3, yy); x.lineTo(bx + bs - u * 0.3, yy); } x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = u * 0.1;
        x.beginPath(); x.moveTo(bx - gap, cy); x.lineTo(bx, cy); x.stroke();
      }
      x.restore(); x.globalAlpha = 1;
      const tipX = right - bs / 2 - slide * (bs + gap); /* centre of the block that holds the note */

      /* Ethereum: the pool's ring, other people's notes moving inside it */
      const ex = w * (narrow ? 0.8 : 0.79), rr = Math.min(h * 0.38, w * (narrow ? 0.17 : 0.15));
      x.globalAlpha = lit(2);
      x.strokeStyle = '#fff'; x.lineWidth = u * 0.2; x.beginPath(); x.arc(ex, cy, rr, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = u * 0.08; x.beginPath(); x.arc(ex, cy, rr * 0.7, 0, Math.PI * 2); x.stroke();
      for (let k = 0; k < 9; k++) {
        const a = k * 0.7 + t * 0.1 * (k % 2 ? 1 : -1), d = rr * (0.25 + 0.14 * (k % 3));
        const s = u * 0.42; x.fillStyle = 'rgba(255,255,255,.75)';
        x.fillRect(ex + Math.cos(a) * d - s / 2, cy + Math.sin(a) * d - s / 2, s, s);
      }
      x.globalAlpha = 1;

      /* the proof: two lanes between the chains, the upper one out, the lower one back, with 24 marks */
      const L = right + u * 0.6, R = ex - rr - u * 0.6;
      const up = (k) => [lerp(L, R, k), cy - Math.sin(Math.PI * k) * h * 0.24 - h * 0.04];
      const dn = (k) => [lerp(R, L, k), cy + Math.sin(Math.PI * k) * h * 0.24 + h * 0.04];
      const lane = (fn, on) => {
        x.globalAlpha = on ? 1 : 0.55;
        x.strokeStyle = '#fff'; x.lineWidth = u * (on ? 0.14 : 0.08); x.setLineDash([u * 0.5, u * 0.4]);
        x.beginPath(); for (let k = 0; k <= 48; k++) { const q = fn(k / 48); k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke(); x.setLineDash([]);
      };
      lane(up, step === 1); lane(dn, step === 3);
      x.globalAlpha = 1;
      /* the 24 confirmations are painted as glyphs after the scene (see after()) */
      marks = { mid: (L + R) / 2 / S.k, y: Math.max(S.m.h * 1.5, (cy - h * 0.4) / S.k), filled: step === 1 ? Math.floor(p * 24 + 0.0001) : step === 2 ? 24 : 0 };

      /* the note: orange, always the same size, sealed; it glides to where the step puts it */
      let tx, ty;
      if (step === 0) { tx = tipX; ty = cy; }
      else if (step === 1) { [tx, ty] = up(p); }
      else if (step === 2) { const a = Math.PI + (A.reduce ? 0 : t * 0.35); tx = ex + Math.cos(a) * rr * 0.5; ty = cy + Math.sin(a) * rr * 0.5; }
      else { [tx, ty] = dn(p); }
      if (step === 3 && p >= 1) { tx = tipX; ty = cy; }
      if (note.x < 0 || A.reduce) { note.x = tx; note.y = ty; }
      const k = step === 1 || step === 3 ? 1 : Math.min(1, dt * 6);
      note.x = lerp(note.x, tx, k); note.y = lerp(note.y, ty, k);
      const ns = u * 0.95;
      x.fillStyle = '#F7931A'; x.fillRect(note.x - ns / 2, note.y - ns / 2, ns, ns);
      return true;
    },
    /* one row of 24 marks over the proof: '#' for a confirmation seen, '-' for one still to come */
    after(S) {
      if (!marks) return;
      const m = S.m, n = 24, room = Math.floor(S.cols * 0.36);
      const step2 = room >= n * 2 ? 2 : 1;
      const c0 = Math.round(marks.mid / m.w - (n * step2) / 2), r = Math.round(marks.y / m.h);
      const on = [], off = [];
      for (let k = 0; k < n; k++) (k < marks.filled ? on : off).push(c0 + k * step2, r, k < marks.filled ? '#' : '-');
      A.paint(S, [[S.col.base, 0.75, off], [S.col.ink, 1, on]]);
    },
  });

  set(0, false);

  /* the live Bitcoin height, quietly absent if mempool.space does not answer */
  const tip = $('tip'), hv = $('height');
  async function read() {
    if (root.offsetParent === null) return;
    const n = await A.height();
    if (n) { hv.textContent = n.toLocaleString('en-US'); tip.hidden = false; }
  }
  let timer = 0;
  new IntersectionObserver((es) => {
    clearInterval(timer);
    if (es[0].isIntersecting) { read(); timer = setInterval(read, 60000); }
  }).observe(root);
  document.addEventListener('tacit:show', (e) => { if (e.detail && (e.detail.section === 'how' || e.detail.section === '*') && root.offsetParent !== null) read(); });
})();

/* ---- how v9 ---- */
/* How it works v9: a slider moves one note from Bitcoin to Ethereum. Both boxes report what their chain knows, and the
   proof between them is drawn in characters: 24 confirmation blocks fill, then the note crosses. Until the visitor
   touches the slider it moves on its own while the section is on screen (never under reduced motion). */
(() => {
  const root = document.querySelector('#how > .v[data-v="9"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const range = root.querySelector('.h9-range');
  const marks = [...root.querySelectorAll('.h9-marks span')];
  const btc = root.querySelector('[data-side="btc"]'), eth = root.querySelector('[data-side="eth"]');
  const bFld = btc.querySelector('.h9-fld'), eFld = $('e-fld');
  const B = { state: $('b-state'), inn: $('b-in'), fee: $('b-fee') };
  const E = { state: $('e-state'), conf: $('e-conf'), proof: $('e-proof'), empty: $('e-empty'), seal: $('e-seal') };
  const say = $('say');

  const BURN = 0.26, PROVEN = 0.74, HERE = 0.88;
  const SAY = [
    'Your note is on Bitcoin. Its amount is sealed, and only your key can read it.',
    'You burn the note on Bitcoin and pay the fee in BTC alone. The amount stays sealed.',
    'A relay of every Bitcoin header feeds an SP1 program that proves the burn. Ethereum waits for 24 confirmations.',
    'Ethereum checks the proof. Nobody signs anything: no multisig, no federation, no attestor set.',
    'The same commitment is now spendable in the private pool on Ethereum, with your key alone.',
  ];
  let v = 0, phase = -1;
  const put = (el, s) => { if (el.textContent !== s) el.textContent = s; };

  function render(x) {
    v = x;
    range.style.setProperty('--p', (x * 100).toFixed(1) + '%');
    const ph = x < 0.2 ? 0 : x < BURN + 0.02 ? 1 : x < PROVEN ? 2 : x < HERE ? 3 : 4;
    const conf = x < BURN ? 0 : x >= PROVEN ? 24 : Math.floor(((x - BURN) / (PROVEN - BURN)) * 24);
    put(B.state, x < 0.2 ? 'Unspent' : 'Burned');
    put(B.inn, x < 0.2 ? 'A Taproot envelope' : 'Nothing now');
    put(B.fee, x < 0.2 ? 'Nothing yet' : 'BTC only');
    bFld.classList.toggle('gone', x >= 0.2);
    bFld.classList.toggle('priv', x < 0.2);
    put(E.conf, conf + ' of 24');
    put(E.proof, x < BURN ? 'Waiting' : x < PROVEN ? 'Being proven' : 'Accepted');
    const here = x >= HERE;
    put(E.state, here ? 'Spendable' : 'Not here yet');
    E.empty.hidden = here; E.seal.hidden = !here;
    eFld.classList.toggle('priv', here);
    E.proof.classList.toggle('yours', x >= PROVEN && x < HERE);
    btc.classList.toggle('lit', x < 0.2);
    eth.classList.toggle('lit', here);
    marks.forEach((m, i) => m.classList.toggle('on', i === [0, 1, 1, 2, 3][ph]));
    if (ph !== phase) { phase = ph; say.textContent = SAY[ph]; }
    range.setAttribute('aria-valuetext', SAY[ph]);
    if (+range.value !== Math.round(x * 1000)) range.value = Math.round(x * 1000);
    if (A.reduce) scene.draw();
  }

  /* the visitor takes over as soon as they touch it */
  let auto = !A.reduce, hold = 0;
  const take = () => { auto = false; };
  range.addEventListener('pointerdown', take);
  range.addEventListener('keydown', take);
  range.addEventListener('input', () => { take(); render(+range.value / 1000); });

  const ease = (q) => (q < 0 ? 0 : q > 1 ? 1 : q * q * (3 - 2 * q));
  const lerp = (a, b, k) => a + (b - a) * k;
  let lastT = 0;
  const scene = A.art(root.querySelector('.h9-art'), {
    res: 0.5, fps: 24,
    size: (W) => (W > 380 ? 12 : 11),
    draw(S, t) {
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      if (auto) {
        if (hold > 0) hold -= dt;
        else if (v >= 1) { render(0); hold = 1.2; }
        else { const nx = Math.min(1, v + dt / 11); render(nx); if (nx >= 1) hold = 2.5; }
      }
      /* painted glyph by glyph, so each confirmation block reads as one block */
      const c = S.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.cv.width, S.cv.height);
      const cols = S.cols, rows = S.rows, wide = S.W > S.H * 1.4;
      const C = wide ? 12 : 6, Rn = wide ? 2 : 4;
      const bw = Math.max(3, Math.min(8, Math.floor((cols - 2 - (C - 1)) / C)));
      const TW = C * bw + (C - 1), TH = Rn * 2 + (Rn - 1);
      const ox = Math.floor((cols - TW) / 2), lane = Math.max(1, Math.floor((rows - TH - 4) / 2)), oy = lane + 4;
      const conf = v < BURN ? 0 : v >= PROVEN ? 24 : ((v - BURN) / (PROVEN - BURN)) * 24;
      const dim = [], ink = [], sig = [];
      /* the 24 confirmations: filled ones solid, the one being mined flickering, the rest as outlines */
      for (let k = 0; k < 24; k++) {
        const col = wide ? Math.floor(k / Rn) : k % C, row = wide ? Rn - 1 - (k % Rn) : Rn - 1 - Math.floor(k / C);
        const bx = ox + col * (bw + 1), by = oy + row * 3;
        const f = conf - k;
        for (let q = 0; q < bw; q++) {
          if (f >= 1) { ink.push(bx + q, by, '#', bx + q, by + 1, '#'); }
          else if (f > 0) { const g = '%x#*'[(q + Math.floor(t * 8)) % 4]; ink.push(bx + q, by, g, bx + q, by + 1, g); }
          else { const e = q === 0 || q === bw - 1 ? '+' : '-'; dim.push(bx + q, by, e, bx + q, by + 1, e); }
        }
      }
      /* the lane from the Bitcoin box to the Ethereum box, the travelled part drawn brighter */
      const ns = 4;
      let nc;
      const mid = Math.round(cols / 2 - ns / 2);
      if (v < 0.2) nc = Math.round(lerp(0, 2, ease(v / 0.2)));
      else if (v < BURN) nc = Math.round(lerp(2, mid, ease((v - 0.2) / (BURN - 0.2))));
      else if (v < PROVEN) nc = mid;
      else nc = Math.round(lerp(mid, cols - ns, ease((v - PROVEN) / (HERE - PROVEN))));
      for (let q = 0; q < cols; q++) {
        if (q >= nc && q < nc + ns) continue;
        if (q < nc) ink.push(q, lane, '=', q, lane + 1, '=');
        else if (q % 3 !== 2) dim.push(q, lane, '-', q, lane + 1, '-');
      }
      for (let q = 0; q < ns; q++) sig.push(nc + q, lane, '#', nc + q, lane + 1, '#');
      A.paint(S, [[S.col.base, 0.7, dim], [S.col.ink, 0.95, ink], [S.col.sig, 1, sig]]);
      return false;
    },
  });

  render(A.reduce ? 0.5 : 0);
  /* the live Bitcoin height in the Bitcoin box */
  const tip = $('tip'), hv = $('height');
  async function read() {
    if (root.offsetParent === null) return;
    const n = await A.height();
    if (n) { hv.textContent = n.toLocaleString('en-US'); tip.hidden = false; }
  }
  let timer = 0;
  new IntersectionObserver((es) => {
    clearInterval(timer);
    if (es[0].isIntersecting) { read(); timer = setInterval(read, 60000); }
  }).observe(root);
})();

/* ---- verify v1 ---- */
/* Verify, product first: Copy puts an address on the clipboard and says so in place. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="1"]');
  if (!root) return;
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.f1-copy');
    if (!b) return;
    const done = (t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy'; }, 1400); };
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.v).then(() => done('Copied'), () => done('Not copied'));
    else done('Not copied');
  });
})();

/* ---- verify v2 ---- */
(() => {
  const root = document.querySelector('#verify > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* a latent image: the whole window is one family of engraved lines; inside the Tacit mark the same lines are
     shifted and thickened by the tilt, so the ring and its t appear only when the note is tilted */
  const LATENT = `
uniform float uTilt;
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
void main() {
  vec2 p = start(1.);
  vec2 sz = uV, c = sz * .5;
  float s = min(sz.x, sz.y) * .78 / 32.;
  vec2 m = (p - c) / s + 16.;
  float ring = abs(length(m - 16.) - 13.) - 1.6;
  float tee = min(min(seg(m, vec2(17.5, 7.), vec2(13., 22.5)), min(seg(m, vec2(13., 22.5), vec2(14., 24.2)), seg(m, vec2(14., 24.2), vec2(18., 24.)))), seg(m, vec2(10., 11.), vec2(21., 11.))) - 1.6;
  float inR = fill(ring * s), inT = fill(tee * s);
  float tl = abs(uTilt);
  float sp = 9.;
  float shift = (inR + inT) * uTilt * .5;
  float ln = iso(p.y / sp + shift + .03 * sin(p.x * .02 + uT * .2) * 0., vec2(0., 1. / sp), 1.1 + 1.6 * tl * (inR + inT));
  float fade = smoothstep(0., 30., min(min(p.x, sz.x - p.x), min(p.y, sz.y - p.y)));
  vec4 col = DIM(.8 * ln * fade * (1. - inT * tl));
  col = over(col, INK(.95 * ln * inR * tl));
  col = over(col, SIG(ln * inT * tl));
  o = col;
}`;

  const art = root.querySelector('.vf-art');
  if (!art) return;
  let tilt = D2.reduce ? 0.8 : 0, aim = null;
  const plate = D2.plate(art, { frag: LATENT, anim: !D2.reduce, fps: 24, size: (W) => (W < 520 ? 7 : 8), u: { uTilt: tilt }, still: 0, before(p, now) {
    if (D2.reduce) return false;
    const goal = aim === null ? Math.sin(now / 2600) * 0.9 : aim;
    tilt += (goal - tilt) * 0.12;
    p.u.uTilt = tilt;
    return true;
  } });
  if (D2.reduce) return;
  art.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = art.getBoundingClientRect();
    aim = ((e.clientX - r.left) / r.width - 0.5) * 2.2;
    aim = Math.max(-1, Math.min(1, aim));
  });
  art.addEventListener('pointerleave', () => { aim = null; });
  plate.kick();
})();

/* ---- verify v3 ---- */
/* Verify, direction 3: a beam balance. Sealed inputs land on one pan and tip it; sealed outputs land on the other and
   the beam comes level. Nobody reads an amount, everybody sees that the books balance. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const stEl = root.querySelector('[data-v3-st]');
  const ST = ['Inputs placed', 'Outputs placed, level', 'Checked by anyone'];
  let shown = -1;
  D3N.scene({
    key: 'verify', root,
    draw(c) {
      const s = c.s, t = c.t;
      const orbit = -0.35 + smooth(1, 2, s) * 0.5 + (c.reduce ? 0 : Math.sin(t * 0.3) * 0.06);
      c.cam([Math.sin(orbit) * c.fit(2.1, 0.95), 0.9, Math.cos(orbit) * c.fit(2.1, 0.95)], [0, -0.1, 0]);
      const ins = smooth(0, 0.6, c.f), outs = smooth(0.2, 0.9, s);
      const tilt = 0.2 * ins * (1 - outs) + (c.reduce ? 0 : Math.sin(t * 2.2) * 0.012 * (1 - outs * 0.7));
      /* stand */
      c.box(M.of(M.T(0, -1.55, 0), M.S(1.4, 0.14, 0.7)), { a: 0.7, gain: 0.85 });
      c.box(M.of(M.T(0, -0.35, 0), M.S(0.1, 2.3, 0.1)), { a: 0.75 });
      c.box(M.of(M.T(0, 0.85, 0), M.S(0.22, 0.22, 0.22)), { a: 0.9 });
      /* beam */
      const beam = M.of(M.T(0, 0.85, 0.16), M.RZ(tilt));
      c.box(M.mul(beam, M.S(3.1, 0.08, 0.08)), { a: 0.85 });
      for (const side of [-1, 1]) {
        const end = M.apply(beam, side * 1.45, 0, 0);
        const px = end[0], py = end[1] - 1.25;
        c.lines([end[0], end[1], end[2], px - 0.45, py, 0.16, end[0], end[1], end[2], px + 0.45, py, 0.16], { a: 0.45, w: 0.5 });
        c.coin(M.of(M.T(px, py, 0.16), M.RX(-Math.PI / 2), M.S(0.62, 0.62, 0.5)), { front: 'seal', back: 'seal', a: 0.7, gain: 0.8 });
        const n = 2, land = side < 0 ? ins : outs;
        for (let i = 0; i < n; i++) {
          const drop = clamp(land * 1.6 - i * 0.6);
          if (drop <= 0) continue;
          const y = py + 0.1 + i * 0.13 + (1 - smooth(0, 1, drop)) * 1.6;
          c.coin(M.of(M.T(px + (i ? 0.05 : -0.04), y, 0.16), M.RX(-Math.PI / 2 + 0.12), M.RZ(i * 0.9 + side), M.S(0.42)), { front: 'tac', back: 'tac', a: smooth(0, 0.3, drop) });
        }
      }
    },
    after(c, v) {
      if (v.kind !== 'stage' || !stEl) return;
      const k = clamp(Math.round(c.s), 0, 2);
      if (k !== shown) { shown = k; stEl.textContent = ST[k]; }
    },
  });
})();

/* ---- verify v7 ---- */
/* Verify v7: the code window's tabs, line numbers and copy button. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="7"]');
  if (!root) return;
  const files = [...root.querySelectorAll('.z7v-file')];
  const tabs = [...root.querySelectorAll('.z7v-head .box-tabs a')];
  const cap = root.querySelector('[data-role="cap"]');
  const copy = root.querySelector('[data-role="copy"]');
  files.forEach((f) => {
    const code = f.querySelector('code');
    f.dataset.text = code.textContent;
    code.innerHTML = code.innerHTML.split('\n').map((l) => `<span class="ln">${l}</span>`).join('');
  });
  let at = 0;
  function show(i) {
    at = i;
    files.forEach((f, k) => { f.hidden = k !== i; });
    tabs.forEach((a, k) => { k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(k === i)); });
    cap.textContent = files[i].dataset.cap;
    copy.textContent = 'Copy';
  }
  tabs.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); show(k); }));
  copy.addEventListener('click', () => {
    const done = () => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); };
    navigator.clipboard?.writeText(files[at].dataset.text).then(done, () => {});
  });
  show(0);
})();

/* ---- verify v8 ---- */
/* Verify v8: the contract inspector. The switch picks a contract; the field, the rows and the Etherscan link follow,
   and the drawing beside it writes the Tacit mark with that address's own characters, a slow line passing down it
   like a check being read. Copy buttons write the address or the command to the clipboard. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="8"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const btns = [...root.querySelectorAll('.k8-seg button')];
  const kind = $('kind'), hex = $('hex'), scan = $('scan'), rows = $('rows'), copy = $('copy'), copyCmd = $('copy-cmd');
  const NONE = (k) => [k, 'None'];
  const C = [
    { kind: 'ConfidentialPool on Ethereum', hex: '0x000000000Ed1eabD231Be41d93b719056F7febFC', scan: 'address',
      rows: [['Live on Ethereum since', '18 September 2026'], ['Deploy block', '25998736', 1], NONE('Proxy'), NONE('Upgrade path'), NONE('Pause switch'), NONE('Admin key over escrow, exits or payouts')] },
    { kind: 'TAC ERC-20 on Ethereum', hex: '0xA1313eb9f3A445606D9583bcAc3ebeB56a858279', scan: 'token',
      rows: [['Minted by', 'The pool, and only the pool'], ['Supply', '21,000,000, fixed', 1], ['Issued', 'Once, on Bitcoin'], ['Sale or VC', 'None'], ['Recompute the supply', '<a class="link" href="https://tacit.finance/verify.html" rel="noopener">tacit.finance/verify.html</a>']] },
    { kind: 'EVM pool', hex: '0x000000c2A20657CE25f2Ba99737933D031AFBEE9', scan: 'address',
      rows: [['Live on', 'Ethereum, Base and Robinhood Chain'], ['Address', 'The same on each chain'], ['A private transfer', 'About 340k gas'], ['Key ceremony', '176 contributions from 120 keys'], ['Ceremony sealed with', 'Bitcoin block 968,840']] },
    { kind: 'TAC asset id on Bitcoin', hex: '0xf0bbe868af10c6c67652a99709bf32048d1aa7194efe3e9a1ef1bde43f94762b', scan: '',
      rows: [['Genesis block', '948242', 1], ['Issued', '7 May 2026'], ['Supply', '21,000,000, fixed', 1], ['Mint authority', 'Zero'], ['Recompute the supply', '<a class="link" href="https://tacit.finance/verify.html" rel="noopener">tacit.finance/verify.html</a>']] },
  ];
  let at = 0, swapT = -1, prevHex = C[0].hex;

  function show(i) {
    if (i === at && swapT >= 0) return;
    prevHex = C[at].hex; at = i; swapT = 0;
    const c = C[i];
    btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    kind.textContent = c.kind; hex.textContent = c.hex;
    scan.hidden = !c.scan;
    if (c.scan) scan.href = `https://etherscan.io/${c.scan}/${c.hex}`;
    rows.innerHTML = c.rows.map(([dt, dd, n]) => `<div><dt>${dt}</dt><dd${n ? ' class="n"' : ''}>${dd}</dd></div>`).join('');
    copy.textContent = 'Copy';
    if (A.reduce) art.draw();
  }
  btns.forEach((b, k) => b.addEventListener('click', () => show(k)));
  const clip = (btn, text) => {
    navigator.clipboard?.writeText(text).then(() => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy'; }, 1600); }, () => {});
  };
  copy.addEventListener('click', () => clip(copy, C[at].hex));
  copyCmd.addEventListener('click', () => clip(copyCmd, 'node tools/verify-live.mjs'));

  let lastT = 0;
  const art = A.art(root.querySelector('.k8-art'), {
    fps: 20,
    size: (W) => (W > 520 ? 10 : 9),
    draw(S, t) {
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      if (swapT >= 0) swapT += A.reduce ? 9 : dt;
      const c = S.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.cv.width, S.cv.height);
      const { ring, tee } = A.logo(S.cols, S.rows, S.m);
      const cur = C[at].hex.slice(2), old = prevHex.slice(2);
      const scanR = A.reduce ? -9 : ((t / 5) % 1) * (S.rows + 8) - 4;
      const dim = [], ink = [], sig = [], faint = [];
      let i = 0;
      for (let r = 0; r < S.rows; r++) for (let q = 0; q < S.cols; q++) {
        const idx = r * S.cols + q, a = ring[idx], b = tee[idx];
        if (a < 0.3 && b < 0.3) continue;
        /* the new address writes itself in from left to right over half a second */
        const done = swapT < 0 || swapT * 2.2 > q / S.cols;
        const s = done ? cur : old;
        const ch = s[i++ % s.length];
        const near = Math.abs(r - scanR) < 1.5;
        if (b >= 0.3 && b >= a) sig.push(q, r, ch);
        else if (near) ink.push(q, r, ch);
        else (a > 0.6 ? dim : faint).push(q, r, ch);
      }
      A.paint(S, [[S.col.base, 0.5, faint], [S.col.dim, 0.9, dim], [S.col.ink, 1, ink], [S.col.sig, 1, sig]]);
      return false;
    },
  });
  show(0);
})();

/* ---- verify v9 ---- */
/* Verify v9: the visitor's own audit. Each tick prints one band of security tint into the seal beside the list (kept in
   localStorage, nothing leaves the browser); with every line ticked the Tacit mark appears in the tint. The tint drifts
   slowly while the section is on screen. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="9"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const KEY = 'tacit-verify-9';
  const items = [...root.querySelectorAll('.k9-list li')];
  const nEl = root.querySelector('[data-role="n"]'), reset = root.querySelector('[data-role="reset"]');
  const WORD = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  let done = {};
  try { done = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { done = {}; }
  const fill = items.map(() => 0); /* printed share of each band, eased towards 0 or 1 */

  function sync(save) {
    let n = 0;
    items.forEach((li) => {
      const on = !!done[li.dataset.k];
      n += on;
      li.classList.toggle('on', on);
      const b = li.querySelector('.k9-tick');
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? 'Checked' : 'Mark as checked';
    });
    nEl.textContent = WORD[n];
    reset.hidden = n === 0;
    if (save) { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* private mode */ } }
    if (A.reduce) { items.forEach((li, i) => { fill[i] = done[li.dataset.k] ? 1 : 0; }); art.draw(); }
  }
  items.forEach((li) => li.querySelector('.k9-tick').addEventListener('click', () => { done[li.dataset.k] = !done[li.dataset.k]; sync(true); }));
  reset.addEventListener('click', () => { done = {}; sync(true); });
  root.querySelectorAll('.k9-copy').forEach((b) => b.addEventListener('click', () => {
    navigator.clipboard?.writeText(b.dataset.copy).then(() => { b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1400); }, () => {});
  }));

  let lastT = 0, markA = 0;
  const art = A.art(root.querySelector('.k9-art'), {
    fps: 16,
    size: (W) => (W > 300 ? 11 : 8),
    draw(S, t) {
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      const all = items.every((li) => done[li.dataset.k]);
      items.forEach((li, i) => { const g = done[li.dataset.k] ? 1 : 0; fill[i] += (g - fill[i]) * Math.min(1, A.reduce ? 1 : dt * 4); });
      markA += ((all ? 1 : 0) - markA) * Math.min(1, A.reduce ? 1 : dt * 3);
      const c = S.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.cv.width, S.cv.height);
      const { ring, tee } = A.logo(S.cols, S.rows, S.m, 0.7);
      const pad = 2, rows = S.rows - pad * 2, band = rows / items.length;
      const shift = A.reduce ? 0 : Math.floor(t * 1.5);
      const faint = [], tint = [], ink = [], sig = [];
      for (let r = pad; r < S.rows - pad; r++) {
        const bi = Math.min(items.length - 1, Math.floor((r - pad) / band));
        const f = fill[bi];
        for (let q = pad; q < S.cols - pad; q++) {
          const idx = r * S.cols + q;
          /* security tint: two families of diagonals crossing, offset as it drifts */
          const a = (q + r + shift) % 4 === 0, b = (q - r - shift + 4000) % 4 === 0;
          const glyph = a && b ? 'X' : a ? '/' : b ? '\\' : (q + 2 * r) % 7 === 0 ? '-' : '';
          /* the band prints from the left as it fills */
          const printed = (q - pad) / (S.cols - 2 * pad) < f;
          if (markA > 0.05 && (tee[idx] > 0.35 || ring[idx] > 0.35)) {
            const mg = tee[idx] > ring[idx] ? '#' : '%';
            (tee[idx] > ring[idx] ? sig : ink).push(q, r, markA > 0.5 ? mg : glyph || '+');
            continue;
          }
          if (!glyph) continue;
          (printed ? tint : faint).push(q, r, glyph);
        }
      }
      A.paint(S, [[S.col.base, 0.22, faint], [S.col.dim, 0.85, tint], [S.col.ink, 1, ink], [S.col.sig, 1, sig]]);
      return false;
    },
  });
  sync(false);
})();

/* ---- build v1 ---- */
/* Build, product first: the file browser walks through the documents by itself until the visitor picks one. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#build > .v[data-v="1"]');
  if (!D || !root) return;
  const files = [...root.querySelectorAll('.b1-f')];
  const k = (key) => root.querySelector('[data-k="' + key + '"]');
  let user = false, cur = files[0];

  function pick(f) {
    cur = f;
    files.forEach((x) => x.setAttribute('aria-selected', String(x === f)));
    k('path').textContent = f.dataset.path;
    k('t').textContent = f.dataset.t;
    k('d').textContent = f.dataset.d;
    k('go').href = f.dataset.href;
  }

  const scene = D.scene('build', async (c) => {
    if (user || c.reduce) return;
    for (;;) {
      await c.wait(3600);
      pick(files[(files.indexOf(cur) + 1) % files.length]);
    }
  });

  files.forEach((f) => f.addEventListener('click', () => {
    user = true;
    pick(f);
    if (scene) scene.restart();
  }));
})();

/* ---- build v2 ---- */
(() => {
  const root = document.querySelector('#build > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* a cover engraving per paper, Stripe Press fashion: the whitepaper a full rosette, Secret Sats an orange
     medallion under tint, the specification a column of woven bands, the audits a lattice of lenses */
  const COVER = `
uniform float uK;
void main() {
  vec2 p = start(1.);
  vec2 sz = uV, c = sz * .5;
  vec4 col = vec4(0.);
  float R = min(sz.x, sz.y) * .42;
  if (uK < .5) {
    vec2 q = p - c;
    float l = band(q, R * .78, R * .2, 7., 3., uT * .2, 1.1);
    l = max(l, band(q, R * .4, R * .14, 11., 2., -uT * .25, 1.));
    l = max(l, .7 * stroke(length(q) - R, 1.));
    col = over(col, INK(.95 * l));
    col = over(col, SIG(.8 * rose(q, 10., 5., .2, uT * .1, 1.) * fill(length(q) - R * .2)));
  } else if (uK < 1.5) {
    col = DIM(.55 * tint(p, 16., 6., 60., uT * .3, 1.));
    vec2 q = p - c;
    col *= 1. - fill(length(q) - R * .95);
    float l = band(q, R * .66, R * .26, 6., 3., uT * .3, 1.2);
    l = max(l, stroke(length(q) - R * .95, 1.2));
    col = over(col, SIG(l));
  } else if (uK < 2.5) {
    float row = 38.;
    float y = mod(p.y, row) - row * .5, idx = floor(p.y / row);
    float l = wave(vec2(p.x, y), vec2(1., 0.), vec2(0., 1.), row * .36, 70. + idx * 6., 2., uT * .4 + idx, 1.1);
    float mine = step(abs(idx - floor(sz.y / row * .5)), .5);
    col = over(col, mix(INK(.9), SIG(1.), mine) * l);
  } else {
    float l = tint(p - c, 26., 11., 80., uT * .2, 1.2);
    dX = dX.yx; dY = dY.yx;
    l = max(l, .6 * tint((p - c).yx, 40., 9., 100., -uT * .2, 1.));
    dX = dX.yx; dY = dY.yx;
    col = over(col, INK(.85 * l));
    vec2 q = p - c;
    col *= 1. - fill(length(q) - R * .5);
    col = over(col, SIG(stroke(length(q) - R * .5, 1.2)));
    col = over(col, SIG(.9 * band(q, R * .3, R * .12, 8., 2., uT * .3, 1.)));
  }
  float fr = sdBox(p, c, c - 10., 6.);
  col *= fill(fr);
  col = over(col, DIM(.7 * stroke(fr, 1.)));
  o = col;
}`;

  root.querySelectorAll('.bd-art').forEach((el) => {
    const k = +el.dataset.kind;
    const pl = D2.plate(el, { frag: COVER, weight: 1.5, anim: false, fps: 20, size: 7, u: { uK: k }, still: 3 + k * 5, t0: 3 + k * 5 });
    // a cover turns slowly while it is pointed at
    const card = el.closest('.bd-p');
    if (D2.reduce || !card) return;
    card.addEventListener('pointerenter', () => { pl.o.anim = true; pl.kick(); pl.redraw(); });
    card.addEventListener('pointerleave', () => { pl.o.anim = false; });
  });
})();

/* ---- build v3 ---- */
/* Build, direction 3: the note cut open. A plane sweeps across it with the scroll: on one side the struck metal, on the
   other its construction lines, the way the spec describes it. */
(() => {
  const root = document.querySelector('#build > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, smooth } = D3N;
  D3N.scene({
    key: 'build', root,
    draw(c) {
      c.cam([0, 0.25, c.fit(1.15, 0.86)], [0, 0, 0]);
      const cut = lerp(0.75, -0.75, smooth(0.2, 1.8, c.f));
      const yaw = -0.6 + (c.reduce ? 0 : Math.sin(c.t * 0.3) * 0.25);
      const m = M.of(M.RY(yaw), M.RX(0.18), M.RZ(0.1));
      c.coin(m, { clipO: [-1, 0, 0, cut], cut: 0.5 });
      c.wire(m, { a: 0.55, w: 0.5 }, (x0, x1) => Math.max(x0, x1) > cut);
      c.lines([cut, -1.15, 0, cut, 1.15, 0], { a: 0.7, w: 0.6 }, m);
    },
  });
})();

/* ---- build v5 ---- */
/* Build, direction 5: one public read (the farm feed), shown two ways: as the app lists it, and as the API sends it
   (trimmed). Every figure comes from the response or the app's own price read; a failed read shows a quiet word. */
(() => {
  const v = document.querySelector('#build > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const q = (k) => v.querySelector(`[data-bd5="${k}"]`);
  const out = q('json'), meta = q('meta'), list = q('farms');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (n, d) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d });

  /* the two readings, as the app's box tabs */
  const tabs = [...v.querySelectorAll('[data-bd5-tab]')];
  function pick(k) {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.bd5Tab === k)));
    v.querySelectorAll('[data-bd5-view]').forEach((p) => (p.hidden = p.dataset.bd5View !== k));
  }
  tabs.forEach((t) => t.addEventListener('click', () => pick(t.dataset.bd5Tab)));

  function paint(o, ind) {
    const pad = '  '.repeat(ind);
    if (Array.isArray(o)) return '[\n' + o.map((x) => pad + '  ' + paint(x, ind + 1)).join(',\n') + '\n' + pad + ']';
    if (o && typeof o === 'object') return '{\n' + Object.entries(o).map(([k, x]) => `${pad}  <span class="k">"${esc(k)}"</span>: ${paint(x, ind + 1)}`).join(',\n') + '\n' + pad + '}';
    return typeof o === 'string' ? `<span class="s">"${esc(o)}"</span>` : `<span class="s">${esc(o)}</span>`;
  }
  const icon = (k) => `<img src="assets/tokens/${k}.${k === 'spx' ? 'webp' : 'svg'}" alt="">`;
  const set = (k, t) => { const el = q(k); if (el && el.textContent !== t) el.textContent = t; };

  function render() {
    const f = D5.S.farm;
    if (!f) {
      if (D5.bad.farm) {
        ['net', 'count', 'day', 'ends', 'block'].forEach((k) => set(k, 'unavailable'));
        list.innerHTML = '<p class="bd5-wait">The farm feed did not answer just now. It shows here again once it does.</p>';
        out.textContent = 'The farm feed did not answer just now. It shows here again once it does.';
        meta.textContent = 'No answer';
      }
      return;
    }
    const pools = f.pools || [];
    set('net', f.network ? String(f.network) : 'unavailable');
    set('count', String(pools.length));
    const day = pools.reduce((s, p) => s + (Number(p.tacPerDayForPool) || 0), 0);
    set('day', day > 0 ? num(day, 2) + ' TAC' : 'unavailable');
    const end = Number(f.epoch?.periodFinish);
    set('ends', end > 0 ? (end * 1000 > Date.now() ? D5.fmt.short(end - Date.now() / 1000) : 'ended') : 'unavailable');
    set('block', f.block > 0 ? D5.fmt.int(f.block) : 'unavailable');

    const rows = D5.farms() || [];
    list.innerHTML = rows.map((r) => `
      <div class="d5-r bd5-f">
        <span class="d5-ic two">${(r.icons.length ? r.icons : []).map(icon).join('')}</span>
        <span class="d5-n"><b>${esc(r.name)}</b><small>Swap fee ${r.feeBps > 0 ? (r.feeBps / 100).toFixed(2) + '%' : 'unavailable'}</small></span>
        <span class="d5-v"><b>${esc(num(r.day, 2))}</b><span class="d5-u">TAC a day</span>${r.apr != null && isFinite(r.apr) ? `<br><b>${esc(D5.fmt.pct(r.apr))}</b><span class="d5-u">APR</span>` : ''}</span>
      </div>`).join('');

    const trim = {
      network: f.network,
      epoch: f.epoch && { active: f.epoch.active, ratePerDayTac: f.epoch.ratePerDayTac, periodFinish: f.epoch.periodFinish },
      pools: pools.map((p) => ({ pid: p.pid, pair: p.pair, tacPerDayForPool: p.tacPerDayForPool, feeBps: p.feeBps })),
      block: f.block,
      updatedAt: f.updatedAt,
    };
    out.innerHTML = paint(trim, 0);
    const m = D5.S.farmMeta, at = D5.at.farm;
    meta.textContent = (m ? `${m.status}, ${m.ms} ms` : '200') + (at ? ', read at ' + D5.fmt.clock(at) : '');
  }
  D5.on('farm', render);
  D5.on('px', () => { if (D5.S.farm) render(); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if ((d.section === 'build' || d.section === '*') && !v.hidden) D5.need(['farm', 'px']);
  });
})();

/* ---- build v7 ---- */
/* Build v7: each paper drawn as a sheet of characters (a title block, then lines of text as glyph runs, no words),
   brighter under the pointer; the band of names repeats itself so it can run without a seam. */
(() => {
  const root = document.querySelector('#build > .v[data-v="7"]');
  if (!root || !window.Z7) return;

  const row = root.querySelector('.z7b-row');
  if (row && !Z7.reduce) [...row.children].forEach((a) => { const b = a.cloneNode(true); b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1; row.append(b); });

  root.querySelectorAll('.z7b-paper').forEach((paper) => {
    const seed = +paper.dataset.seed || 1;
    let hot = false;
    const rnd = (n) => { const x = Math.sin(seed * 97.13 + n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const a = Z7.art(paper.querySelector('.z7b-sheet'), {
      section: 'build', res: 'cell', still: true,
      size: (W) => (W > 260 ? 10 : 9),
      draw(S) {
        const { cols: C, rows: R, ctx, m, col } = S;
        ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
        const edge = [], head = [], text = [], mark = [];
        const x0 = 2, x1 = C - 3, y0 = 1, y1 = R - 2;
        for (let c = x0; c <= x1; c++) { edge.push(c, y0, c === x0 || c === x1 ? '+' : '-'); edge.push(c, y1, c === x0 || c === x1 ? '+' : '-'); }
        for (let r = y0 + 1; r < y1; r++) { edge.push(x0, r, '|'); edge.push(x1, r, '|'); }
        const L = x0 + 3, Rr = x1 - 3;
        /* the ring and t, small, top left */
        const ring = ['/-\\', '|t|', '\\-/'];
        ring.forEach((s, r) => [...s].forEach((ch, c) => (ch === 't' ? mark : edge).push(L + c, y0 + 2 + r, ch)));
        let r = y0 + 7;
        const tw = Math.floor((Rr - L) * (0.55 + rnd(1) * 0.3));
        for (let c = L; c < L + tw; c++) head.push(c, r, '#');
        r += 1;
        const tw2 = Math.floor(tw * (0.4 + rnd(2) * 0.4));
        for (let c = L; c < L + tw2; c++) head.push(c, r, '#');
        r += 3;
        let n = 3;
        while (r < y1 - 1) {
          const para = 3 + Math.floor(rnd(n++) * 4);
          for (let k = 0; k < para && r < y1 - 1; k++, r++) {
            const end = k === para - 1 ? L + Math.floor((Rr - L) * (0.3 + rnd(n++) * 0.5)) : Rr;
            let c = L;
            while (c < end) {
              const wl = 2 + Math.floor(rnd(n++) * 7);
              for (let q = 0; q < wl && c < end; q++, c++) text.push(c, r, rnd(n + q) > 0.7 ? '=' : '~');
              c++;
            }
          }
          r += 1;
        }
        Z7.paint(ctx, m, [[col.base, hot ? 0.7 : 0.45, edge], [col.ink, hot ? 1 : 0.8, head], [col.base, hot ? 0.85 : 0.5, text], [col.sig, 1, mark]]);
      },
    });
    paper.addEventListener('pointerenter', () => { hot = true; a.draw(); });
    paper.addEventListener('pointerleave', () => { hot = false; a.draw(); });
  });
})();

/* ---- footer v2 ---- */
(() => {
  const root = document.querySelector('#footer > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* the border of a note, edge to edge: two woven bands, an orange rosette every so often like a corner piece */
  const EDGE = `
void main() {
  vec2 p = start(1.);
  vec2 sz = uV;
  float cy = sz.y * .5, a = sz.y * .3;
  vec4 col = vec4(0.);
  float l = wave(vec2(p.x, p.y - cy), vec2(1., 0.), vec2(0., 1.), a, 120., 3., uT * .25, 1.1);
  float step_ = 360., cx = (floor(p.x / step_) + .5) * step_;
  vec2 q = p - vec2(cx, cy);
  float r = sz.y * .44;
  float knock = fill(length(q) - r - 4.);
  col = over(col, DIM(.9 * l * (1. - knock)));
  col = over(col, INK(.7 * stroke(abs(p.y - cy) - a - 6., 1.) * (1. - knock)));
  float m = max(band(q, r * .6, r * .36, 6., 2., uT * .4, 1.1), stroke(length(q) - r, 1.1));
  col = over(col, SIG(m));
  o = col;
}`;
  const band = root.querySelector('.ft-band');
  if (band) D2.plate(band, { frag: EDGE, weight: 1.6, anim: true, fps: 16, size: 7 });
})();

/* ---- footer v3 ---- */
/* Footer, direction 3: the end of the journey. The note spins down on its edge and settles flat, like a coin set down
   on a table, exactly as the page reaches its end. */
(() => {
  const root = document.querySelector('#footer > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const band = root.querySelector('.f3-band canvas');
  D3N.scene({
    key: 'footer', root, band,
    bandState() {
      const left = document.documentElement.scrollHeight - (scrollY + innerHeight);
      const p = clamp(1 - left / (innerHeight * 0.9));
      return { s: p, f: p };
    },
    draw(c) {
      const p = c.s;
      c.cam([0, 1.2, c.fit(1.12, 1)], [0, -0.3, 0]);
      const settle = smooth(0, 1, p);
      const lean = lerp(1.35, 0.02, settle);
      const spin = (c.reduce ? 0 : c.t) * lerp(2.4, 0.15, settle) + p * 9;
      const y = -0.62 + 0.95 * Math.sin(lean) + 0.075 * Math.cos(lean);
      const m = M.of(M.T(0, y, 0),M.RY(spin), M.RX(-Math.PI / 2 + lean), M.S(0.95));
      c.coin(m, { front: 'tac', back: 'curve' });
    },
  });
})();

/* ---- footer v6 ---- */
/* Footer, direction 6: a strip of the projects built with Tacit along the foot of the closing panel (the dark box's band
   is the shared ASCII flow), and under the map the wordmark, set huge in characters and cropped by the page's edge. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#footer > .v[data-v="6"]');
  if (!D || !root) return;
  D.marquee(root);

  D.art(root.querySelector('.f6-word'), (x, W, H, t) => {
    let fs = Math.min(W * 0.4, H * 1.3);
    x.font = `700 ${fs}px "Schibsted Grotesk", sans-serif`;
    x.textBaseline = 'alphabetic';
    if ('letterSpacing' in x) x.letterSpacing = '-0.03em';
    const word = 'tacit';
    let w = x.measureText(word).width;
    if (w > W * 0.96) { fs *= (W * 0.96) / w; x.font = `700 ${fs}px "Schibsted Grotesk", sans-serif`; w = x.measureText(word).width; }
    const y = H + fs * 0.08, x0 = (W - w) / 2;
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(240,240,237,1)'); g.addColorStop(1, 'rgba(240,240,237,.45)');
    x.fillStyle = g;
    x.fillText(word, x0, y);
    /* a band of light crosses the letters slowly, so the glyphs shift density as it passes */
    x.globalCompositeOperation = 'source-atop';
    const bx = ((t * 60) % (W + 600)) - 300;
    const l = x.createLinearGradient(bx - 220, 0, bx + 220, 0);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,.55)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = l; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
  }, { size: 11, k: 2 });
})();
