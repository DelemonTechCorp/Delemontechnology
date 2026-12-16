/* Black/white theme toggle. The saved choice is applied in <head> by base.html.
   It stays in step everywhere: pages restored by the Back button and other open
   tabs pick up a change made on any page. */
(function () {
  var root = document.documentElement;
  var KEY = 'dt-theme';

  function saved() {
    try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; }
  }

  function apply(theme) {
    var light = theme === 'light';
    if (light) root.setAttribute('data-dt-theme', 'light');
    else root.removeAttribute('data-dt-theme');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = light ? '#FFFFFF' : '#0B0B0C';
    var buttons = document.querySelectorAll('[data-dt-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(light));
      buttons[i].title = light ? 'Switch to black theme' : 'Switch to white theme';
    }
  }

  apply(saved());

  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('[data-dt-theme-toggle]')) return;
    var theme = saved() === 'light' ? 'dark' : 'light';
    try { localStorage.setItem(KEY, theme); } catch (err) {}
    apply(theme);
  });

  /* Another tab changed the theme */
  window.addEventListener('storage', function (e) {
    if (e.key === KEY || e.key === null) apply(saved());
  });

  /* Page restored from the back/forward cache, or the tab comes back into view */
  window.addEventListener('pageshow', function () { apply(saved()); });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) apply(saved());
  });
})();
