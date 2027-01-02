(function () {
  var btn = document.querySelector('[data-team-video]');
  var dialog = document.querySelector('.tmv');
  if (!btn || !dialog || !dialog.showModal) return;
  var frame = dialog.querySelector('.tmv__frame');
  btn.addEventListener('click', function (e) {
    e.preventDefault();
    var f = document.createElement('video');
    f.src = btn.href;
    f.controls = true;
    f.autoplay = true;
    f.playsInline = true;
    f.setAttribute('aria-label', 'Meet the Delemon AIO Technology team');
    frame.replaceChildren(f);
    dialog.showModal();
  });
  dialog.querySelector('.tmv__close').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', function () { frame.replaceChildren(); });
})();
