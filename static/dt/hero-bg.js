/* Home hero background: "liquid gold desert at sunrise".
   Soft dunes of flowing gold light over a breathing sunrise, drawn entirely in a
   fragment shader. The mouse drags the light like wet paint (a small ping-pong
   buffer of pointer velocity). One canvas, no libraries, no images.

   data-loop="10" on the holder gives a seamless 10 s loop with a locked camera:
   nothing drifts, everything circles back, and mouse and scroll are ignored. */
(function () {
  var box = document.querySelector('[data-hero-bg]');
  if (!box) return;
  var hero = box.parentNode;
  var canvas = box.querySelector('canvas');
  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  var loop = parseFloat(box.getAttribute('data-loop')) || 0; /* seconds; 0 = free running */

  function fallback() { box.classList.add('hb--none'); canvas.style.display = 'none'; }
  var gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) { fallback(); return; }

  var VERT = 'attribute vec2 a; varying vec2 uv; void main() { uv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }';
  var NOISE = [
    'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
    '}',
    'float fbm(vec2 p) { return 0.57 * noise(p) + 0.29 * noise(p * 2.03 + 17.1) + 0.14 * noise(p * 4.11 + 41.7); }'
  ].join('\n');

  /* Smudge buffer: red/green hold velocity (128/255 = at rest) */
  var SIM = [
    'precision mediump float;',
    'uniform sampler2D prev;',
    'uniform vec2 point, force, size, texel;',
    'uniform float fade;',
    'varying vec2 uv;',
    'const float REST = 128.0 / 255.0;',
    'void main() {',
    '  vec2 here = texture2D(prev, uv).rg - REST;',
    '  vec2 from = uv - here * 0.035;', /* the smear carries itself a little */
    '  vec2 v = (texture2D(prev, from).rg * 4.0 + texture2D(prev, from + vec2(texel.x, 0.0)).rg + texture2D(prev, from - vec2(texel.x, 0.0)).rg',
    '         + texture2D(prev, from + vec2(0.0, texel.y)).rg + texture2D(prev, from - vec2(0.0, texel.y)).rg) / 8.0 - REST;',
    '  v *= pow(0.962, fade);',
    '  v -= sign(v) * min(abs(v), vec2(0.6 / 255.0));', /* 8-bit values would otherwise never quite heal */
    '  vec2 d = (uv - point) * size;',
    '  v += force * exp(-dot(d, d) / (110.0 * 110.0));',
    '  gl_FragColor = vec4(clamp(v, -0.5, 0.49) + REST, 0.0, 1.0);',
    '}'
  ].join('\n');

  var MAIN = [
    'precision highp float;',
    'uniform sampler2D smudge;',
    'uniform vec2 res;',       /* hero size in CSS px */
    'uniform float px, t, rise, sink, light, calm, layers, dust, loop;',
    'varying vec2 uv;',
    NOISE,
    'vec3 pick(vec3 night, vec3 day) { return mix(night, day, light); }',
    /* movement through the noise: a straight drift, or a circle that closes after one loop */
    'float turn() { return 6.2831853 * t / max(loop, 1.0); }',
    'vec2 flow(vec2 drift, float radius, float phase) { return loop > 0.0 ? radius * vec2(cos(turn() + phase), sin(turn() + phase)) : drift * t; }',
    'void main() {',
    '  vec2 p = vec2(uv.x * res.x, (1.0 - uv.y) * res.y);', /* CSS px from the top */
    '  vec2 drag = texture2D(smudge, uv).rg - 128.0 / 255.0;',
    '  vec2 q = p - vec2(drag.x, -drag.y) * 150.0;',
    '  float D = max(res.y - calm, 240.0);',        /* room below the buttons */
    '  float X = q.x / 700.0;',

    /* quiet night (or ivory) sky with a faint warm haze */
    '  float low = smoothstep(res.y * 0.15, res.y * 0.85, p.y);',
    '  vec3 col = mix(pick(vec3(0.020, 0.016, 0.039), vec3(0.996, 0.982, 0.952)), pick(vec3(0.071, 0.059, 0.039), vec3(0.982, 0.895, 0.705)), low);',
    '  float haze = fbm(vec2(X * 1.3, q.y / 420.0) + flow(vec2(-0.012, 0.006), 0.10, 0.0));',
    '  col = mix(col, pick(vec3(0.298, 0.110, 0.024), vec3(0.990, 0.845, 0.560)), smoothstep(0.42, 0.95, haze) * pick(vec3(0.20), vec3(0.22)).x);',

    /* sunrise behind the dunes, breathing gently */
    '  float breathe = 0.92 + 0.08 * sin(loop > 0.0 ? turn() : t * 0.55);',
    '  vec2 s = (q - vec2(res.x * 0.5, calm + D * (0.30 + (1.0 - rise) * 0.5 + sink * 0.3))) / vec2(max(res.x * 0.30, 330.0), D * 0.36);',
    '  float sun = exp(-dot(s, s)) * breathe * rise;',
    '  col = mix(col, pick(vec3(0.859, 0.380, 0.047), vec3(0.985, 0.620, 0.080)), clamp(sun * pick(vec3(0.85), vec3(0.90)).x, 0.0, 1.0));',
    '  col = mix(col, pick(vec3(0.984, 0.690, 0.027), vec3(1.0, 0.780, 0.300)), sun * sun * 0.6);',

    /* dunes, far to near */
    '  for (int i = 0; i < 3; i++) {',
    '    if (float(i) >= layers) break;',
    '    float k = float(i), seed = k * 7.31 + 2.0;',
    '    float speed = 0.034 + k * 0.013;',     /* one swell passes in about 20 to 30 s */
    '    float warp = fbm(vec2(X * 0.9 + seed, q.y / 300.0) + flow(vec2(-speed * 0.5, 0.01), 0.09, k));',
    '    float x = X + (warp - 0.5) * 0.55;',
    '    float swell = fbm(vec2(x * 1.25 + seed, seed) + flow(vec2(-speed, 0.011), 0.15 + 0.03 * k, k * 2.1)) - 0.5;',
    '    float base = calm + D * ((layers < 2.5 ? 0.11 : 0.24) + k * 0.21) + (1.0 - rise) * D * (0.7 + k * 0.2) + sink * D * (0.22 + k * 0.08);',
    '    float crest = base + D * (swell * (0.42 + 0.04 * light) + 0.045 * sin(x * 2.4 + seed + (loop > 0.0 ? turn() : t * (0.10 + 0.03 * k))));',
    '    float d = q.y - crest;',
    '    float melt = 46.0 - k * 13.0;',
    '    float body = smoothstep(-melt, melt * 0.8, d);',
    /* silk folds that follow the crest line */
    '    float silk = fbm(vec2(x * 1.7 + warp * 1.4 + d / 520.0, d / (58.0 + 20.0 * k) - warp * 2.6) + flow(vec2(-speed * 0.6, 0.022), 0.22, k + 1.0));',
    '    float fold = smoothstep(0.30, 0.78, silk);',
    '    float lit = exp(-max(d, 0.0) / (D * (0.13 + 0.03 * k)));',
    '    vec3 shade = pick(mix(vec3(0.030, 0.018, 0.035), vec3(0.298, 0.110, 0.024), fold), mix(vec3(0.972, 0.832, 0.545), vec3(0.840, 0.530, 0.120), fold));',
    '    vec3 warm = pick(mix(vec3(0.859, 0.380, 0.047), vec3(0.961, 0.506, 0.078), fold), mix(vec3(0.945, 0.590, 0.090), vec3(0.800, 0.390, 0.020), fold));',
    '    vec3 gold = pick(mix(vec3(0.984, 0.690, 0.027), vec3(0.992, 0.812, 0.341), fold), mix(vec3(0.720, 0.350, 0.010), vec3(0.985, 0.700, 0.160), fold));',
    '    vec3 dune = mix(shade, warm, clamp(lit * (0.35 + 0.75 * fold), 0.0, 1.0));',
    '    dune = mix(dune, gold, lit * lit * fold * (0.55 + 0.25 * k));',
    /* light smudging up into the air above the crest */
    '    float air = exp(-max(-d, 0.0) / (42.0 + 50.0 * warp)) * (1.0 - body);',
    '    col = mix(col, pick(vec3(0.961, 0.506, 0.078), vec3(1.0, 0.760, 0.300)), air * (0.10 + 0.05 * k) * rise);',
    '    col = mix(col, dune, body * (0.66 + 0.12 * k + 0.08 * light) * rise);',
    /* a thin bright thread, with a highlight that travels along it */
    '    float run = fract(loop > 0.0 ? t / loop + k * 0.33 : (t + k * 2.7) / 8.0) * (res.x / 700.0 + 1.6) - 0.8;',
    '    float glint = exp(-pow((X - run) / 0.34, 2.0));',
    '    float line = exp(-abs(d - 3.0) / (1.5 + 0.6 * k));',
    '    float soft = exp(-abs(d - 3.0) / 12.0);',
    '    col = mix(col, pick(vec3(0.929, 0.835, 0.647), vec3(1.0, 0.880, 0.540)), clamp(line * (1.0 + 0.45 * light) * (0.10 + 0.75 * glint) * rise, 0.0, 1.0));',
    '    col = mix(col, pick(vec3(0.992, 0.812, 0.341), vec3(1.0, 0.790, 0.300)), soft * glint * (0.32 + 0.10 * light) * rise);',
    '  }',

    /* a few gold dust motes drifting upward */
    '  float cell = 92.0 + (1.0 - dust) * 70.0;',
    '  vec2 g = loop > 0.0 ? q / cell + flow(vec2(0.0), 0.12, 0.0) : vec2(q.x + sin(t * 0.07 + q.y * 0.004) * 14.0, q.y + t * 7.0) / cell;',
    '  vec2 id = floor(g);',
    '  if (hash(id + 3.7) > 0.62) {',
    '    vec2 c = (id + 0.2 + 0.6 * vec2(hash(id), hash(id + 9.1))) * cell;',
    '    float r = length(g * cell - c);',
    '    float twinkle = 0.55 + 0.45 * sin((loop > 0.0 ? turn() : t * (0.5 + hash(id + 1.3))) + hash(id) * 6.283);',
    '    col = mix(col, pick(vec3(0.992, 0.812, 0.341), vec3(0.930, 0.640, 0.120)), smoothstep(2.2, 0.0, r) * twinkle * 0.6 * rise);',
    '  }',

    /* keep everything behind the copy calm */
    '  vec3 sky = pick(vec3(0.020, 0.016, 0.039), vec3(0.996, 0.982, 0.952));',
    '  vec2 z = (p - vec2(res.x * 0.5, calm * 0.62)) / vec2(max(res.x * 0.42, 300.0), calm * 0.52);',
    '  col = mix(col, sky, (1.0 - smoothstep(0.55, 1.25, length(z))) * 0.72);',

    /* top starts at the page colour; the bottom dissolves into the page itself */
    '  col = mix(pick(vec3(0.012, 0.016, 0.039), vec3(1.0)), col, smoothstep(0.0, 130.0, p.y));',
    /* white theme only: a smooth wash of colour up the right side, and moving fog along the bottom */
    '  if (light > 0.001) {',
    '    float up = clamp(1.0 - p.y / res.y, 0.0, 1.0);',
    '    vec2 m = vec2(res.x * (0.99 + 0.025 * sin(t * 0.21)), res.y * (0.20 + 0.06 * sin(t * 0.16 + 1.7)));',
    '    vec2 g1 = (q - m) / vec2(res.x * 0.25, res.y * 0.42);',
    '    float side = (q.x - res.x * (0.80 + 0.18 * up + 0.03 * sin(up * 4.0 - t * 0.27))) / (res.x * 0.13);',
    '    float wash = max(exp(-dot(g1, g1)), 0.75 * exp(-side * side));',
    '    col = mix(col, mix(vec3(0.973, 0.718, 0.196), vec3(0.855, 0.580, 0.157), up), wash * 0.34 * light * rise);',
    /* two banks of fog sliding past each other over the dunes */
    '    float band = exp(-pow((p.y - (calm + D * 0.52)) / (D * 0.26), 2.0));',
    '    float a1 = fbm(vec2(q.x / 310.0 - t * 0.12, q.y / 95.0 + t * 0.020));',
    '    float a2 = fbm(vec2(q.x / 190.0 + t * 0.09, q.y / 70.0 + 31.0));',
    '    col = mix(col, vec3(0.990, 0.850, 0.540), band * smoothstep(0.30, 0.90, a1) * 0.22 * light * rise);',
    '    col = mix(col, vec3(0.925, 0.690, 0.250), band * smoothstep(0.40, 0.95, a2) * 0.16 * light * rise);',
    '  }',
    '  float a = 1.0 - smoothstep(res.y - max(150.0, D * 0.42), res.y - 4.0, p.y);',
    '  a *= 1.0 - 0.6 * sink;',
    '  float grain = hash(gl_FragCoord.xy + fract(t * 7.0) * 61.0) - 0.5;',
    '  col += grain * pick(vec3(2.6), vec3(0.9)).x / 255.0;',  /* dithering: no banding */
    '  a = clamp(a + grain / 255.0 * step(0.003, a) * step(a, 0.997), 0.0, 1.0);',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * a, a);',
    '}'
  ].join('\n');

  function program(frag, names) {
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].forEach(function (src) {
      var sh = gl.createShader(src[0]);
      gl.shaderSource(sh, src[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn('hero-bg: ' + gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    });
    gl.bindAttribLocation(prog, 0, 'a');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    var u = {};
    names.forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); });
    return { prog: prog, u: u };
  }
  var main = program(MAIN, ['smudge', 'res', 'px', 't', 'rise', 'sink', 'light', 'calm', 'layers', 'dust', 'loop']);
  var sim = program(SIM, ['prev', 'point', 'force', 'size', 'texel', 'fade']);
  if (!main || !sim) { fallback(); return; }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  var SW = 160, SH = 90;
  var rest = new Uint8Array(SW * SH * 4);
  for (var i = 0; i < rest.length; i += 4) { rest[i] = rest[i + 1] = 128; rest[i + 3] = 255; }
  function target() {
    var tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SW, SH, 0, gl.RGBA, gl.UNSIGNED_BYTE, rest);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex: tex, fb: fb };
  }
  var front = target(), back = target();

  var W = 0, H = 0, calm = 0;
  var quality = mobile ? 1 : 0.8;          /* lowered automatically if frames are slow */
  var clock = 0, raf = 0, last = 0, born = 0, visible = true, slow = 0, frames = 0;
  var light = 0, lightTo = 0, sink = 0;
  var mouse = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, moved: 0, seen: false };

  function size() {
    W = hero.clientWidth; H = hero.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
    var scale = dpr * quality;
    canvas.width = Math.max(1, Math.round(W * scale)); canvas.height = Math.max(1, Math.round(H * scale));
    var ctas = hero.querySelector('.dt-hero__ctas');
    calm = ctas ? ctas.getBoundingClientRect().bottom - hero.getBoundingClientRect().top : H * 0.55;
    calm = Math.min(calm, H * 0.68);
  }

  function draw(now) {
    var dt = Math.min(now - last, 100); last = now;
    if (!born) born = now;
    var age = (now - born) / 1000;
    var rise = 1; /* fully there from the first frame: no intro to wait for */
    light = still ? lightTo : light + (lightTo - light) * Math.min(dt / 180, 1);
    clock += Math.max(dt, 0) / 1000 * (1 + 0.2 * light); /* the white theme glides just a touch faster */

    if (!still && !mobile && !loop) {
      /* the smear: push the pointer's movement into the small buffer */
      var fx = 0, fy = 0;
      if (mouse.moved) {
        fx = Math.max(-0.11, Math.min(0.11, (mouse.x - mouse.px) * W / 420));
        fy = Math.max(-0.11, Math.min(0.11, (mouse.y - mouse.py) * H / 420));
        mouse.moved = 0;
      }
      mouse.px = mouse.x; mouse.py = mouse.y;
      gl.useProgram(sim.prog);
      gl.bindFramebuffer(gl.FRAMEBUFFER, back.fb);
      gl.viewport(0, 0, SW, SH);
      gl.bindTexture(gl.TEXTURE_2D, front.tex);
      gl.uniform1i(sim.u.prev, 0);
      gl.uniform2f(sim.u.point, mouse.x, mouse.y);
      gl.uniform2f(sim.u.force, fx, fy);
      gl.uniform2f(sim.u.size, W, H);
      gl.uniform2f(sim.u.texel, 1 / SW, 1 / SH);
      gl.uniform1f(sim.u.fade, dt / 16.7);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      var swap = front; front = back; back = swap;
    }

    gl.useProgram(main.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, front.tex);
    gl.uniform1i(main.u.smudge, 0);
    gl.uniform2f(main.u.res, W, H);
    gl.uniform1f(main.u.px, canvas.width / W);
    gl.uniform1f(main.u.t, loop ? (still ? 0 : age % loop) : (still ? 14 : clock + 14));
    gl.uniform1f(main.u.loop, loop);
    gl.uniform1f(main.u.rise, rise);
    gl.uniform1f(main.u.sink, sink);
    gl.uniform1f(main.u.light, light);
    gl.uniform1f(main.u.calm, calm);
    gl.uniform1f(main.u.layers, mobile ? 2 : 3);
    gl.uniform1f(main.u.dust, mobile ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    box.classList.add('hb--live'); /* the canvas is painting: drop the still frame */
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    /* if a stretch of frames averages under ~45fps, render fewer pixels */
    if (born && now - born > 2500 && quality > 0.45) {
      slow += Math.min(now - last, 100); frames++;
      if (frames === 90) {
        if (slow / frames > 22) { quality = Math.max(0.45, quality * 0.8); size(); }
        slow = frames = 0;
      }
    }
    draw(now);
  }
  function play() {
    cancelAnimationFrame(raf); raf = 0;
    if (!visible || document.hidden) return;
    var now = performance.now();
    last = now; slow = frames = 0;
    if (still) draw(now); else raf = requestAnimationFrame(frame);
  }
  function theme() {
    lightTo = root.getAttribute('data-dt-theme') === 'light' ? 1 : 0;
    if (still) play();
  }
  function scrolled() {
    var r = hero.getBoundingClientRect();
    sink = still || loop ? 0 : Math.max(0, Math.min(1, -r.top / Math.max(1, r.height * 0.85)));
    document.body.classList.toggle('hb-on', r.bottom > window.innerHeight * 0.45);
  }
  function refit() { size(); play(); }

  lightTo = light = root.getAttribute('data-dt-theme') === 'light' ? 1 : 0;
  size(); scrolled(); play();

  if (window.ResizeObserver) new ResizeObserver(refit).observe(hero);
  else window.addEventListener('resize', refit);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; play(); }).observe(hero);
  document.addEventListener('visibilitychange', play);
  window.addEventListener('scroll', scrolled, { passive: true });
  new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-dt-theme'] });
  if (!still && !mobile && !loop) hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width; mouse.y = 1 - (e.clientY - r.top) / r.height;
    if (!mouse.seen) { mouse.px = mouse.x; mouse.py = mouse.y; mouse.seen = true; }
    mouse.moved = 1;
  }, { passive: true });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); visible = false; fallback(); });
})();
