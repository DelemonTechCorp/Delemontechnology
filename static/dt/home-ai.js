/* Home page AI section: lights the four points in turn and types what the AI is doing.
   Pauses on hover and focus; the artwork animates only while on screen. */
(function () {
  var root = document.querySelector('[data-hm-ai]');
  if (!root) return;
  var points = [].slice.call(root.querySelectorAll('.hm-ai__point'));
  var list = root.querySelector('.hm-ai__points');
  var status = root.querySelector('[data-hm-status]');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var visible = false, hover = false, focus = false, typing = 0;

  function type(text) {
    if (!status) return;
    clearInterval(typing);
    if (still) { status.textContent = text; return; }
    var i = 0;
    status.textContent = '';
    typing = setInterval(function () {
      status.textContent = text.slice(0, ++i);
      if (i >= text.length) clearInterval(typing);
    }, 28);
  }
  function show(n) {
    points.forEach(function (el, i) {
      el.classList.toggle('is-active', i === n);
      el.querySelector('button').setAttribute('aria-pressed', String(i === n));
    });
    type(points[n].getAttribute('data-status') || '');
  }
  function sync() {
    root.classList.toggle('is-live', visible);
    root.classList.toggle('is-paused', !visible || hover || focus);
  }

  points.forEach(function (el, i) {
    el.querySelector('button').addEventListener('click', function () { root.classList.remove('is-auto'); show(i); });
    el.querySelector('.hm-ai__bar').addEventListener('animationend', function () { show((i + 1) % points.length); });
  });
  list.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; sync(); } });
  list.addEventListener('pointerleave', function () { hover = false; sync(); });
  list.addEventListener('focusin', function (e) { focus = e.target.matches(':focus-visible'); sync(); });
  list.addEventListener('focusout', function () { focus = false; sync(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting; sync();
    }, { threshold: 0.15 }).observe(root.querySelector('.hm-ai__art'));
  } else { visible = true; }

  root.classList.add('is-auto');
  show(0);
  sync();
})();
