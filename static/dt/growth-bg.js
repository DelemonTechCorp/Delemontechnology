/* /homenew hero background: "the growth current".
   audience (drifting particles) > channels (4 streams behind the real chips) >
   core (they melt into one glow) > outcomes > one curve rising to the right.
   WebGL2, no libraries: particles and ribbons are placed in vertex shaders, drawn
   into a half-size buffer that keeps a little of the last frame, then coloured. */
(function () {
  /* ------------------------------ SETTINGS ------------------------------ */
  var SETTINGS = {
    particles: 6000,        /* desktop */
    particlesMobile: 1500,
    speed: 1,               /* 0.5 = half speed, 2 = double */
    whiteStrength: 1.2,     /* how dark the streams are in the white theme */
    whiteFlow: 1,           /* extra swell and pace in the white theme; 0 = same as black */
    brightness: 1,          /* all the light */
    smudge: 1,              /* how far the mouse drags the streams; 0 = off */
    trail: 0.86,            /* 0 = no trails, 0.95 = long silky smears */
    leadEvery: [5, 7],      /* seconds between bright "new lead" pulses */
    leadTravel: 3.4,        /* seconds for a lead to cross the whole path */
    colours: {
      night: { bgTop: '#05040A', bgLow: '#120F0A', amber: '#4C1C06', orange: '#DB610C', orange2: '#F58114',
               gold: '#FBB007', light: '#FDCF57', hot: '#EDD5A5', lead: '#25D366', page: '#03040A' },
      day:   { bgTop: '#FAF4E8', bgLow: '#EFDDB8', amber: '#EBC065', orange: '#E39A1E', orange2: '#D2830A',
               gold: '#BD7204', light: '#A05E02', hot: '#7C4701', lead: '#0C8246', page: '#FFFFFF' }
    }
  };
  /* ---------------------------------------------------------------------- */

  var box = document.querySelector('[data-growth-bg]');
  if (!box) return;
  var hero = box.parentNode, canvas = box.querySelector('canvas'), root = document.documentElement;
  var bus = hero.querySelector('.fx-bus');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = window.matchMedia('(pointer: coarse)').matches;
  var mobile = touch || window.innerWidth < 768;

  function fallback() { box.classList.add('gb--none'); canvas.style.display = 'none'; }
  var gl = bus && canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) { fallback(); return; }

  var channels = [].slice.call(bus.querySelectorAll('.fx-bus__side:not(.fx-bus__side--out) .fx-bus__chip'));
  var outcomes = [].slice.call(bus.querySelectorAll('.fx-bus__side--out .fx-bus__chip'));
  var core = bus.querySelector('.fx-bus__core');
  var N = 40; /* samples per stream, evenly spaced along its length */

  /* ------------------------------ shaders ------------------------------- */
  var HEAD = '#version 300 es\nprecision highp float;\n';
  var COMMON = HEAD + [
    'uniform vec2 uPath[' + 4 * N + '];',
    'uniform vec4 uKnot[4];',        /* where each stream meets: channel chip, core, outcome chip, merge */
    'uniform vec2 uRes;',
    'uniform float uClock[4], uBoost[4], uIntro, uTime, uScale;',
    'uniform float uLead, uLeadStream, uFlow;',   /* uFlow: extra swell, white theme */
    'uniform vec4 uTouch[8];',       /* recent pointer drags: position, push */
    'float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }',
    'float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }',
    'vec2 path(int s, float u) {',
    '  float f = clamp(u, 0.0, 1.0) * ' + (N - 1) + '.0; int i = int(min(f, ' + (N - 2) + '.0)); float t = f - float(i); int o = s * ' + N + ';',
    '  vec2 a = uPath[o + max(i - 1, 0)], b = uPath[o + i], c = uPath[o + i + 1], d = uPath[o + min(i + 2, ' + (N - 1) + ')];',
    '  return 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t);',
    '}',
    /* how loose the stream is: tight where it meets things, airy in between */
    'float spread(int s, float u) {',
    '  vec4 k = uKnot[s];',
    '  float w = mix(64.0, 17.0, smoothstep(0.0, k.x, u));',
    '  w = mix(w, 9.0, smoothstep(k.x, k.y, u));',
    '  w = mix(w, 20.0, smoothstep(k.y, k.z, u));',
    '  w = mix(w, 9.0, smoothstep(k.z, k.w, u));',
    '  return mix(w, 48.0, smoothstep(k.w, 1.0, u)) * (uRes.x < 700.0 ? 0.6 : 1.0);',
    '}',
    /* the streams form first, then the last curve draws itself */
    'float drawn(int s, float u) {',
    '  float a = smoothstep(0.25, 1.6, uIntro), b = smoothstep(1.3, 2.5, uIntro);',
    '  float reach = uKnot[s].w * (1.0 - pow(1.0 - a, 3.0)) + (1.0 - uKnot[s].w + 0.08) * (1.0 - pow(1.0 - b, 3.0));',
    '  return 1.0 - smoothstep(reach - 0.08, reach, u);',
    '}',
    'float ends(float u) { return smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.80, 1.0, u)); }',
    /* the new lead: a bright head with a tail; green while behind the outcome chips */
    'vec2 lead(int s, float u) {',
    '  if (uLead < 0.0 || int(uLeadStream) != s) return vec2(0.0);',
    '  float d = uLead - u;',
    '  float v = d > 0.0 ? exp(-d / 0.07) : exp(d / 0.012);',
    '  float green = smoothstep(uKnot[s].z - 0.07, uKnot[s].z - 0.01, u) * (1.0 - smoothstep(uKnot[s].z + 0.07, uKnot[s].z + 0.14, u));',
    '  return vec2(v * (1.0 - green), v * green);',
    '}',
    'vec2 smear(vec2 p) {',
    '  for (int i = 0; i < 8; i++) { vec2 d = p - uTouch[i].xy; p += uTouch[i].zw * exp(-dot(d, d) / 16000.0); }',
    '  return p;',
    '}',
    'vec4 place(vec2 p) { return vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0); }'
  ].join('\n') + '\n';

  var RIBBON_V = COMMON + [
    'uniform int uStream; uniform float uWide, uStrand;',
    'out float vU, vV; flat out int vS;',
    'void main() {',
    '  float u = float(gl_VertexID / 2) / 179.0, v = float(gl_VertexID % 2) * 2.0 - 1.0;',
    '  int s = uStream; vS = s; vU = u; vV = v;',
    '  vec2 t = normalize(path(s, u + 0.006) - path(s, u - 0.006) + vec2(1e-4));',
    '  float wave = (noise(u * 7.0 - uClock[s] * 0.35 + float(s) * 9.0 + uStrand * 4.3) - 0.5) * spread(s, u) * (0.9 + 0.5 * step(0.5, uStrand));',
    '  wave += sin(u * 21.0 - uClock[s] * 0.7 + uStrand * 2.1 + float(s)) * spread(s, u) * 0.32 * step(0.5, uStrand);',
    '  wave += uFlow * spread(s, u) * (0.55 * sin(u * 8.0 - uClock[s] * 0.8 + float(s) * 1.7) + 0.22 * sin(u * 19.0 - uClock[s] * 1.25 + uStrand * 2.0));',
    '  wave *= 1.0 - 0.85 * exp(-pow((u - uKnot[s].x) / 0.05, 2.0)) - 0.85 * exp(-pow((u - uKnot[s].z) / 0.05, 2.0));',
    '  vec2 p = path(s, u) + vec2(-t.y, t.x) * (wave + v * spread(s, u) * uWide);',
    '  gl_Position = place(smear(p));',
    '}'
  ].join('\n');

  var RIBBON_F = HEAD + [
    'uniform float uClock[4], uBoost[4], uCore, uGain;',
    'in float vU, vV; flat in int vS; out vec4 o;'
  ].join('\n') + '\n' + '__DECL__' + [
    'void main() {',
    '  float body = exp(-vV * vV * 3.6);',
    /* folds of silk sliding along the ribbon */
    '  float fold = 0.55 + 0.45 * sin(vV * 7.0 + sin(vU * 17.0 - uClock[vS] * 0.9 + float(vS)) * 2.4 + vU * 11.0);',
    '  vec2 l = leadF(vS, vU);',
    '  float on = drawnF(vS, vU) * endsF(vU) * (1.0 + 0.6 * uBoost[vS]);',
    '  float light = body * (uCore > 0.5 ? 0.3 : 0.11 + 0.17 * fold) * on;',
    '  float hot = uCore > 0.5 ? exp(-vV * vV * 9.0) * (0.08 + 0.34 * fold * fold + 0.5 * uBoost[vS]) * on : 0.0;',
    '  o = vec4(light + l.x * body * 0.9, hot + l.x * body * (uCore > 0.5 ? 0.8 : 0.0), l.y * body * 1.4, 1.0) * uGain;',
    '}'
  ].join('\n');

  var DOT_V = COMMON + [
    'uniform float uAudience;',  /* share of particles that start as audience */
    'uniform int uVertical;',
    'out vec3 vI;',
    'void main() {',
    '  float id = float(gl_VertexID);',
    '  float a = hash(id + 0.13), b = hash(id + 7.7), c = hash(id + 31.1), d = hash(id + 57.9);',
    '  int s = gl_VertexID % 4;',
    '  vec2 p; float light = 0.0, green = 0.0, size = 2.0 + 3.6 * d * d;',
    '  if (a < uAudience) {',
    /* people browsing around the edges, a few at a time drawn into a stream */
    '    float life = fract(b + uTime * (0.022 + 0.02 * c));',
    '    vec2 home;',
    '    if (uVertical == 1) home = c < 0.5 ? vec2((c < 0.25 ? 0.02 : 0.98) * uRes.x + (d - 0.5) * 50.0, uPath[0].y - 120.0 + b * 520.0) : vec2(d * uRes.x, uPath[0].y - 110.0 + hash(id) * 80.0);',
    '    else home = c < 0.62 ? vec2(pow(hash(id + 3.0), 1.7) * 0.16 * uRes.x, uRes.y * (0.22 + 0.74 * d))',
    '              : c < 0.82 ? vec2(uRes.x * (1.0 - pow(hash(id + 3.0), 1.7) * 0.12), uRes.y * (0.25 + 0.7 * d))',
    '                         : vec2(d * uRes.x, uRes.y * (0.86 + 0.12 * hash(id + 3.0)));',
    '    home += 26.0 * vec2(sin(uTime * 0.11 * (0.5 + c) + b * 6.28), cos(uTime * 0.09 * (0.5 + d) + c * 6.28));',
    '    float pull = c < 0.62 ? smoothstep(0.45, 1.0, life) : 0.0;',
    '    p = mix(home, path(s, 0.07), pull * pull);',
    '    light = (0.22 + 0.5 * d) * smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.86, 1.0, life));',
    '  } else {',
    '    float u = fract(b + uClock[s] * (0.032 + 0.016 * c));',
    '    vec2 t = normalize(path(s, u + 0.006) - path(s, u - 0.006) + vec2(1e-4));',
    '    float off = (c + d - 1.0) * spread(s, u) * 1.5 + (noise(u * 24.0 + id) - 0.5) * 10.0;',
    '    off += uFlow * spread(s, u) * 0.55 * sin(u * 8.0 - uClock[s] * 0.8 + float(s) * 1.7) * (1.0 - exp(-pow((u - uKnot[s].x) / 0.05, 2.0))) * (1.0 - exp(-pow((u - uKnot[s].z) / 0.05, 2.0)));',
    '    p = path(s, u) + vec2(-t.y, t.x) * off;',
    '    vec2 l = lead(s, u);',
    '    float on = drawn(s, u) * ends(u);',
    '    light = (0.12 + 0.55 * d * d) * on * (1.0 + 0.7 * uBoost[s]) + l.x * 1.1;',
    '    green = l.y * 1.6;',
    '    size *= 1.0 + l.x + l.y;',
    '  }',
    '  light *= smoothstep(0.0, 0.6, uIntro);',
    '  vI = vec3(light, light * step(0.93, d) * 0.6, green);',
    '  gl_Position = place(smear(p));',
    '  gl_PointSize = size * uScale;',
    '}'
  ].join('\n');

  var DOT_F = HEAD + 'uniform float uGain; in vec3 vI; out vec4 o; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; o = vec4(vI * exp(-r * r * 3.5) * uGain, 1.0); }';
  var QUAD_V = HEAD + 'out vec2 uv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';

  /* keep a little of the last frame, smeared */
  var FADE_F = HEAD + [
    'uniform sampler2D uPrev; uniform vec2 uTexel; uniform float uKeep; in vec2 uv; out vec4 o;',
    'void main() {',
    '  vec3 c = texture(uPrev, uv).rgb * 0.36;',
    '  c += (texture(uPrev, uv + uTexel * vec2(1.6, 0.4)).rgb + texture(uPrev, uv - uTexel * vec2(1.6, 0.4)).rgb) * 0.16;',
    '  c += (texture(uPrev, uv + uTexel * vec2(-0.4, 1.6)).rgb + texture(uPrev, uv - uTexel * vec2(-0.4, 1.6)).rgb) * 0.16;',
    '  o = vec4(max(c * uKeep - 0.0015, 0.0), 1.0);',
    '}'
  ].join('\n');

  var SHOW_F = HEAD + [
    'uniform sampler2D uLight; uniform vec2 uRes, uTexel, uCorePos, uCoreSize;',
    'uniform float uDay, uTime, uSoft, uCalm, uCoreGlow, uCoreLead, uGain;',
    'uniform vec3 uNight[10], uDayC[10];',
    'in vec2 uv; out vec4 o;',
    'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'vec3 pal(int i) { return mix(uNight[i], uDayC[i], uDay); }',
    'void main() {',
    '  vec2 p = vec2(uv.x * uRes.x, (1.0 - uv.y) * uRes.y);',
    '  float blur = 1.0 + 5.0 * uSoft;',
    '  vec3 s = texture(uLight, uv).rgb * 0.4;',
    '  s += (texture(uLight, uv + uTexel * blur * vec2(1.0, 0.5)).rgb + texture(uLight, uv - uTexel * blur * vec2(1.0, 0.5)).rgb',
    '      + texture(uLight, uv + uTexel * blur * vec2(-0.5, 1.0)).rgb + texture(uLight, uv - uTexel * blur * vec2(-0.5, 1.0)).rgb) * 0.15;',
    /* the melting core, and a wide soft bloom so nothing has an outline */
    '  vec2 g = (p - uCorePos) / uCoreSize;',
    '  float glow = (exp(-dot(g, g)) * 0.55 + exp(-dot(g, g) * 7.0) * 0.45) * uCoreGlow * (0.9 + 0.1 * sin(uTime * 0.6));',
    '  float light = s.r + glow * (0.8 + 0.6 * uCoreLead);',
    '  float hot = s.g + glow * glow * 0.35;',
    /* calm behind the headline and buttons */
    '  vec2 z = (p - vec2(uRes.x * 0.5, uCalm * 0.6)) / vec2(max(uRes.x * 0.37, 300.0), uCalm * 0.55);',
    '  float quiet = mix(0.12, 1.0, smoothstep(0.6, 1.25, length(z))) * smoothstep(20.0, 150.0, p.y);',
    '  float side = smoothstep(0.0, uRes.x * 0.06, p.x) * (1.0 - smoothstep(uRes.x * 0.93, uRes.x, p.x));',
    '  float k = quiet * side * uGain * (1.0 - 0.7 * uSoft);',
    '  light *= k; hot *= k; float green = s.b * k;',
    '  vec3 col = mix(pal(0), pal(1), smoothstep(uRes.y * 0.2, uRes.y * 0.85, p.y));',
    '  col = mix(pal(9), col, smoothstep(0.0, 140.0, p.y) * side * 0.999 + 0.001);',
    '  vec3 tone = mix(pal(2), pal(3), smoothstep(0.05, 0.35, light));',
    '  tone = mix(tone, pal(4), smoothstep(0.3, 0.55, light));',
    '  tone = mix(tone, pal(5), smoothstep(0.5, 0.85, light));',
    '  tone = mix(tone, pal(6), smoothstep(0.85, 1.4, light));',
    '  col = mix(col, tone, (1.0 - exp(-light * mix(1.7, 2.1, uDay))) * mix(1.0, 0.97, uDay));',
    '  col = mix(col, pal(7), clamp(hot * 0.9 - 0.08, 0.0, 1.0));',
    '  col = mix(col, pal(8), 1.0 - exp(-green * 2.2));',
    '  float a = 1.0 - smoothstep(uRes.y - max(170.0, uRes.y * 0.17), uRes.y - 3.0, p.y);',
    '  float grain = hash(gl_FragCoord.xy + fract(uTime * 7.0) * 61.0) - 0.5;',
    '  col = clamp(col + grain * mix(2.6, 1.6, uDay) / 255.0, 0.0, 1.0);',
    '  o = vec4(col * a, a);',
    '}'
  ].join('\n');

  /* the ribbon fragment shader reuses the vertex helpers for draw-in and lead */
  RIBBON_F = RIBBON_F.replace('__DECL__', [
    'uniform vec4 uKnot[4]; uniform float uIntro, uLead, uLeadStream;',
    'float drawnF(int s, float u) { float a = smoothstep(0.25, 1.6, uIntro), b = smoothstep(1.3, 2.5, uIntro); float reach = uKnot[s].w * (1.0 - pow(1.0 - a, 3.0)) + (1.0 - uKnot[s].w + 0.08) * (1.0 - pow(1.0 - b, 3.0)); return 1.0 - smoothstep(reach - 0.08, reach, u); }',
    'float endsF(float u) { return smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.80, 1.0, u)); }',
    'vec2 leadF(int s, float u) { if (uLead < 0.0 || int(uLeadStream) != s) return vec2(0.0); float d = uLead - u; float v = d > 0.0 ? exp(-d / 0.07) : exp(d / 0.012); float green = smoothstep(uKnot[s].z - 0.07, uKnot[s].z - 0.01, u) * (1.0 - smoothstep(uKnot[s].z + 0.07, uKnot[s].z + 0.14, u)); return vec2(v * (1.0 - green), v * green); }'
  ].join('\n') + '\n');

  function program(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (src) {
      var sh = gl.createShader(src[0]);
      gl.shaderSource(sh, src[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn('growth-bg: ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('growth-bg: ' + gl.getProgramInfoLog(p)); return null; }
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p: p, u: u };
  }
  var ribbon = program(RIBBON_V, RIBBON_F), dots = program(DOT_V, DOT_F), fade = program(QUAD_V, FADE_F), show = program(QUAD_V, SHOW_F);
  if (!ribbon || !dots || !fade || !show) { fallback(); return; }

  /* ------------------------------ buffers ------------------------------- */
  var floats = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  var buf = null, BW = 0, BH = 0;
  function buffer() {
    var tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, floats ? gl.RGBA16F : gl.RGBA8, BW, BH, 0, gl.RGBA, floats ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex: tex, fb: fb };
  }

  /* ------------------------------ layout -------------------------------- */
  var W = 0, H = 0, calm = 0, vertical = false;
  var path = new Float32Array(4 * N * 2), knot = new Float32Array(16);
  var coreAt = [0, 0], coreSize = [150, 80];
  var quality = 1;

  function centre(el, h) {
    var r = el.getBoundingClientRect();
    return [r.left - h.left + r.width / 2, r.top - h.top + r.height / 2, r.width, r.height];
  }

  /* A smooth curve through the given points, resampled evenly; returns where
     the listed points fall along it (0..1) */
  function trace(s, pts) {
    var fine = [], len = [0], at = [], i, j;
    for (i = 0; i < pts.length - 1; i++) {
      var a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, pts.length - 1)];
      at.push(fine.length);
      for (j = 0; j < 24; j++) {
        var t = j / 24, t2 = t * t, t3 = t2 * t, q = [0, 1].map(function (k) {
          /* softened tangents so the curve does not overshoot between close chips */
          var m1 = (c[k] - a[k]) * 0.36, m2 = (d[k] - b[k]) * 0.36;
          return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m2;
        });
        fine.push(q);
      }
    }
    at.push(fine.length); fine.push(pts[pts.length - 1]);
    for (i = 1; i < fine.length; i++) len.push(len[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
    var total = len[len.length - 1];
    for (i = 0, j = 0; i < N; i++) {
      var want = total * i / (N - 1);
      while (j < fine.length - 2 && len[j + 1] < want) j++;
      var f = (want - len[j]) / Math.max(len[j + 1] - len[j], 1e-4);
      path[(s * N + i) * 2] = fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f;
      path[(s * N + i) * 2 + 1] = fine[j][1] + (fine[j + 1][1] - fine[j][1]) * f;
    }
    return at.map(function (n) { return len[n] / total; });
  }

  function layout() {
    var h = hero.getBoundingClientRect();
    W = hero.clientWidth; H = hero.clientHeight;
    var inP = channels.map(function (el) { return centre(el, h); }), outP = outcomes.map(function (el) { return centre(el, h); });
    var ctas = hero.querySelector('.dt-hero__ctas');
    calm = ctas ? ctas.getBoundingClientRect().bottom - h.top : H * 0.55;
    var inBottom = Math.max.apply(null, inP.map(function (c) { return c[1]; }));
    var outTop = Math.min.apply(null, outP.map(function (c) { return c[1]; }));
    var outBottom = Math.max.apply(null, outP.map(function (c) { return c[1]; }));
    vertical = outTop > inBottom + 24; /* outcomes sit under channels: flow downwards */
    var shown = core && core.getBoundingClientRect().width;
    coreAt = shown ? centre(core, h).slice(0, 2) : [W / 2, (inBottom + outTop) / 2];
    coreSize = vertical ? [Math.min(W * 0.34, 190), 46] : [170, 86];

    var i, pts, at, spreadY = [-118, -46, 48, 128];
    for (i = 0; i < 4; i++) {
      var a = inP[i], b = outP[i], off = (i - 1.5);
      if (!vertical) {
        var y = a[1], merge = [Math.min(W * 0.9, Math.max.apply(null, outP.map(function (c) { return c[0] + c[2] / 2; })) + 60), outP[3][1] + 6];
        var lift = Math.min(H * 0.34, 300);
        pts = [[-60, y + spreadY[i]], [a[0] * 0.42, y + spreadY[i] * 0.8], [a[0], a[1]], [coreAt[0], coreAt[1] + off * 3],
          [b[0], b[1]], [merge[0], merge[1] + off * 5], [merge[0] + (W - merge[0]) * 0.6, merge[1] - lift * 0.36 + off * 9], [W + 30, merge[1] - lift + off * 16]];
        at = trace(i, pts);
        knot.set([at[2], at[3], at[4], at[5]], i * 4);
      } else {
        var top = inP[0][1], low = outBottom + 74;
        var edge = [-30, W * 0.2, W * 0.8, W + 30][a[0] < W / 2 ? (i % 2 ? 1 : 0) : (i % 2 ? 3 : 2)];
        pts = [[edge, top - 150 + (i % 2) * 44], [a[0], a[1] - 46], [a[0], a[1]], [coreAt[0] + off * 4, coreAt[1]],
          [b[0], b[1]], [W * 0.46 + off * 5, low], [W * 0.76, low - 6 + off * 8], [W + 30, low - 84 + off * 16]];
        at = trace(i, pts);
        knot.set([at[2], at[3], at[4], at[5]], i * 4);
      }
    }

    var dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5) * quality;
    var cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr));
    if (cw !== canvas.width || ch !== canvas.height || !buf) {
      canvas.width = cw; canvas.height = ch;
      BW = Math.max(1, cw >> 1); BH = Math.max(1, ch >> 1);
      if (buf) buf.forEach(function (x) { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fb); });
      buf = [buffer(), buffer()];
    }
  }

  /* ------------------------------ state --------------------------------- */
  var raf = 0, last = 0, time = 0, visible = true, slow = 0, frames = 0;
  var day = 0, dayTo = 0, soft = 0;
  var clock = new Float32Array([0, 3, 7, 11]), boost = new Float32Array(4), want = [0, 0, 0, 0];
  var touches = [], touchData = new Float32Array(32), mouse = null;
  var leadStart = 0, leadStream = 0, nextLead = 3.2, litAt = [];

  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16) / 255; }); }
  function paletteOf(c) {
    return [c.bgTop, c.bgLow, c.amber, c.orange, c.orange2, c.gold, c.light, c.hot, c.lead, c.page].reduce(function (all, x) { return all.concat(hex(x)); }, []);
  }
  var night = new Float32Array(paletteOf(SETTINGS.colours.night)), dayPal = new Float32Array(paletteOf(SETTINGS.colours.day));

  function light(el) {
    el.classList.add('gb-lit');
    clearTimeout(el.gbT);
    el.gbT = setTimeout(function () { el.classList.remove('gb-lit'); }, 600);
  }

  function shared(u) {
    gl.uniform2fv(u.uPath, path); gl.uniform4fv(u.uKnot, knot); gl.uniform1f(u.uFlow, day * SETTINGS.whiteFlow);
  }

  function step(dt, settle) {
    time += dt * SETTINGS.speed;
    var i;
    for (i = 0; i < 4; i++) {
      boost[i] += (want[i] - boost[i]) * Math.min(dt * 4, 1);
      clock[i] += dt * SETTINGS.speed * (1 + 0.9 * boost[i]) * (1 + 0.45 * day * SETTINGS.whiteFlow);
    }
    day = settle ? dayTo : day + (dayTo - day) * Math.min(dt * 6, 1);

    /* the new lead, and the chips it passes behind */
    var head = -1;
    if (!settle && time > nextLead) {
      leadStart = time; leadStream = (leadStream + 1 + Math.floor(Math.random() * 3)) % 4;
      nextLead = time + SETTINGS.leadEvery[0] + Math.random() * (SETTINGS.leadEvery[1] - SETTINGS.leadEvery[0]);
      litAt = [];
    }
    var run = (time - leadStart) / SETTINGS.leadTravel;
    var coreLead = 0;
    if (leadStart && run < 1.15) {
      head = run;
      var k = leadStream * 4;
      if (head >= knot[k] && !litAt[0]) { litAt[0] = 1; light(channels[leadStream]); }
      if (head >= knot[k + 2] && !litAt[1]) { litAt[1] = 1; light(outcomes[leadStream]); }
      coreLead = Math.exp(-Math.pow((head - knot[k + 1]) / 0.07, 2));
    }

    /* pointer drags fade out over about two seconds */
    if (mouse && !touch && SETTINGS.smudge) {
      var vx = mouse[0] - mouse[2], vy = mouse[1] - mouse[3], speed = Math.hypot(vx, vy);
      if (speed > 3) {
        var cap = Math.min(speed, 40) / speed * 0.5 * SETTINGS.smudge;
        touches.unshift({ x: mouse[0], y: mouse[1], dx: vx * cap, dy: vy * cap, age: 0 });
        mouse[2] = mouse[0]; mouse[3] = mouse[1];
        if (touches.length > 8) touches.pop();
      }
    }
    for (i = 0; i < 8; i++) {
      var t = touches[i];
      if (t) { t.age += dt; var f = Math.exp(-t.age * 2) * Math.min(t.age * 6, 1); touchData.set([t.x, t.y, t.dx * f, t.dy * f], i * 4); }
      else touchData.set([0, 0, 0, 0], i * 4);
    }

    var keep = Math.pow(SETTINGS.trail, dt * 60), gain = 1 - keep;
    var intro = still ? 3 : time / SETTINGS.speed;
    var scale = BW / W;

    /* 1. last frame, faded and smeared */
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf[1].fb);
    gl.viewport(0, 0, BW, BH);
    gl.disable(gl.BLEND);
    gl.useProgram(fade.p);
    gl.bindTexture(gl.TEXTURE_2D, buf[0].tex);
    gl.uniform2f(fade.u.uTexel, 1 / BW, 1 / BH);
    gl.uniform1f(fade.u.uKeep, keep);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    /* 2. add ribbons and particles */
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(ribbon.p);
    var u = ribbon.u;
    shared(u);
    gl.uniform2f(u.uRes, W, H); gl.uniform1fv(u.uClock, clock); gl.uniform1fv(u.uBoost, boost);
    gl.uniform1f(u.uIntro, intro); gl.uniform1f(u.uLead, head); gl.uniform1f(u.uLeadStream, leadStream);
    gl.uniform4fv(u.uTouch, touchData); gl.uniform1f(u.uGain, gain);
    for (i = 0; i < 4; i++) {
      gl.uniform1i(u.uStream, i);
      gl.uniform1f(u.uWide, 1.9); gl.uniform1f(u.uCore, 0); gl.uniform1f(u.uStrand, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 360);
      gl.uniform1f(u.uCore, 1);
      for (var j = 0; j < 3; j++) { gl.uniform1f(u.uWide, j ? 0.11 : 0.24); gl.uniform1f(u.uStrand, j); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 360); }
    }
    gl.useProgram(dots.p);
    u = dots.u;
    shared(u);
    gl.uniform2f(u.uRes, W, H); gl.uniform1fv(u.uClock, clock); gl.uniform1fv(u.uBoost, boost);
    gl.uniform1f(u.uIntro, intro); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uScale, scale);
    gl.uniform1f(u.uLead, head); gl.uniform1f(u.uLeadStream, leadStream);
    gl.uniform4fv(u.uTouch, touchData); gl.uniform1f(u.uGain, Math.max(gain * 2.4, 0.62)); /* particles move, so they need more than the still ribbons */
    gl.uniform1f(u.uAudience, 0.34); gl.uniform1i(u.uVertical, vertical ? 1 : 0);
    gl.drawArrays(gl.POINTS, 0, Math.round((mobile ? SETTINGS.particlesMobile : SETTINGS.particles) * Math.min(1, quality * quality)));
    buf.reverse();
    return { coreLead: coreLead, intro: intro };
  }

  function paint(s) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(show.p);
    var u = show.u;
    gl.bindTexture(gl.TEXTURE_2D, buf[0].tex);
    gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uTexel, 1 / BW, 1 / BH);
    gl.uniform2f(u.uCorePos, coreAt[0], coreAt[1]); gl.uniform2f(u.uCoreSize, coreSize[0], coreSize[1]);
    gl.uniform1f(u.uDay, day); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uSoft, soft); gl.uniform1f(u.uCalm, calm);
    gl.uniform1f(u.uCoreGlow, Math.min(1, Math.max(0, (s.intro - 0.9) / 1.2))); gl.uniform1f(u.uCoreLead, s.coreLead);
    gl.uniform1f(u.uGain, SETTINGS.brightness * (vertical ? 0.74 : 1) * (1 + (SETTINGS.whiteStrength - 1) * day)); /* stacked: streams overlap more */
    gl.uniform3fv(u.uNight, night); gl.uniform3fv(u.uDayC, dayPal);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    var ms = Math.min(now - last, 66); last = now;
    /* if frames stay slow, draw fewer pixels and particles */
    if (time > 3 && quality > 0.55) {
      slow += ms; frames++;
      if (frames === 90) { if (slow / frames > 22) { quality = Math.max(0.55, quality * 0.82); layout(); } slow = frames = 0; }
    }
    paint(step(ms / 1000));
  }
  function play() {
    cancelAnimationFrame(raf); raf = 0;
    if (!visible || document.hidden) return;
    last = performance.now(); slow = frames = 0;
    if (!still) { raf = requestAnimationFrame(frame); return; }
    /* one still picture: run the trails for a moment, then stop */
    var s; time = 8;
    for (var i = 0; i < 40; i++) s = step(0.033, true);
    paint(s);
  }
  function refit() { layout(); if (still || !raf) play(); }
  function scrolled() {
    var r = hero.getBoundingClientRect();
    soft = still ? 0 : Math.max(0, Math.min(1, -r.top / Math.max(1, r.height * 0.8)));
    document.body.classList.toggle('gb-on', r.bottom > window.innerHeight * 0.45);
  }

  dayTo = day = root.getAttribute('data-dt-theme') === 'light' ? 1 : 0;
  layout(); scrolled(); play();

  if (window.ResizeObserver) { var ro = new ResizeObserver(refit); ro.observe(hero); ro.observe(bus); }
  else window.addEventListener('resize', refit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
  window.addEventListener('load', function () { setTimeout(refit, 300); setTimeout(refit, 1800); });
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; play(); }).observe(hero);
  document.addEventListener('visibilitychange', play);
  window.addEventListener('scroll', scrolled, { passive: true });
  new MutationObserver(function () {
    dayTo = root.getAttribute('data-dt-theme') === 'light' ? 1 : 0;
    if (still) play();
  }).observe(root, { attributes: true, attributeFilter: ['data-dt-theme'] });
  channels.forEach(function (chip, i) {
    function on() { want[i] = 1; }
    function off() { want[i] = 0; }
    chip.addEventListener('pointerenter', on); chip.addEventListener('pointerleave', off);
    chip.addEventListener('focusin', on); chip.addEventListener('focusout', off);
  });
  if (!still && !touch) hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (!mouse) mouse = [x, y, x, y]; else { mouse[0] = x; mouse[1] = y; }
  }, { passive: true });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); visible = false; fallback(); });
})();
