/* Team page: click a card to open that person's full profile in a pop-up.
   The profile text is already in each card ([data-dt-member-detail], hidden by team.css);
   this copies it into the one <dialog> on the page. Arrow keys / buttons step through
   the people currently shown by the department filter. */
(function () {
  var box = document.querySelector('[data-dt-mbox]');
  if (!box || typeof box.showModal !== 'function') return;

  var root = document.documentElement;
  var photo = box.querySelector('[data-dt-mbox-photo]');
  var role = box.querySelector('[data-dt-mbox-role]');
  var name = box.querySelector('[data-dt-mbox-name]');
  var body = box.querySelector('[data-dt-mbox-body]');
  var count = box.querySelector('[data-dt-mbox-count]');
  var prev = box.querySelector('[data-dt-mbox-prev]');
  var next = box.querySelector('[data-dt-mbox-next]');
  var nav = box.querySelector('.dt-mbox__nav');
  var current = null;

  function visibleCards() {
    return Array.prototype.filter.call(document.querySelectorAll('[data-dt-member]'), function (c) { return !c.hidden; });
  }

  function fill(card) {
    current = card;
    var btn = card.querySelector('[data-dt-member-open]');
    var who = btn ? btn.getAttribute('data-name') || btn.textContent.trim() : '';

    photo.innerHTML = '';
    var img = card.querySelector('[data-dt-member-img]');
    if (img) {
      var big = document.createElement('img');
      big.src = img.currentSrc || img.src;
      big.alt = who;
      big.decoding = 'async';
      photo.appendChild(big);
    } else {
      var ini = card.querySelector('.dt-member__initials');
      if (ini) photo.appendChild(ini.cloneNode(true));
    }

    var r = card.querySelector('[data-dt-member-role]');
    role.textContent = r ? r.textContent.trim() : '';
    name.textContent = who;

    var detail = card.querySelector('[data-dt-member-detail]');
    body.innerHTML = detail ? detail.innerHTML : '';
    if (!body.children.length) {
      var p = document.createElement('p');
      p.className = 'dt-mbox__empty';
      p.textContent = 'A full profile for ' + who + ' is coming soon.';
      body.appendChild(p);
    }

    var list = visibleCards();
    var i = list.indexOf(card);
    nav.hidden = list.length < 2;
    count.textContent = (i + 1) + ' / ' + list.length;
    var content = box.querySelector('.dt-mbox__content');
    if (content) content.scrollTop = 0;
    box.querySelector('.dt-mbox__panel').scrollTop = 0;
  }

  function step(dir) {
    var list = visibleCards();
    if (list.length < 2 || !current) return;
    var i = list.indexOf(current);
    fill(list[(i + dir + list.length) % list.length]);
  }

  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('[data-dt-member]');
    if (!card || box.contains(card)) return;
    fill(card);
    box.showModal();
    root.classList.add('dt-mbox-open');
    box.querySelector('[data-dt-mbox-close]').focus({ preventScroll: true });
  });

  box.addEventListener('click', function (e) {
    if (e.target === box || (e.target.closest && e.target.closest('[data-dt-mbox-close]'))) box.close();
  });
  prev.addEventListener('click', function () { step(-1); });
  next.addEventListener('click', function () { step(1); });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });

  box.addEventListener('close', function () {
    root.classList.remove('dt-mbox-open');
    var btn = current && current.querySelector('[data-dt-member-open]');
    if (btn) btn.focus({ preventScroll: true });
  });
})();
