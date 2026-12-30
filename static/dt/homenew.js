/* /homenew hero: a living corona for the sun. A canvas placed right after the
   sun draws flowing flames along its edge, golden dust rising from it and a glint
   travelling round the rim, following the sun as it rises and sets. Both themes. */
(function () {
  var canvas = document.querySelector('[data-hn-solar]');
  var ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var root = document.documentElement;
  var bus = canvas.parentNode;
  var hero = bus.closest('.dt-hero');
  var sun = bus.querySelector('.fx-sun');
  var UP = 520;                              /* canvas reach above the bus */
  var W = 0, H = 0, raf = 0, last = 0, visible = true, light = false;

  function rand(a, b) { return a + Math.random() * (b - a); }

  var dust = [], i;
  for (i = 0; i < 130; i++) dust.push({ u: rand(-1, 1), o: Math.random(), v: rand(.05, .14), lift: rand(60, 260), sway: rand(4, 22), size: rand(.6, 2) });

  /* Flame layers, back to front: height, wavelength, speed, strength */
  var layers = [
    { h: 120, f: .011, v: .55, a: .30 },
    { h: 78, f: .019, v: -.8, a: .42 },
    { h: 40, f: .034, v: 1.25, a: .75 }
  ];

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var h = hero.getBoundingClientRect(), b = bus.getBoundingClientRect();
    W = hero.clientWidth; H = UP + bus.offsetHeight + 220;
    canvas.style.left = (h.left - b.left) + 'px';
    canvas.style.top = -UP + 'px';
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function rgba(c, a) { return 'rgba(' + c + ',' + a + ')'; }

  function draw(t) {
    /* Read the sun where it is right now, so the effects stay on its rim */
    var s = sun.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    var R = s.width / 2, cx = s.left - c.left + R, cy = s.top - c.top + R;
    var span = Math.asin(Math.min(1, W * .52 / R));
    var hot = light ? '222,122,0' : '255,196,80';
    var core = light ? '240,150,0' : '255,240,200';
    var i, g;

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';

    function rim(u, lift) {
      var a = u * span, r = R + (lift || 0);
      return { x: cx + Math.sin(a) * r, y: cy - Math.cos(a) * r };
    }
    var scale = Math.max(.6, Math.min(1, W / 1200));
    var steps = Math.ceil(W / 7);

    /* Flames licking along the edge */
    for (i = 0; i < layers.length; i++) {
      var l = layers[i], crest = [], n, k;
      for (n = 0; n <= steps; n++) {
        var u = n / steps * 2 - 1, d = u * span * R, m = t * l.v;
        var wave = Math.sin(d * l.f + m * 2.1 + i) * .5 + Math.sin(d * l.f * 2.3 - m * 1.4 + i * 3) * .3 +
                   Math.sin(d * l.f * .47 + m * .8) * .4;
        var lick = Math.pow(Math.max(0, Math.min(1, .5 + wave * .55)), 1.8);
        crest.push(rim(u, (6 + lick * l.h) * scale));
      }
      g = ctx.createRadialGradient(cx, cy, R - 4, cx, cy, R + l.h * scale);
      g.addColorStop(0, rgba(core, l.a * (light ? .7 : 1)));
      g.addColorStop(.25, rgba(hot, l.a * .75));
      g.addColorStop(1, rgba(light ? '255,170,40' : '255,110,20', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(crest[0].x, crest[0].y);
      for (k = 1; k < crest.length; k++) ctx.lineTo(crest[k].x, crest[k].y);
      for (n = steps; n >= 0; n -= 4) { var q0 = rim(n / steps * 2 - 1, -4); ctx.lineTo(q0.x, q0.y); }
      ctx.closePath(); ctx.fill();
    }

    /* A glint sweeping round the rim */
    var gu = Math.sin(t * .38), gp = rim(gu);
    g = ctx.createRadialGradient(gp.x, gp.y, 0, gp.x, gp.y, 130 * scale);
    g.addColorStop(0, rgba(core, .9));
    g.addColorStop(.2, rgba(hot, .45));
    g.addColorStop(1, rgba(hot, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(gp.x, gp.y, 130 * scale, 0, Math.PI * 2); ctx.fill();

    /* Golden dust drifting up and along the curve */
    for (i = 0; i < dust.length; i++) {
      var e = dust[i], q = (t * e.v + e.o) % 1;
      var at = rim(e.u + q * .06 * (e.u < 0 ? -1 : 1), q * e.lift);
      var x = at.x + Math.sin(t * 1.3 + i) * e.sway * q;
      var alpha = Math.sin(q * Math.PI) * (.55 + .45 * Math.sin(t * 3 + i * 7));
      if (alpha <= 0) continue;
      ctx.fillStyle = rgba(hot, alpha * .2);
      ctx.beginPath(); ctx.arc(x, at.y, e.size * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(core, alpha);
      ctx.beginPath(); ctx.arc(x, at.y, e.size * (1 - q * .4), 0, Math.PI * 2); ctx.fill();
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 32) return; /* 30fps is plenty for this */
    last = now;
    draw(now / 1000);
  }
  function play() {
    cancelAnimationFrame(raf);
    light = root.getAttribute('data-dt-theme') === 'light';
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function refit() { size(); play(); }

  refit();
  if (window.ResizeObserver) { var ro = new ResizeObserver(refit); ro.observe(hero); ro.observe(bus); }
  else window.addEventListener('resize', refit);
  window.addEventListener('load', function () { setTimeout(refit, 1200); });
  new MutationObserver(play).observe(root, { attributes: true, attributeFilter: ['data-dt-theme'] });
  document.addEventListener('visibilitychange', play);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; play(); }).observe(hero);
})();
