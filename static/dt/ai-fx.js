/* Shared motion for the AI service pages: neural-network hero backdrop and scroll reveals. Visual only. */
(function () {
  'use strict';
  var page = document.querySelector('.dt-page--ai');
  if (!page) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Cards rise in as they reach the screen; anything already animated by the site is left alone */
  if (!still && 'IntersectionObserver' in window) {
    var cards = Array.prototype.filter.call(
      page.querySelectorAll(':scope > section:not(.dt-page-hero) :is(.dt-card, .dt-formcard, .aa-acc > details)'),
      function (el) { return !el.closest('[data-reveal]'); });
    var seen = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, wait = n++ * 80;
        seen.unobserve(el);
        el.style.transitionDelay = wait + 'ms';
        el.classList.add('fx-in');
        /* hand the card back to its own hover transitions */
        setTimeout(function () { el.classList.remove('fx-wait', 'fx-in'); el.style.transitionDelay = ''; }, wait + 900);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    cards.forEach(function (el) { el.classList.add('fx-wait'); seen.observe(el); });
  }

  var hero = page.querySelector(':scope > .dt-page-hero');
  if (!hero) return;
  var canvas = document.createElement('canvas');
  canvas.className = 'ai-net';
  canvas.setAttribute('aria-hidden', 'true');
  hero.insertBefore(canvas, hero.firstChild);
  var ctx = canvas.getContext('2d');
  var w = 0, h = 0, nodes = [], visible = true, frame = 0;

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var count = Math.min(70, Math.round(w * h / 17000));
    nodes = [];
    for (var i = 0; i < count; i++) {
      nodes.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: 1 + Math.random() * 1.6 });
    }
    draw(0);
  }

  function draw(t) {
    var light = document.documentElement.getAttribute('data-dt-theme') === 'light';
    var gold = light ? '176,120,0' : '250,178,6';
    var reach = 140, i, j, a, b, d;
    ctx.clearRect(0, 0, w, h);
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      for (j = i + 1; j < nodes.length; j++) {
        b = nodes[j];
        d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > reach) continue;
        ctx.strokeStyle = 'rgba(' + gold + ',' + (.22 * (1 - d / reach)) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        /* a signal travelling along a few of the links */
        if ((i * 7 + j) % 11 === 0) {
          var p = (t / 1600 + (i + j) * .13) % 1;
          ctx.fillStyle = 'rgba(' + gold + ',' + (.9 * (1 - d / reach)) + ')';
          ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p, 1.8, 0, 6.3); ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(' + gold + ',.75)';
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.3); ctx.fill();
    }
  }

  function tick(t) {
    frame = 0;
    if (!visible || document.hidden) return;
    nodes.forEach(function (n) {
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
    });
    draw(t);
    frame = requestAnimationFrame(tick);
  }
  function play() { if (!still && !frame) frame = requestAnimationFrame(tick); }

  size(); play();
  var resize;
  window.addEventListener('resize', function () { clearTimeout(resize); resize = setTimeout(size, 200); });
  document.addEventListener('visibilitychange', play);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; play(); }).observe(hero);
  }
})();
