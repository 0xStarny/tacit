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
