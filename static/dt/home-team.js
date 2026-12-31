/* Home team film: lazy loading, play/sound controls and the soft scroll reveal. */
(function () {
  var box = document.querySelector('[data-team-film]');
  if (!box) return;
  var track = box.querySelector('.tv__track'), frame = box.querySelector('.tv__frame'), title = box.querySelector('.tv__title');
  var video = box.querySelector('video'), big = box.querySelector('.tv__big');
  var playBtn = box.querySelector('[data-tv-play]'), soundBtn = box.querySelector('[data-tv-sound]');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var userPaused = calm, loaded = false, visible = false, forced = false;

  function load() {
    if (loaded) return;
    loaded = true;
    video.preload = 'auto'; /* buffer ahead, so it is already running when it fades in */
    video.poster = video.getAttribute('data-poster');
    video.src = video.getAttribute(window.innerWidth > 760 ? 'data-src' : 'data-src-small');
  }
  function play() { load(); var p = video.play(); if (p) p.catch(function () {}); }
  /* plays while the section is on screen */
  function auto() {
    if (visible && !userPaused) { if (video.paused) play(); }
    else if (!visible) video.pause();
  }
  function toggle() {
    if (video.paused) { userPaused = false; play(); } else { userPaused = true; video.pause(); }
  }
  function sync() {
    var on = !video.paused;
    frame.classList.toggle('is-playing', on);
    playBtn.setAttribute('aria-label', on ? 'Pause video' : 'Play video');
  }
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  video.addEventListener('click', toggle);
  big.addEventListener('click', toggle);
  playBtn.addEventListener('click', toggle);
  soundBtn.addEventListener('click', function () {
    video.muted = !video.muted;
    soundBtn.classList.toggle('is-on', !video.muted);
    soundBtn.setAttribute('aria-label', video.muted ? 'Turn sound on' : 'Turn sound off');
    if (!video.muted && video.paused) { userPaused = false; play(); }
  });

  if ('IntersectionObserver' in window) {
    var near = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { load(); near.disconnect(); } }, { rootMargin: '1400px 0px' });
    near.observe(box);
    new IntersectionObserver(function (e) {
      visible = e[0].isIntersecting;
      if (!visible) { forced = false; ask(); }
      auto();
    }).observe(box);
    new IntersectionObserver(function (e) { if (e[0].isIntersecting) box.classList.add('is-in'); }, { threshold: 0.3 }).observe(title);
  } else {
    load();
    visible = true;
    box.classList.add('is-in');
  }

  function ease(t) { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10); } /* gentle start and stop */
  var shown = null, raf = 0, last = 0;
  function paint(now) {
    var r = track.getBoundingClientRect(), vh = window.innerHeight;
    var t = forced ? 1 : Math.min(1, Math.max(0, -r.top / (r.height - vh)));
    /* ease toward the target so wheel steps don't jerk the film */
    /* same softness on 60Hz and 120Hz screens */
    var step = last && now ? Math.min(64, now - last) : 16;
    last = now || 0;
    shown = shown === null || Math.abs(t - shown) < 0.001 ? t : shown + (t - shown) * (1 - Math.exp(-step / 160));
    var p = Math.min(1, Math.max(0, shown / 0.86));
    var grow = 0.65 * p + 0.35 * ease(p), show = ease((shown - 0.8) / 0.16); /* moves from the first scroll, so it never feels stuck */
    box.style.setProperty('--grow', grow.toFixed(4));
    box.style.setProperty('--show', show.toFixed(4));
    frame.classList.toggle('is-shown', grow > 0.6);
    raf = shown === t ? 0 : requestAnimationFrame(paint);
    if (!raf) last = 0;
  }
  function ask() { if (box.classList.contains('is-live') && !raf) raf = requestAnimationFrame(paint); }

  if (calm) { box.classList.add('is-in'); return; }
  /* phones get the film in the normal page flow: no pinned screen, nothing to wait for */
  var phone = window.matchMedia('(max-width: 760px)');
  function mode() {
    box.classList.toggle('is-live', !phone.matches);
    box.classList.toggle('is-flow', phone.matches);
    if (phone.matches) frame.classList.remove('is-shown'); else { shown = null; ask(); }
  }
  if (phone.addEventListener) phone.addEventListener('change', mode);
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  /* resting the pointer on the headline opens the film without scrolling */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var wait = 0;
    title.addEventListener('mouseenter', function () { wait = setTimeout(function () { forced = true; ask(); }, 350); });
    title.addEventListener('mouseleave', function () { clearTimeout(wait); });
  }
  mode();
})();
