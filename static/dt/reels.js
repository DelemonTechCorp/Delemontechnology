/* Client video reviews: open the Instagram reel in a pop-up player.
   Without JavaScript (or <dialog> support) the cards are plain links to Instagram. */
(function () {
  var box = document.querySelector('[data-dt-reelbox]');
  if (!box || typeof box.showModal !== 'function') return;
  var frame = box.querySelector('iframe');
  var link = box.querySelector('.dt-reelbox__link');
  var root = document.documentElement;
  var opener = null;

  /* the reels row is a draggable carousel: a click that ends a mouse drag must not open a reel */
  var downX = 0, downY = 0;
  document.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; }, true);

  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('[data-dt-reel]');
    if (!card) return;
    if (e.detail && Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 6) { e.preventDefault(); return; }
    /* let Cmd/Ctrl/Shift-click and middle-click open Instagram in a new tab as usual */
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    var id = card.getAttribute('data-dt-reel');
    opener = card;
    frame.src = 'https://www.instagram.com/reel/' + encodeURIComponent(id) + '/embed/';
    link.href = card.href;
    box.showModal();
    root.classList.add('dt-reel-open');
  });

  /* close on the X button or a click on the dark backdrop */
  box.addEventListener('click', function (e) {
    if (e.target === box || (e.target.closest && e.target.closest('[data-dt-reelbox-close]'))) box.close();
  });

  /* stop the video when the pop-up closes (also after Esc) */
  box.addEventListener('close', function () {
    frame.src = 'about:blank';
    root.classList.remove('dt-reel-open');
    if (opener) opener.focus({ preventScroll: true });
  });
})();
