/* Home page AI section: lights up the four points in turn and shows the matching example.
   Pauses on hover, on focus and off screen. Clicking a point keeps it selected.
   With reduced motion there is no autoplay; the points still work on click. */
(function () {
  var root = document.querySelector('[data-hm-ai]');
  if (!root) return;
  var nodes = [].slice.call(root.querySelectorAll('.hm-ai__node'));
  var screens = [].slice.call(root.querySelectorAll('.hm-ai__screen'));
  var board = root.querySelector('.hm-ai__board');
  var visible = false, hover = false, focus = false;

  function show(n) {
    nodes.forEach(function (el, i) {
      el.classList.toggle('is-active', i === n);
      el.querySelector('button').setAttribute('aria-pressed', String(i === n));
      screens[i].classList.toggle('is-active', i === n);
    });
  }
  function sync() {
    root.classList.toggle('is-live', visible);
    root.classList.toggle('is-paused', !visible || hover || focus);
  }

  nodes.forEach(function (el, i) {
    el.querySelector('button').addEventListener('click', function () { root.classList.remove('is-auto'); show(i); });
    el.querySelector('.hm-ai__bar').addEventListener('animationend', function () { show((i + 1) % nodes.length); });
  });
  board.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; sync(); } });
  board.addEventListener('pointerleave', function () { hover = false; sync(); });
  board.addEventListener('focusin', function (e) { focus = e.target.matches(':focus-visible'); sync(); });
  board.addEventListener('focusout', function () { focus = false; sync(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting; sync();
    }, { threshold: 0.3 }).observe(root.querySelector('.hm-ai__stage'));
  } else { visible = true; }
  root.classList.add('is-auto');
  sync();
})();
