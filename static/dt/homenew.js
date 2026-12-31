/* /homenew hero background: campaign growth curves climbing behind the content,
   soft light pooled beneath them and points that ping as a pulse passes. One
   fragment shader; both themes. */
(function () {
  var canvas = document.querySelector('[data-hn-tech]');
  var gl = canvas && canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true });
  if (!gl) return; /* the hero keeps its normal glow */

  var root = document.documentElement;
  var hero = canvas.parentNode;
  var bus = hero.querySelector('.fx-bus');
  var core = hero.querySelector('.fx-bus__core');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 hub, res, mouse;',
    'uniform float t, px, light;',
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
    '}',
    'float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }',
    'vec4 acc = vec4(0.0);',
    'void over(vec3 c, float a) { a = clamp(a, 0.0, 1.0); acc = vec4(c * a, a) + acc * (1.0 - a); }',
    /* height of one performance curve at x (0..1): climbs, with gentle noise */
    'float curve(float x, float base, float rise, float seed) {',
    '  float wig = sin(x * 9.0 + seed + t * 0.17) * 0.022 + sin(x * 23.0 - t * 0.11 + seed * 3.0) * 0.008 + sin(x * 4.0 - t * 0.07 + seed * 2.0) * 0.018;',
    '  float tall = res.x < 700.0 ? min(res.y, 860.0) : res.y;', /* phones: keep it on the first screen */
    '  return tall * (base - rise * pow(clamp(x, 0.0, 1.0), 1.7) + wig) + mouse.y * 16.0 * sin(seed);',
    '}',
    'void growth(vec2 p, float base, float rise, float seed, float speed, vec3 col, float power) {',
    '  float x = p.x / res.x;',
    '  float y = curve(x, base, rise, seed);',
    '  float slope = (curve(x + 2.0 / res.x, base, rise, seed) - y) / 2.0;',
    '  float d = (p.y - y) / sqrt(1.0 + slope * slope);',
    '  float head = fract(t * speed + seed * 0.37) * 1.5 - 0.2;', /* light travelling up the curve */
    '  float trail = x < head ? exp(-(head - x) / 0.13) : exp(-(x - head) / 0.008);',
    '  vec3 spark = mix(vec3(1.0, 0.95, 0.80), vec3(0.66, 0.40, 0.0), light);',
    /* soft light pooled under the curve */
    '  if (d > 0.0) over(col, exp(-d / 95.0) * (0.17 + 0.16 * trail) * power);',
    '  over(col, exp(-abs(d) / 13.0) * (0.16 + 0.3 * trail) * power);',
    '  over(mix(col, spark, trail * 0.7), smoothstep(1.6, 0.2, abs(d)) * (0.5 + 0.5 * trail) * power);',
    /* measured points that ping as the light passes */
    '  float nx = (floor(x * 8.0 - seed * 0.13) + 0.5 + seed * 0.13) / 8.0;',
    '  float ny = curve(nx, base, rise, seed);',
    '  float r = length(p - vec2(nx * res.x, ny));',
    '  float hit = head > nx ? exp(-(head - nx) / 0.09) : 0.0;',
    '  over(mix(col, spark, hit), smoothstep(4.2, 2.6, r) * (0.45 + 0.55 * hit) * power);',
    '  over(col, smoothstep(1.3, 0.2, abs(r - 7.0 - 16.0 * (1.0 - hit))) * hit * 0.8 * power);',
    '  float guide = smoothstep(1.0, 0.2, abs(p.x - nx * res.x)) * step(ny, p.y) * exp(-(p.y - ny) / 120.0);',
    '  over(col, guide * (0.14 + 0.4 * hit) * power);',
    '}',
    'void main() {',
    '  vec2 p = vec2(gl_FragCoord.x, res.y * px - gl_FragCoord.y) / px;', /* CSS pixels, from the top */
    '  p.x += mouse.x * 30.0;',
    '  vec3 gold = mix(vec3(0.98, 0.69, 0.02), vec3(0.86, 0.58, 0.0), light);',
    '  vec3 amber = mix(vec3(0.82, 0.42, 0.03), vec3(0.98, 0.60, 0.16), light);',
    '  vec3 slate = mix(vec3(0.50, 0.62, 1.0), vec3(0.42, 0.48, 0.66), light);',
    '  growth(p, 0.70, 0.36, 4.2, 0.055, slate, 0.45);',
    '  growth(p, 0.91, 0.24, 2.1, 0.075, amber, 0.7);',
    '  growth(p, 0.84, 0.40, 0.6, 0.095, gold, 1.0);',
    /* quiet behind the copy and under the menu */
    '  vec2 z = (p - vec2(res.x * 0.5, res.y * 0.36)) / vec2(max(res.x * 0.34, 260.0), res.y * 0.3);',
    '  float quiet = mix(0.22, 1.0, smoothstep(0.55, 1.4, length(z))) * mix(0.3, 1.0, smoothstep(30.0, res.y * 0.2, p.y));',
    '  quiet *= mix(1.0, 0.8, light) * (res.x < 700.0 ? 0.72 : 1.0) * smoothstep(0.0, 2.0, t);',
    '  acc *= quiet;',
    '  float g = (hash(p + fract(t)) - 0.5) / 180.0 * step(0.004, acc.a);', /* no banding */
    '  gl_FragColor = clamp(acc + g, 0.0, 1.0);',
    '}'
  ].join('\n');

  var prog = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (src) {
    var sh = gl.createShader(src[0]);
    gl.shaderSource(sh, src[1]); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  });
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var u = {};
  ['hub', 'res', 'mouse', 't', 'px', 'light'].forEach(function (k) { u[k] = gl.getUniformLocation(prog, k); });

  var raf = 0, last = 0, visible = true, start = performance.now(), mouse = [0, 0], eased = [0, 0];

  function size() {
    var scale = Math.min(window.devicePixelRatio || 1, 1.5); /* crisp lines on sharp screens */
    var W = hero.clientWidth, H = hero.clientHeight;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    var r = hero.getBoundingClientRect(), c = core && core.getBoundingClientRect();
    var x = W / 2, y = bus.getBoundingClientRect().top - r.top;
    if (c && c.width) { x = c.left - r.left + c.width / 2; y = c.top - r.top + c.height / 2; }
    gl.uniform2f(u.hub, x, y);
    gl.uniform2f(u.res, canvas.width / scale, canvas.height / scale);
    gl.uniform1f(u.px, scale);
  }
  function draw(now) {
    eased[0] += (mouse[0] - eased[0]) * .04; eased[1] += (mouse[1] - eased[1]) * .04;
    gl.uniform1f(u.t, still ? 9 : (now - start) / 1000);
    gl.uniform2f(u.mouse, eased[0], eased[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 32) return; /* 30fps is plenty for slow light */
    last = now; draw(now);
  }
  function play() {
    cancelAnimationFrame(raf);
    gl.uniform1f(u.light, root.getAttribute('data-dt-theme') === 'light' ? 1 : 0);
    draw(performance.now());
    if (!still && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function refit() { size(); play(); }

  refit();
  if (window.ResizeObserver) { var ro = new ResizeObserver(refit); ro.observe(hero); ro.observe(bus); }
  else window.addEventListener('resize', refit);
  window.addEventListener('load', function () { setTimeout(refit, 1200); });
  if (!still) hero.addEventListener('pointermove', function (e) { mouse = [e.clientX / window.innerWidth - .5, e.clientY / window.innerHeight - .5]; }, { passive: true });
  new MutationObserver(play).observe(root, { attributes: true, attributeFilter: ['data-dt-theme'] });
  document.addEventListener('visibilitychange', play);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; play(); }).observe(hero);
})();
