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
