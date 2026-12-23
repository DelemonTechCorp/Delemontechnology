/* ==========================================================================
   Delemon Technology — site interactions
   Vanilla JS, no dependencies. Every module checks for its own markup, so the
   file is safe to load on every page (including the older Bootstrap pages).
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var raf = window.requestAnimationFrame.bind(window);

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function on(el, ev, fn, opts) { if (el) el.addEventListener(ev, fn, opts || false); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* One rAF-throttled scroll/resize loop shared by every module */
  var scrollFns = [];
  var scrollQueued = false;
  function onScroll(fn) { scrollFns.push(fn); fn(); }
  function runScroll() { scrollQueued = false; for (var i = 0; i < scrollFns.length; i++) scrollFns[i](); }
  function queueScroll() { if (!scrollQueued) { scrollQueued = true; raf(runScroll); } }
  on(window, 'scroll', queueScroll, { passive: true });
  on(window, 'resize', queueScroll);

  function whenVisible(el, cb, opts) {
    if (!('IntersectionObserver' in window)) { cb(true); return null; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { cb(en.isIntersecting, en); });
    }, opts || { threshold: 0.1 });
    io.observe(el);
    return io;
  }

  function lock(state) { root.classList.toggle('dt-lock', !!state); }

  function focusables(container) {
    return $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', container)
      .filter(function (el) { return el.offsetParent !== null || el === doc.activeElement; });
  }

  function trapFocus(container, e) {
    if (e.key !== 'Tab') return;
    var f = focusables(container);
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function track(eventName, params) {
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: eventName }, params || {}));
    } catch (err) { /* analytics must never break the page */ }
  }

  /* ------------------------------------------------------------------------
     Header: scroll state, hide-on-scroll, dropdowns, mobile menu
     ------------------------------------------------------------------------ */
  var header = $('[data-dt-header]');
  var menuApi = { close: function () {} };

  function initHeader() {
    if (!header) return;
    var lastY = window.scrollY;

    onScroll(function () {
      var y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 10);
      var busy = header.classList.contains('is-menu-open') || header.classList.contains('has-open-menu');
      if (!busy && y > 360 && y > lastY + 6) header.classList.add('is-hidden');
      else if (y < lastY - 6 || y <= 360) header.classList.remove('is-hidden');
      lastY = y;
    });

    /* Desktop dropdowns */
    var items = $$('[data-dt-menu]', header);
    var openItem = null, openTimer = null, closeTimer = null;

    function openMenu(item) {
      if (openItem && openItem !== item) closeMenu(openItem);
      clearTimeout(closeTimer);
      item.classList.add('is-open');
      var t = $('[data-dt-menu-trigger]', item);
      if (t) t.setAttribute('aria-expanded', 'true');
      header.classList.add('has-open-menu');
      openItem = item;
    }
    function closeMenu(item) {
      item.classList.remove('is-open');
      var t = $('[data-dt-menu-trigger]', item);
      if (t) t.setAttribute('aria-expanded', 'false');
      if (openItem === item) openItem = null;
      if (!openItem) header.classList.remove('has-open-menu');
    }

    items.forEach(function (item) {
      var trigger = $('[data-dt-menu-trigger]', item);
      on(trigger, 'click', function (e) {
        e.preventDefault();
        if (item.classList.contains('is-open')) closeMenu(item); else openMenu(item);
      });
      if (finePointer) {
        on(item, 'mouseenter', function () {
          clearTimeout(closeTimer); clearTimeout(openTimer);
          openTimer = setTimeout(function () { openMenu(item); }, openItem ? 0 : 80);
        });
        on(item, 'mouseleave', function () {
          clearTimeout(openTimer);
          closeTimer = setTimeout(function () { closeMenu(item); }, 240);
        });
      }
      on(item, 'focusout', function (e) { if (!item.contains(e.relatedTarget)) closeMenu(item); });
      on(item, 'keydown', function (e) {
        if (e.key === 'Escape' && item.classList.contains('is-open')) { closeMenu(item); if (trigger) trigger.focus(); }
        if (e.key === 'ArrowDown' && e.target === trigger) {
          e.preventDefault(); openMenu(item);
          var first = $('[data-dt-menu-panel] a, [data-dt-menu-panel] button', item);
          if (first) first.focus();
        }
      });
    });
    on(doc, 'click', function (e) { if (openItem && !openItem.contains(e.target)) closeMenu(openItem); });

    /* Mobile menu */
    var burger = $('[data-dt-burger]', header);
    var mobile = $('[data-dt-mobile]', header);
    function setMobile(state) {
      header.classList.toggle('is-menu-open', state);
      if (burger) {
        burger.setAttribute('aria-expanded', String(state));
        burger.setAttribute('aria-label', state ? 'Close menu' : 'Open menu');
      }
      header.classList.remove('is-hidden');
      lock(state);
      if (state && mobile) {
        var first = $('a, summary, button', mobile);
        if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60);
      }
    }
    menuApi.close = function () { if (header.classList.contains('is-menu-open')) setMobile(false); };
    on(burger, 'click', function () { setMobile(!header.classList.contains('is-menu-open')); });
    on(doc, 'keydown', function (e) {
      if (!header.classList.contains('is-menu-open')) return;
      if (e.key === 'Escape') { setMobile(false); if (burger) burger.focus(); }
      else trapFocus(header, e);
    });
    $$('a', mobile).forEach(function (a) { on(a, 'click', function () { setMobile(false); }); });
    on(window, 'resize', function () { if (window.innerWidth > 1060) menuApi.close(); });
  }

  /* ------------------------------------------------------------------------
     Quote drawer + lead forms
     ------------------------------------------------------------------------ */
  var drawer = $('[data-dt-drawer]');
  var drawerLastFocus = null;
  var calcNote = function () { return ''; };

  function resetFormHost(host) {
    if (!host) return;
    var wrap = $('[data-dt-form-wrap]', host), ok = $('[data-dt-success]', host);
    if (ok && !ok.hidden) { ok.hidden = true; if (wrap) wrap.hidden = false; }
  }

  function openDrawer(service, note) {
    if (!drawer) return;
    menuApi.close();
    resetFormHost($('.dt-drawer__body', drawer));
    var form = $('form', drawer);
    if (service && form) {
      var radios = $$('input[name="service"]', form);
      var match = radios.filter(function (r) { return r.value.toLowerCase() === service.toLowerCase(); })[0];
      if (match) match.checked = true;
    }
    if (note && form) {
      var msg = $('textarea[name="message"]', form);
      if (msg && !msg.value.trim()) msg.value = note;
    }
    drawerLastFocus = doc.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    lock(true);
    setTimeout(function () {
      var target = $('input[name="service"]:checked', drawer) ? $('#q-name', drawer) : $('input[name="service"]', drawer);
      if (target) target.focus({ preventScroll: true });
    }, 380);
    track('dt_quote_open', { quote_service: service || '' });
  }

  function closeDrawer() {
    if (!drawer || !drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    lock(false);
    if (drawerLastFocus && drawerLastFocus.focus) drawerLastFocus.focus({ preventScroll: true });
  }

  function initDrawer() {
    on(doc, 'click', function (e) {
      var t = e.target.closest('[data-dt-quote]');
      if (!t) return;
      e.preventDefault();
      var note = t.hasAttribute('data-dt-calc-cta') ? calcNote() : (t.getAttribute('data-dt-quote-note') || '');
      openDrawer(t.getAttribute('data-dt-quote'), note);
    });
    if (!drawer) return;
    $$('[data-dt-close]', drawer).forEach(function (b) { on(b, 'click', closeDrawer); });
    on(drawer, 'keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
      else trapFocus($('.dt-drawer__panel', drawer), e);
    });
  }

  function getCookie(name) {
    var m = doc.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  function validateScope(form, scope) {
    var ok = true, firstBad = null;
    $$('input, textarea, select', scope).forEach(function (el) {
      if (el.type === 'hidden' || el.type === 'radio' || el.type === 'checkbox' || el.disabled) return;
      var v = (el.value || '').trim();
      var valid = true;
      if (el.required && !v) valid = false;
      else if (v && el.type === 'email') valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      else if (v && el.hasAttribute('data-dt-phone')) valid = v.replace(/\D/g, '').length >= 7;
      else if (v && el.type === 'url') valid = /^https?:\/\/\S+\.\S+/.test(v);
      var field = el.closest('.dt-field');
      if (field) field.classList.toggle('is-invalid', !valid);
      if (!valid) { ok = false; firstBad = firstBad || el; }
    });
    var groups = {};
    $$('input[type="radio"][required], input[type="checkbox"][data-dt-required]', scope).forEach(function (r) { groups[r.name] = r; });
    Object.keys(groups).forEach(function (name) {
      var sample = groups[name];
      var checked = $$('input[name="' + name + '"]', form).some(function (r) { return r.checked; });
      var fs = sample.closest('.dt-form__fieldset');
      if (fs) fs.classList.toggle('is-invalid', !checked);
      if (!checked) { ok = false; firstBad = firstBad || sample; }
    });
    if (firstBad) firstBad.focus();
    return ok;
  }

  function showStep(form, n) {
    var steps = $$('[data-dt-fstep]', form);
    if (!steps.length) return;
    n = clamp(n, 0, steps.length - 1);
    steps.forEach(function (s, i) { s.hidden = i !== n; s.classList.toggle('is-active', i === n); });
    form.setAttribute('data-step', String(n));
    var bar = $('[data-dt-fprogress]', form.closest('[data-dt-form-host]') || form);
    if (bar) bar.style.setProperty('--p', ((n + 1) / steps.length * 100) + '%');
    $$('[data-dt-fstep-label]', form.closest('[data-dt-form-host]') || form).forEach(function (l, i) {
      l.classList.toggle('is-active', i === n);
      l.classList.toggle('is-done', i < n);
    });
    var first = $('input:not([type="hidden"]), textarea, select', steps[n]);
    if (first && n > 0) first.focus({ preventScroll: true });
  }

  function submitLead(form) {
    var btn = $('button[type="submit"]', form);
    var status = $('.dt-form__status', form);
    if (btn) { btn.classList.add('is-loading'); btn.disabled = true; }
    if (status) { status.textContent = ''; status.classList.remove('is-error'); }

    var data = new FormData(form);
    var token = data.get('csrfmiddlewaretoken') || getCookie('csrftoken');
    var isJsonEndpoint = form.hasAttribute('data-dt-json');
    var body = data, headers = { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' };
    if (isJsonEndpoint) {
      var obj = {};
      data.forEach(function (v, k) { if (k !== 'csrfmiddlewaretoken') obj[k] = v; });
      body = JSON.stringify(obj);
      headers['Content-Type'] = 'application/json';
    } else if (token) {
      headers['X-CSRFToken'] = token;
    }

    fetch(form.action, { method: 'POST', body: body, headers: headers, credentials: isJsonEndpoint ? 'omit' : 'same-origin' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, data: j }; });
      })
      .then(function (res) {
        if (!(res.ok && res.data && res.data.success)) throw new Error('failed');
        var host = form.closest('[data-dt-form-host]') || form.closest('.dt-drawer__body');
        var wrap = host && $('[data-dt-form-wrap]', host);
        var ok = host && $('[data-dt-success]', host);
        form.reset();
        $$('[data-dt-fstep]', form).length && showStep(form, 0);
        if (wrap && ok) { wrap.hidden = true; ok.hidden = false; ok.focus({ preventScroll: true }); }
        else if (status) { status.textContent = 'Thank you! Our team will get back to you shortly.'; }
        track(form.getAttribute('data-dt-event') || 'generate_lead', { form_source: data.get('source') || 'website', form_service: data.get('service') || data.get('role') || '' });
      })
      .catch(function () {
        if (status) {
          status.textContent = 'Sorry, something went wrong while sending. Please try again, or message us on WhatsApp at +971 50 348 2299.';
          status.classList.add('is-error');
        }
      })
      .then(function () { if (btn) { btn.classList.remove('is-loading'); btn.disabled = false; } });
  }

  function initLeadForms() {
    on(doc, 'click', function (e) {
      var r = e.target.closest('[data-dt-reset]');
      if (!r) return;
      var host = r.closest('[data-dt-form-host]');
      resetFormHost(host);
      var first = host && $('input:not([type="hidden"]), textarea', host);
      if (first) first.focus({ preventScroll: true });
    });
    $$('[data-dt-lead-form]').forEach(function (form) {
      var steps = $$('[data-dt-fstep]', form);
      if (steps.length) {
        showStep(form, 0);
        $$('[data-dt-next-step]', form).forEach(function (b) {
          on(b, 'click', function () {
            var n = parseInt(form.getAttribute('data-step') || '0', 10);
            if (validateScope(form, steps[n])) showStep(form, n + 1);
          });
        });
        $$('[data-dt-prev-step]', form).forEach(function (b) {
          on(b, 'click', function () { showStep(form, parseInt(form.getAttribute('data-step') || '0', 10) - 1); });
        });
      }
      on(form, 'submit', function (e) {
        e.preventDefault();
        if (steps.length) {
          var n = parseInt(form.getAttribute('data-step') || '0', 10);
          if (n < steps.length - 1) { if (validateScope(form, steps[n])) showStep(form, n + 1); return; }
        }
        if (validateScope(form, form)) submitLead(form);
      });
      on(form, 'input', function (e) {
        var f = e.target.closest('.dt-field'); if (f) f.classList.remove('is-invalid');
      });
      on(form, 'change', function (e) {
        var fs = e.target.closest('.dt-form__fieldset'); if (fs) fs.classList.remove('is-invalid');
      });
    });
  }

  /* ------------------------------------------------------------------------
     Reveal on scroll, counters, word highlight
     ------------------------------------------------------------------------ */
  function initReveal() {
    var els = $$('[data-reveal]');
    if (!els.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    els.forEach(function (el) { io.observe(el); });
  }

  function formatNum(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }

  function countUp(el, dur) {
    var target = parseFloat(el.getAttribute('data-dt-count'));
    var d = parseInt(el.getAttribute('data-dt-decimals') || '0', 10);
    if (isNaN(target) || el._dtCounting) return;
    el._dtCounting = true;
    var start = performance.now();
    (function step(now) {
      var p = clamp((now - start) / dur, 0, 1);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = formatNum(target * eased, d);
      if (p < 1) raf(step); else el._dtCounting = false;
    })(start);
  }

  function initCounters() {
    if (reduceMotion) return;
    $$('[data-dt-count]').forEach(function (el) {
      if (isNaN(parseFloat(el.getAttribute('data-dt-count')))) return;
      var done = false;
      var io = whenVisible(el, function (vis) {
        if (!vis || done) return;
        done = true;
        if (io) io.disconnect();
        countUp(el, 1700);
      }, { threshold: 0.4 });
      /* hovering a stat replays its count */
      var host = finePointer && el.closest('.dt-stat');
      if (host) on(host, 'pointerenter', function () { if (done) countUp(el, 1100); });
    });
  }

  function initWords() {
    $$('[data-dt-words]').forEach(function (el) {
      if (reduceMotion) return;
      var words = [];
      (function walk(node, gold) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = doc.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(part)); return; }
              var s = doc.createElement('span');
              s.className = 'dt-w' + (gold ? ' is-gold' : '');
              s.textContent = part;
              frag.appendChild(s);
              words.push(s);
            });
            n.parentNode.replaceChild(frag, n);
          } else if (n.nodeType === 1) {
            walk(n, gold || n.tagName === 'EM');
          }
        });
      })(el, false);
      onScroll(function () {
        var r = el.getBoundingClientRect(), vh = window.innerHeight;
        var p = clamp((vh * 0.88 - r.top) / (r.height + vh * 0.3), 0, 1);
        var n = Math.round(p * words.length);
        for (var i = 0; i < words.length; i++) words[i].classList.toggle('is-on', i < n);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Pointer effects: spotlight, parallax, spotlight cards, magnetic buttons
     ------------------------------------------------------------------------ */
  function initPointerFx() {
    if (!finePointer || reduceMotion) return;

    $$('[data-dt-spotlight]').forEach(function (sec) {
      var engine = $('[data-dt-engine]', sec);
      var queued = false, ev = null, rect = null;
      /* measure once per hover/scroll instead of on every move (no forced layout per frame) */
      on(sec, 'pointerenter', function () { rect = null; });
      on(window, 'scroll', function () { rect = null; }, { passive: true });
      on(window, 'resize', function () { rect = null; });
      on(sec, 'pointermove', function (e) {
        ev = e;
        if (queued) return;
        queued = true;
        raf(function () {
          queued = false;
          var r = rect || (rect = sec.getBoundingClientRect());
          var nx = ((ev.clientX - r.left) / r.width - 0.5).toFixed(3);
          var ny = ((ev.clientY - r.top) / r.height - 0.5).toFixed(3);
          sec.style.setProperty('--sx', (ev.clientX - r.left) + 'px');
          sec.style.setProperty('--sy', (ev.clientY - r.top) + 'px');
          sec.style.setProperty('--hx', nx); /* -0.5..0.5, used for layer parallax */
          sec.style.setProperty('--hy', ny);
          if (engine) { engine.style.setProperty('--mx', nx); engine.style.setProperty('--my', ny); }
        });
      });
      on(sec, 'pointerleave', function () {
        sec.style.setProperty('--hx', 0); sec.style.setProperty('--hy', 0);
        if (engine) { engine.style.setProperty('--mx', 0); engine.style.setProperty('--my', 0); }
      });
    });

    $$('[data-dt-spotlight-cards]').forEach(function (wrap) {
      var cev = null, cq = false;
      on(wrap, 'pointermove', function (e) {
        cev = e;
        if (cq) return;
        cq = true;
        raf(function () {
          cq = false;
          var e = cev;
          var card = e.target.closest('[data-dt-spotlight-cards] > *');
          if (!card || card.parentElement !== wrap) return;
          var r = card.getBoundingClientRect();
          card.style.setProperty('--px', (e.clientX - r.left) + 'px');
          card.style.setProperty('--py', (e.clientY - r.top) + 'px');
          card.style.setProperty('--nx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
          card.style.setProperty('--ny', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
        });
      }, { passive: true });
      on(wrap, 'pointerout', function (e) {
        var card = e.target.closest('[data-dt-spotlight-cards] > *');
        if (card && card.parentElement === wrap && !card.contains(e.relatedTarget)) {
          card.style.setProperty('--nx', 0); card.style.setProperty('--ny', 0);
        }
      });
    });

    /* Individual `translate` (not `transform`) so the pull composes with hover and :active scaling */
    $$('[data-dt-magnetic]').forEach(function (btn) {
      var r = null, bev = null, bq = false, inside = false;
      on(btn, 'pointerenter', function () { inside = true; r = null; });
      on(btn, 'pointermove', function (e) {
        bev = e;
        if (bq) return;
        bq = true;
        raf(function () {
          bq = false;
          if (!inside) return;
          /* measure once per hover: the pull itself moves the button, so re-measuring chases it */
          if (!r) r = btn.getBoundingClientRect();
          var x = (bev.clientX - r.left - r.width / 2) * 0.22;
          var y = (bev.clientY - r.top - r.height / 2) * 0.32;
          btn.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
          btn.style.setProperty('--mgx', (x * 0.45).toFixed(1) + 'px');
          btn.style.setProperty('--mgy', (y * 0.45).toFixed(1) + 'px');
        });
      }, { passive: true });
      on(btn, 'pointerleave', function () {
        inside = false; r = null;
        btn.style.translate = '';
        btn.style.setProperty('--mgx', '0px'); btn.style.setProperty('--mgy', '0px');
      });
    });
  }

  /* ------------------------------------------------------------------------
     Tabs (services explorer) and auto-advancing steps (real-estate funnel)
     ------------------------------------------------------------------------ */
  function selectTab(tabs, tab, focus) {
    tabs.forEach(function (t) {
      var sel = t === tab;
      t.setAttribute('aria-selected', String(sel));
      t.tabIndex = sel ? 0 : -1;
      var p = doc.getElementById(t.getAttribute('aria-controls'));
      if (p) p.classList.toggle('is-active', sel);
    });
    if (focus) tab.focus();
    if (window.innerWidth < 960 && tab.parentElement && tab.parentElement.scrollWidth > tab.parentElement.clientWidth) {
      var list = tab.parentElement;
      list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  function tabKeys(tabs, i, e, select) {
    var n = null, k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowRight') n = (i + 1) % tabs.length;
    else if (k === 'ArrowUp' || k === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    else if (k === 'Home') n = 0;
    else if (k === 'End') n = tabs.length - 1;
    if (n !== null) { e.preventDefault(); select(n, true); }
  }

  function initTabs() {
    $$('[data-dt-tabs]').forEach(function (wrap) {
      var tabs = $$('[role="tab"]', wrap);
      var hover = wrap.hasAttribute('data-dt-tabs-hover') && finePointer;
      tabs.forEach(function (t, i) {
        on(t, 'click', function () { selectTab(tabs, t); });
        on(t, 'keydown', function (e) { tabKeys(tabs, i, e, function (n, f) { selectTab(tabs, tabs[n], f); }); });
        if (hover) {
          var timer;
          on(t, 'mouseenter', function () { timer = setTimeout(function () { selectTab(tabs, t); }, 170); });
          on(t, 'mouseleave', function () { clearTimeout(timer); });
        }
      });
    });
  }

  function initSteps() {
    $$('[data-dt-steps]').forEach(function (wrap) {
      var tabs = $$('[role="tab"]', wrap);
      var idx = 0, visible = false, hovering = false, focused = false;

      function setPaused() { wrap.classList.toggle('is-paused', reduceMotion || !visible || hovering || focused); }
      function restartBar(tab) {
        var bar = $('.dt-steps__bar', tab);
        if (!bar) return;
        bar.style.animation = 'none';
        void bar.offsetWidth;
        bar.style.animation = '';
      }
      function select(n, focus) {
        idx = (n + tabs.length) % tabs.length;
        selectTab(tabs, tabs[idx], focus);
        restartBar(tabs[idx]);
      }
      tabs.forEach(function (t, i) {
        on(t, 'click', function () { select(i); });
        on(t, 'keydown', function (e) { tabKeys(tabs, i, e, select); });
        var bar = $('.dt-steps__bar', t);
        on(bar, 'animationend', function () { if (t.getAttribute('aria-selected') === 'true') select(idx + 1); });
      });
      on(wrap, 'mouseenter', function () { hovering = true; setPaused(); });
      on(wrap, 'mouseleave', function () { hovering = false; setPaused(); });
      on(wrap, 'focusin', function () { focused = true; setPaused(); });
      on(wrap, 'focusout', function (e) { if (!wrap.contains(e.relatedTarget)) { focused = false; setPaused(); } });
      whenVisible(wrap, function (vis) { visible = vis; setPaused(); }, { threshold: 0.35 });
      setPaused();
    });
  }

  /* ------------------------------------------------------------------------
     Lightbox
     ------------------------------------------------------------------------ */
  function initLightbox() {
    var box = $('[data-dt-lightbox-root]');
    if (!box) return;
    var img = $('[data-dt-lightbox-img]', box);
    var cap = $('[data-dt-lightbox-cap]', box);
    var list = [], i = 0, last = null;

    function show(n) {
      i = (n + list.length) % list.length;
      var t = list[i];
      img.src = t.getAttribute('data-dt-lightbox') || t.getAttribute('href');
      img.alt = t.getAttribute('data-caption') || '';
      cap.textContent = t.getAttribute('data-caption') || '';
    }
    function open(trigger) {
      var g = trigger.getAttribute('data-dt-group');
      list = g ? $$('[data-dt-lightbox][data-dt-group="' + g + '"]').filter(function (el) { return !el.closest('[hidden]'); }) : [trigger];
      if (list.indexOf(trigger) < 0) list = [trigger];
      box.classList.toggle('is-single', list.length < 2);
      last = trigger.matches('a[href], button, [tabindex]') ? trigger : doc.activeElement; // focus returns to the opener
      show(list.indexOf(trigger));
      box.classList.add('is-open');
      box.setAttribute('aria-hidden', 'false');
      lock(true);
      var c = $('[data-dt-close]', box);
      if (c) c.focus({ preventScroll: true });
    }
    function close() {
      box.classList.remove('is-open');
      box.setAttribute('aria-hidden', 'true');
      lock(false);
      if (last && last.focus) last.focus({ preventScroll: true });
    }
    on(doc, 'click', function (e) {
      var t = e.target.closest('[data-dt-lightbox]');
      if (t) { e.preventDefault(); open(t); }
    });
    on($('[data-dt-close]', box), 'click', close);
    on($('[data-dt-prev]', box), 'click', function () { show(i - 1); });
    on($('[data-dt-next]', box), 'click', function () { show(i + 1); });
    on(box, 'click', function (e) { if (e.target === box) close(); });
    on(box, 'keydown', function (e) {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft' && list.length > 1) show(i - 1);
      else if (e.key === 'ArrowRight' && list.length > 1) show(i + 1);
      else trapFocus(box, e);
    });
    var sx = null;
    on(box, 'pointerdown', function (e) { sx = e.clientX; });
    on(box, 'pointerup', function (e) {
      if (sx === null || list.length < 2) return;
      var dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) > 60) show(dx < 0 ? i + 1 : i - 1);
    });
  }

  /* ------------------------------------------------------------------------
     Lead calculator
     ------------------------------------------------------------------------ */
  function initCalc() {
    var card = $('[data-dt-calc]');
    if (!card) return;
    var inputs = {};
    $$('[data-calc]', card).forEach(function (el) { inputs[el.getAttribute('data-calc')] = el; });
    function out(k) { return $('[data-calc-out="' + k + '"]', card); }
    function res(k) { return $('[data-calc-res="' + k + '"]', card); }
    function aed(n) { return 'AED ' + Math.round(n).toLocaleString('en-US'); }
    function fill(el) {
      var p = (el.value - el.min) / (el.max - el.min) * 100;
      el.style.setProperty('--p', p + '%');
    }
    var latest = {};
    function calc() {
      var b = +inputs.budget.value, cpl = +inputs.cpl.value;
      var meet = +inputs.meet.value / 100, close = +inputs.close.value / 100, comm = +inputs.comm.value;
      var leads = b / cpl, meetings = leads * meet, deals = meetings * close, revenue = deals * comm;
      out('budget').textContent = aed(b);
      out('cpl').textContent = aed(cpl);
      out('meet').textContent = Math.round(meet * 100) + '%';
      out('close').textContent = Math.round(close * 100) + '%';
      out('comm').textContent = aed(comm);
      res('leads').textContent = Math.round(leads).toLocaleString('en-US');
      res('meetings').textContent = Math.round(meetings).toLocaleString('en-US');
      res('deals').textContent = deals.toFixed(1);
      res('revenue').textContent = aed(revenue);
      res('roas').textContent = (revenue / b).toFixed(1) + '×';
      Object.keys(inputs).forEach(function (k) { fill(inputs[k]); });
      latest = { b: b, cpl: cpl, leads: leads, meetings: meetings };
    }
    Object.keys(inputs).forEach(function (k) { on(inputs[k], 'input', calc); });
    calc();
    calcNote = function () {
      return 'Lead calculator: ' + aed(latest.b) + ' monthly budget at ' + aed(latest.cpl) + ' per lead ≈ ' +
        Math.round(latest.leads) + ' leads and ' + Math.round(latest.meetings) + ' meetings per month. I would like a real forecast.';
    };
  }

  /* ------------------------------------------------------------------------
     Testimonials carousel (native scroll-snap + buttons, drag, autoplay)
     ------------------------------------------------------------------------ */
  function initCarousels() {
    $$('[data-dt-carousel]').forEach(function (wrap) {
      var track = $('[data-dt-carousel-track]', wrap);
      var prev = $('[data-dt-carousel-prev]', wrap);
      var next = $('[data-dt-carousel-next]', wrap);
      var bar = $('[data-dt-carousel-progress]', wrap);
      if (!track) return;

      function stepSize() {
        var c = track.firstElementChild;
        var gap = parseFloat(getComputedStyle(track).columnGap) || 18;
        return c ? c.getBoundingClientRect().width + gap : 320;
      }
      function update() {
        var max = track.scrollWidth - track.clientWidth;
        var x = max > 0 ? track.scrollLeft / max : 0;
        var w = clamp(track.clientWidth / track.scrollWidth * 100, 8, 100);
        if (bar) {
          bar.style.setProperty('--w', w + '%');
          bar.style.setProperty('--x', (x * (100 - w) / w * 100).toFixed(2));
        }
        if (prev) prev.disabled = track.scrollLeft < 4;
        if (next) next.disabled = track.scrollLeft > max - 4;
      }
      var behavior = reduceMotion ? 'auto' : 'smooth';
      on(prev, 'click', function () { track.scrollBy({ left: -stepSize(), behavior: behavior }); });
      on(next, 'click', function () { track.scrollBy({ left: stepSize(), behavior: behavior }); });
      var q = false;
      on(track, 'scroll', function () { if (!q) { q = true; raf(function () { q = false; update(); }); } }, { passive: true });
      on(window, 'resize', update);
      update();

      on(track, 'keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); track.scrollBy({ left: stepSize(), behavior: behavior }); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: -stepSize(), behavior: behavior }); }
      });

      /* mouse drag */
      var down = false, startX = 0, startL = 0;
      on(track, 'pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        down = true; startX = e.clientX; startL = track.scrollLeft;
      });
      on(window, 'pointermove', function (e) {
        if (!down) return;
        var dx = e.clientX - startX;
        if (Math.abs(dx) > 4) track.classList.add('is-dragging');
        track.scrollLeft = startL - dx;
      });
      on(window, 'pointerup', function () {
        if (!down) return;
        down = false;
        if (track.classList.contains('is-dragging')) {
          var s = stepSize();
          var target = Math.round(track.scrollLeft / s) * s;
          track.classList.remove('is-dragging');
          track.scrollTo({ left: target, behavior: behavior });
        }
      });

      /* autoplay — pauses on hover/focus/touch, off-screen and for reduced motion */
      var paused = false, visible = false, stopped = false;
      on(wrap, 'mouseenter', function () { paused = true; });
      on(wrap, 'mouseleave', function () { paused = false; });
      on(wrap, 'focusin', function () { paused = true; });
      on(wrap, 'focusout', function (e) { if (!wrap.contains(e.relatedTarget)) paused = false; });
      on(track, 'touchstart', function () { stopped = true; }, { passive: true });
      whenVisible(wrap, function (vis) { visible = vis; }, { threshold: 0.3 });
      if (!reduceMotion) {
        setInterval(function () {
          if (paused || !visible || stopped || doc.hidden) return;
          var max = track.scrollWidth - track.clientWidth;
          if (track.scrollLeft >= max - 4) track.scrollTo({ left: 0, behavior: 'smooth' });
          else track.scrollBy({ left: stepSize(), behavior: 'smooth' });
        }, 5500);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Accordion (animated <details>)
     ------------------------------------------------------------------------ */
  function initAccordions() {
    $$('[data-dt-accordion]').forEach(function (acc) {
      var single = acc.hasAttribute('data-dt-accordion-single');
      $$('details', acc).forEach(function (d) {
        var summary = $('summary', d), body = $('.dt-acc__body', d);
        if (!summary || !body) return;
        on(summary, 'click', function (e) {
          if (reduceMotion || !body.animate) {
            if (single && !d.open) $$('details[open]', acc).forEach(function (o) { if (o !== d) o.open = false; });
            return;
          }
          e.preventDefault();
          if (d.open) {
            d.classList.add('is-closing');
            var anim = body.animate([{ height: body.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.2,.7,.2,1)' });
            anim.onfinish = function () { d.open = false; d.classList.remove('is-closing'); };
          } else {
            if (single) $$('details[open]', acc).forEach(function (o) { if (o !== d) o.open = false; });
            d.open = true;
            var h = body.offsetHeight;
            body.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Hero "lead engine": channel highlight, flowing particles, lead toasts
     ------------------------------------------------------------------------ */
  function initEngine() {
    var eng = $('[data-dt-engine]');
    if (!eng) return;
    var group = $('[data-dt-dots]', eng);
    var paths = $$('.dt-engine__path', eng);
    var inPaths = paths.filter(function (p) { return p.getAttribute('data-dir') === 'in'; });
    var outPaths = paths.filter(function (p) { return p.getAttribute('data-dir') === 'out'; });
    var nodes = $$('.dt-engine__node', eng);
    var lens = paths.map(function (p) { return p.getTotalLength(); });
    var hot = null;

    function byCh(list, ch) { return list.filter(function (p) { return p.getAttribute('data-ch') === ch; })[0]; }
    function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
    function len(p) { return lens[paths.indexOf(p)]; }

    function setHot(ch) {
      hot = ch;
      eng.classList.toggle('is-focus', !!ch);
      paths.forEach(function (p) { p.classList.toggle('is-hot', !!ch && p.getAttribute('data-ch') === ch); });
      nodes.forEach(function (n) { n.classList.toggle('is-hot', !!ch && n.getAttribute('data-ch') === ch); });
    }
    nodes.forEach(function (n) {
      var ch = n.getAttribute('data-ch');
      on(n, 'mouseenter', function () { setHot(ch); });
      on(n, 'mouseleave', function () { setHot(null); });
      on(n, 'focus', function () { setHot(ch); });
      on(n, 'blur', function () { setHot(null); });
      on(n, 'click', function () { for (var k = 0; k < 4; k++) setTimeout(function () { spawn(); }, k * 120); });
    });

    if (reduceMotion || !group) return;

    var dots = [], running = false, last = 0, acc = 0;
    var SVGNS = 'http://www.w3.org/2000/svg';

    function spawn() {
      if (dots.length > 16) return;
      var inP = hot && byCh(inPaths, hot) ? byCh(inPaths, hot) : pick(inPaths);
      var outP = hot && byCh(outPaths, hot) ? byCh(outPaths, hot) : pick(outPaths);
      var c = doc.createElementNS(SVGNS, 'circle');
      c.setAttribute('r', '3.4');
      c.setAttribute('class', 'dt-engine__dot');
      group.appendChild(c);
      dots.push({ el: c, path: inP, out: outP, t: 0, stage: 0, speed: 0.5 + Math.random() * 0.35 });
    }
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

    function frame(now) {
      if (!running) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      acc += dt;
      if (acc > (hot ? 0.16 : 0.38)) { acc = 0; spawn(); }
      for (var i = dots.length - 1; i >= 0; i--) {
        var d = dots[i];
        d.t += dt * d.speed;
        if (d.t >= 1) {
          if (d.stage === 0) { d.stage = 1; d.t = 0; d.path = d.out; }
          else { group.removeChild(d.el); dots.splice(i, 1); continue; }
        }
        var pt = d.path.getPointAtLength(len(d.path) * ease(d.t));
        d.el.setAttribute('cx', pt.x.toFixed(1));
        d.el.setAttribute('cy', pt.y.toFixed(1));
        var o = d.stage === 0 ? Math.min(1, d.t * 6) : (d.t > 0.8 ? (1 - d.t) / 0.2 : 1);
        d.el.setAttribute('opacity', o.toFixed(2));
      }
      raf(frame);
    }

    /* lead toast */
    var toast = $('[data-dt-toast]', eng);
    var msgs = [
      { i: 'fa-brands fa-meta', t: 'New enquiry · Meta lead form', s: '2-bed off-plan · sent to CRM', ch: 'meta' },
      { i: 'fa-brands fa-google', t: 'Form submitted · Google Search', s: 'Villa enquiry · agent notified', ch: 'google' },
      { i: 'fa-solid fa-magnifying-glass-chart', t: 'Call click · SEO landing page', s: 'Downtown apartment · logged in CRM', ch: 'seo' },
      { i: 'fa-brands fa-instagram', t: 'New DM · Instagram', s: 'Payment plan question · WhatsApp sent', ch: 'social' }
    ];
    var mi = 0, toastTimer = null;
    function cycleToast() {
      if (!toast) return;
      toast.classList.add('is-swapping');
      setTimeout(function () {
        mi = (mi + 1) % msgs.length;
        var m = msgs[mi];
        $('[data-dt-toast-icon]', toast).className = m.i;
        $('[data-dt-toast-title]', toast).textContent = m.t;
        $('[data-dt-toast-sub]', toast).textContent = m.s;
        toast.classList.remove('is-swapping');
      }, 450);
    }

    whenVisible(eng, function (vis) {
      if (vis && !running) {
        running = true; last = 0; raf(frame);
        toastTimer = setInterval(function () { if (!doc.hidden) cycleToast(); }, 3600);
      } else if (!vis && running) {
        running = false; clearInterval(toastTimer);
      }
    }, { threshold: 0.05 });
  }

  /* ------------------------------------------------------------------------
     Process timeline progress
     ------------------------------------------------------------------------ */
  function initProcess() {
    $$('[data-dt-process]').forEach(function (list) {
      var line = $('.dt-process__line', list);
      var cards = $$('.dt-process__card', list);
      var current = null;
      if (!line) return;
      onScroll(function () {
        var vh = window.innerHeight;
        var r = list.getBoundingClientRect();
        /* the card nearest the middle of the screen is the "current" step */
        var best = null, bestD = Infinity;
        if (r.bottom > 0 && r.top < vh) {
          cards.forEach(function (c) {
            var cr = c.getBoundingClientRect();
            var d = Math.abs(cr.top + cr.height / 2 - vh * 0.55);
            if (d < bestD) { bestD = d; best = c; }
          });
        }
        line.style.setProperty('--progress', clamp((vh * 0.62 - r.top) / r.height, 0, 1).toFixed(3));
        if (best !== current) {
          if (current) current.classList.remove('is-current');
          if (best) best.classList.add('is-current');
          current = best;
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Floating dock: back-to-top progress ring, compact WhatsApp pill
     ------------------------------------------------------------------------ */
  function initDock() {
    var dock = $('.dt-dock');
    var ring = $('[data-dt-progress-ring]');
    var topBtn = $('[data-dt-top]');
    var bar = $('.dt-actionbar');
    var footer = $('.dt-footer');
    var C = 131.95;
    if (dock) {
      onScroll(function () {
        var y = window.scrollY;
        var max = root.scrollHeight - window.innerHeight;
        var p = max > 0 ? y / max : 0;
        if (ring) ring.style.strokeDashoffset = (C * (1 - p)).toFixed(2);
        dock.classList.toggle('has-top', y > 700);
      });
    }
    on(topBtn, 'click', function () { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); });
    if (bar && footer) {
      whenVisible($('.dt-footer__bottom') || footer, function (vis) { bar.classList.toggle('is-hidden', vis); }, { threshold: 0 });
    }
  }

  /* ------------------------------------------------------------------------
     Marquee (clone the list once so the loop is seamless)
     ------------------------------------------------------------------------ */
  /* The strip is moved by JS rather than a CSS animation so it can react to the
     page: scrolling speeds it up and points it the way you scroll, hovering
     slows it to a crawl, and it stops while off-screen. */
  function initMarquee() {
    if (reduceMotion) return;
    var items = [];
    $$('[data-dt-marquee]').forEach(function (m) {
      var track = $('.dt-marquee__track', m);
      var list = track && $('.dt-marquee__list', track);
      if (!list) return;
      var clone = list.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      $$('img', clone).forEach(function (img) { img.alt = ''; img.loading = 'lazy'; });
      track.appendChild(clone);
      m.classList.add('is-ready', 'is-js');
      var secs = parseFloat(getComputedStyle(m).getPropertyValue('--dt-marquee-s')) || 70;
      var it = { m: m, track: track, x: 0, w: 0, secs: secs, rate: 1, hover: false, visible: false,
        side: m.classList.contains('dt-marquee--reverse') ? -1 : 1 };
      on(m, 'pointerenter', function (e) { if (e.pointerType === 'mouse') it.hover = true; });
      on(m, 'pointerleave', function () { it.hover = false; });
      whenVisible(m, function (vis) { it.visible = vis; if (vis) start(); }, { threshold: 0 });
      items.push(it);
    });
    if (!items.length) return;

    function measure() { items.forEach(function (it) { it.w = it.track.scrollWidth / 2; }); }
    measure();
    on(window, 'resize', measure);

    var dir = 1, boost = 0, running = false, last = 0;
    var lastY = window.scrollY, lastT = performance.now();
    function frame(now) {
      var dt = last ? Math.min(64, now - last) : 16;
      last = now;
      boost *= Math.pow(0.9, dt / 16.7);
      if (boost < 0.02) boost = 0;
      var any = false;
      items.forEach(function (it) {
        if (!it.visible || !it.w) return;
        any = true;
        var target = dir * ((it.hover ? 0.12 : 1) + boost);
        it.rate += (target - it.rate) * Math.min(1, dt / 140);
        it.x -= it.rate * it.side * (it.w / (it.secs * 1000)) * dt;
        if (it.x <= -it.w) it.x += it.w; else if (it.x > 0) it.x -= it.w;
        it.track.style.transform = 'translate3d(' + it.x.toFixed(2) + 'px,0,0)';
      });
      if (any) raf(frame); else { running = false; last = 0; }
    }
    function start() { if (!running) { running = true; raf(frame); } }

    onScroll(function () {
      var now = performance.now(), y = window.scrollY, dy = y - lastY, dt = Math.max(8, now - lastT);
      lastY = y; lastT = now;
      if (!dy) return;
      dir = dy > 0 ? 1 : -1;
      boost = Math.min(9, Math.max(boost, Math.abs(dy) / dt * 4));
    });
  }

  /* ------------------------------------------------------------------------
     Filters (services directory, projects, team)
     ------------------------------------------------------------------------ */
  function initFilters() {
    $$('[data-dt-filter]').forEach(function (wrap) {
      var btns = $$('[data-dt-filter-btn]', wrap);
      var search = $('[data-dt-filter-search]', wrap);
      var items = $$('[data-dt-filter-item]', wrap);
      var count = $('[data-dt-filter-count]', wrap);
      var empty = $('[data-dt-filter-empty]', wrap);
      var groups = $$('[data-dt-filter-group]', wrap);
      var useHash = wrap.hasAttribute('data-dt-filter-hash');
      var cat = 'all', q = '';

      function apply() {
        var n = 0;
        items.forEach(function (it) {
          var cats = (it.getAttribute('data-cat') || '').split(/\s+/);
          var text = (it.getAttribute('data-text') || it.textContent || '').toLowerCase();
          var show = (cat === 'all' || cats.indexOf(cat) > -1) && (!q || text.indexOf(q) > -1);
          it.hidden = !show;
          if (show) n++;
        });
        groups.forEach(function (g) {
          g.hidden = !$$('[data-dt-filter-item]', g).some(function (it) { return !it.hidden; });
        });
        if (count) count.textContent = n;
        if (empty) empty.hidden = n > 0;
      }
      function choose(b, fromHash) {
        cat = b.getAttribute('data-dt-filter-btn');
        btns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        apply();
        if (useHash && !fromHash && window.history && history.replaceState) {
          history.replaceState(null, '', cat === 'all' ? location.pathname + location.search : '#' + cat);
        }
      }
      btns.forEach(function (b) { on(b, 'click', function () { choose(b); }); });
      on(search, 'input', function () { q = search.value.trim().toLowerCase(); apply(); });
      $$('[data-dt-filter-reset]', wrap).forEach(function (r) {
        on(r, 'click', function () {
          if (search) search.value = '';
          q = '';
          var all = btns.filter(function (b) { return b.getAttribute('data-dt-filter-btn') === 'all'; })[0];
          if (all) choose(all); else apply();
        });
      });
      if (useHash && location.hash) {
        var hb = btns.filter(function (b) { return b.getAttribute('data-dt-filter-btn') === location.hash.slice(1); })[0];
        if (hb) {
          choose(hb, true);
          setTimeout(function () { wrap.scrollIntoView({ block: 'start' }); }, 60); // shared filtered link: show the results
        }
      }
      apply();
    });
  }

  /* ------------------------------------------------------------------------
     Articles: plain-text formatting, table of contents, reading progress, share
     ------------------------------------------------------------------------ */
  /* Most posts are stored as plain text: "### Heading" lines (already turned into <h3> by the model),
     "•<tab>Label: text" bullets and short "1. Sub heading" lines. Turn that into real paragraphs and lists. */
  function labelled(text) { return text.replace(/^([^:<]{2,60}):\s+/, '<strong>$1:</strong> '); }
  /* "Smart Warehousing: Automated systems ..." -> bold the short label */
  function boldLead(text) {
    return text.replace(/^([A-Z][^:<,]{1,48}):\s+(?=\S)/, function (m, label) {
      return label.split(/\s+/).length <= 5 ? '<strong>' + label + ':</strong> ' : m;
    });
  }
  /* A short Title Case line with no closing punctuation, e.g. "The Future of AI-Powered Automation" */
  function isTitleLine(line) {
    if (/[<>]/.test(line) || line.length > 80 || /[.,;:!]$/.test(line) || !/^[A-Z0-9"“]/.test(line)) return false;
    var words = line.split(/\s+/);
    if (words.length < 3 || words.length > 12) return false;
    var long = words.filter(function (w) { return w.replace(/[^A-Za-z]/g, '').length >= 4; });
    var caps = long.filter(function (w) { return /^[^A-Za-z]*[A-Z]/.test(w); });
    return long.length > 0 && caps.length / long.length >= 0.7;
  }

  function paragraphize(el) {
    var html = el.innerHTML.trim();
    if (/^<ul>/i.test(html) && /<\/ul>$/i.test(html)) html = html.slice(4, -5); // news wraps everything in one <ul>
    var out = [], inList = false;
    function endList() { if (inList) { out.push('</ul>'); inList = false; } }
    function startList() { if (!inList) { out.push('<ul>'); inList = true; } }
    html.split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim();
      if (!line) { endList(); return; }
      if (/^<li[\s>]/i.test(line)) { startList(); out.push(line); return; }
      var bullet = line.match(/^(?:[•·▪●]|&bull;|[-*](?=\s))\s*(.+)$/);
      if (bullet) { startList(); out.push('<li>' + labelled(bullet[1]) + '</li>'); return; }
      endList();
      if (/^<\/?(h[1-6]|ul|ol|table|thead|tbody|tr|blockquote|div|p|figure|img|hr|section|pre|iframe)\b/i.test(line)) { out.push(line); return; }
      var md = line.match(/^(#{1,6})\s+(.+)$/); // markdown heading the model did not convert (indented line)
      if (md) { var lv = Math.min(Math.max(md[1].length, 2), 4); out.push('<h' + lv + '>' + md[2] + '</h' + lv + '>'); return; }
      if (/^\d+[.)]\s+[^<]{2,70}$/.test(line) && !/[.!?:]$/.test(line)) { out.push('<h4>' + line + '</h4>'); return; }
      if (isTitleLine(line)) { out.push('<h3>' + line + '</h3>'); return; }
      if (/:$/.test(line) && line.length <= 70 && !/[<>]/.test(line)) { out.push('<p><strong>' + line + '</strong></p>'); return; }
      out.push('<p>' + boldLead(line) + '</p>');
    });
    endList();
    el.innerHTML = out.join('\n');
    el.classList.remove('dt-prose--plain');
  }

  /* Rich-text posts where markdown was pasted without line breaks:
     "... you need. ### Why It Matters Dubai is a hub ... to: • Label: text. • Label: text. ## Next ..."
     Split at the markers, turn bullets into a list and work out where each inline heading ends. */
  var SMALL_W = /^(a|an|the|and|or|but|nor|for|so|yet|in|on|at|to|of|by|with|from|into|onto|over|per|via|vs|as|your|our|their|its|my)$/;
  var STARTER_W = /^(a|an|the|at|in|on|with|as|for|by|from|our|we|this|these|here|when|if|whether|it|you)$/;
  function bareWord(w) { return w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''); }
  function normWord(w) { return bareWord(w).toLowerCase(); }
  function isCapWord(w) { return /^[A-Z0-9]/.test(bareWord(w)); }
  function appearsEarlier(words, from, to) {
    var phrase = ' ' + words.slice(from, to + 1).map(normWord).join(' ') + ' ';
    return (' ' + words.slice(0, from).map(normWord).join(' ') + ' ').indexOf(phrase) > -1;
  }
  /* Index of the first body word after an inline heading, or -1 when it cannot be told apart */
  function headingEnd(words) {
    var n = Math.min(words.length, 20), stop = -1, punct = false, i, j;
    for (i = 1; i < n; i++) {
      var w = words[i], b = bareWord(w);
      if (!b) continue;
      if (/[?!]$/.test(w)) return i + 1;                        // "Why choose us? We ..."
      if (/^[a-z]/.test(b) && !SMALL_W.test(b)) { stop = i; break; } // first ordinary lower-case word: a sentence has begun
      if (/[,;.]$/.test(w)) { stop = i; punct = true; break; }
    }
    if (stop < 1) return -1;
    if (punct && isCapWord(words[stop])) {                       // "Approach At Delemon Technology, creativity ..."
      for (j = stop; j >= Math.max(1, stop - 4); j--) if (STARTER_W.test(normWord(words[j]))) return j;
      j = stop;
    } else {
      j = stop - 1;                                              // back over "a", "the" ... to the sentence's first word
      while (j > 0 && !isCapWord(words[j])) j--;
    }
    if (j < 1) return -1;
    var last = j, extended = false;
    while (j > 1 && isCapWord(words[j - 1]) && appearsEarlier(words, j - 1, last)) { j--; extended = true; } // "... in Dubai Delemon Technology is"
    if (j > 1 && isCapWord(words[j - 1]) && STARTER_W.test(normWord(words[j - 1]))) j--;
    else if (extended && j > 1 && isCapWord(words[j - 1]) && /ing$/.test(bareWord(words[j - 1])) && !appearsEarlier(words, j - 1, j - 1)) j--; // "Choosing Delemon Technology as ..."
    return j;
  }
  function splitInlineHeading(text, tag) {
    var words = text.trim().split(/\s+/);
    var cut = /</.test(words.slice(0, 20).join(' ')) ? -1 : headingEnd(words);
    if (cut < 2 || cut > 14) return '<p>' + text.trim() + '</p>';     // not sure: keep it as a paragraph, marker removed
    var rest = words.slice(cut).join(' ');
    return '<' + tag + '>' + words.slice(0, cut).join(' ') + '</' + tag + '>' + (rest ? '<p>' + rest + '</p>' : '');
  }
  function repairInlineMarkdown(art) {
    Array.prototype.slice.call(art.children).forEach(function (blk) {
      if (!/^(P|DIV)$/.test(blk.tagName) || !/(^|\s)#{2,6}\s|\s•\s/.test(blk.textContent)) return;
      var html = blk.innerHTML
        .replace(/\s*(#{2,6})\s+/g, function (m, h) { return '\u0000H' + h.length + '\u0001'; })
        .replace(/\s*•\s*/g, '\u0000B\u0001')
        .replace(/([.:!?])\s+(\d{1,2}\.\s+)(?=[A-Z])/g, '$1\u0000N\u0001$2');
      var out = [], inList = false;
      html.split('\u0000').forEach(function (piece, idx) {
        var type = 'P', body = piece;
        if (idx > 0) { var k = piece.indexOf('\u0001'); type = piece.slice(0, k); body = piece.slice(k + 1); }
        if (!body.trim()) return;
        if (type === 'B') { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + labelled(body.trim()) + '</li>'); return; }
        if (inList) { out.push('</ul>'); inList = false; }
        if (type === 'P') { out.push('<p>' + body.trim() + '</p>'); return; }
        var level = type === 'N' || /^\s*\d{1,2}\.\s/.test(body) ? 4 : Math.min(Math.max(+type.slice(1), 2), 4);
        out.push(splitInlineHeading(body, 'h' + level));
      });
      if (inList) out.push('</ul>');
      var tpl = doc.createElement('template');
      tpl.innerHTML = out.join('');
      blk.parentNode.replaceChild(tpl.content, blk);
    });
  }

  function slugify(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); }

  function initArticle() {
    var art = $('[data-dt-article]');
    if (!art) return;
    if (art.hasAttribute('data-plain')) paragraphize(art);
    else repairInlineMarkdown(art);

    var tocWrap = $('[data-dt-toc-wrap]');
    var toc = $('[data-dt-toc]');
    var heads = $$('h2, h3', art).filter(function (h) { return h.textContent.trim().length > 1; });
    if (toc && heads.length >= 2) {
      var links = [], seenH2 = false;
      heads.forEach(function (h, i) {
        if (!h.id) h.id = 's' + (i + 1) + '-' + slugify(h.textContent);
        var li = doc.createElement('li');
        var a = doc.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.textContent.trim();
        if (h.tagName === 'H2') seenH2 = true;
        else if (seenH2) li.className = 'is-sub'; // only indent an H3 that sits under an H2
        li.appendChild(a);
        toc.appendChild(li);
        links.push(a);
      });
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id); });
          });
        }, { rootMargin: '-20% 0px -70% 0px' });
        heads.forEach(function (h) { io.observe(h); });
      }
    } else if (tocWrap) {
      tocWrap.hidden = true;
    }

    var bar = $('[data-dt-read-progress]');
    if (bar) {
      onScroll(function () {
        var r = art.getBoundingClientRect();
        var total = r.height - window.innerHeight * 0.5;
        var p = clamp((window.innerHeight * 0.25 - r.top) / (total > 0 ? total : 1), 0, 1);
        bar.style.transform = 'scaleX(' + p.toFixed(3) + ')';
      });
    }

    $$('[data-dt-copy]').forEach(function (b) {
      on(b, 'click', function () {
        var label = $('span', b);
        var done = function () {
          b.classList.add('is-done');
          if (label) { var old = label.textContent; label.textContent = 'Link copied'; setTimeout(function () { label.textContent = old; b.classList.remove('is-done'); }, 2000); }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(done, function () {});
      });
    });
    $$('[data-dt-share]').forEach(function (b) {
      if (!navigator.share) { b.hidden = true; return; }
      on(b, 'click', function () { navigator.share({ title: doc.title, url: location.href }).catch(function () {}); });
    });
  }

  /* ------------------------------------------------------------------------
     Simple client-side search over cards (blog / news page)
     ------------------------------------------------------------------------ */
  function initCardSearch() {
    $$('[data-dt-card-search]').forEach(function (input) {
      var scope = doc.getElementById(input.getAttribute('data-dt-card-search'));
      if (!scope) return;
      var cards = $$('[data-dt-card]', scope);
      var empty = $('[data-dt-card-empty]', scope.parentElement);
      on(input, 'input', function () {
        var q = input.value.trim().toLowerCase(), n = 0;
        cards.forEach(function (c) {
          var show = !q || c.textContent.toLowerCase().indexOf(q) > -1;
          c.hidden = !show;
          if (show) n++;
        });
        if (empty) empty.hidden = n > 0;
      });
    });
  }

  /* ------------------------------------------------------------------------
     Careers: "Apply" buttons pick the role in the application form
     ------------------------------------------------------------------------ */
  function initApply() {
    var form = $('[data-dt-apply-form]');
    if (!form) return;
    on(doc, 'click', function (e) {
      var b = e.target.closest('[data-dt-apply]');
      if (!b) return;
      e.preventDefault();
      var host = form.closest('[data-dt-form-host]');
      resetFormHost(host);
      var role = $('select[name="role"]', form);
      if (role) role.value = b.getAttribute('data-dt-apply');
      var subject = $('input[name="subject"]', form);
      if (subject && role) subject.value = 'Job application: ' + role.value;
      (host || form).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      var name = $('input[name="name"]', form);
      if (name) setTimeout(function () { name.focus({ preventScroll: true }); }, reduceMotion ? 0 : 600);
    });
    var roleSel = $('select[name="role"]', form);
    on(roleSel, 'change', function () {
      var subject = $('input[name="subject"]', form);
      if (subject) subject.value = 'Job application: ' + roleSel.value;
    });
  }

  /* ------------------------------------------------------------------------
     Split headings: each word rises out of a mask when the heading is revealed
     ------------------------------------------------------------------------ */
  function initSplit() {
    if (reduceMotion) return;
    $$('[data-dt-split]').forEach(function (el) {
      var i = 0;
      (function walk(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            if (!n.textContent.trim()) return;
            var frag = doc.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(part)); return; }
              var w = doc.createElement('span');
              var inner = doc.createElement('span');
              w.className = 'dt-splittext__w';
              inner.className = 'dt-splittext__i';
              inner.style.setProperty('--i', i++);
              inner.textContent = part;
              w.appendChild(inner);
              frag.appendChild(w);
            });
            n.parentNode.replaceChild(frag, n);
          } else if (n.nodeType === 1 && !/^(br|svg|img|i)$/i.test(n.tagName)) {
            walk(n);
          }
        });
      })(el);
      el.classList.add('dt-splittext'); /* not .dt-split, which is the two-column layout on inner pages */
      if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', 'split'); /* picked up by initReveal */
    });
  }

  /* ------------------------------------------------------------------------
     Scroll progress: [data-dt-progress] gets --p from 0 to 1, and CSS maps it
     to movement. Modes: "through" (default; enters at the bottom, leaves at
     the top), "in" (top reaches the bottom of the screen until the element is
     fully on screen) and "out" (top of the screen until it has scrolled away).
     ------------------------------------------------------------------------ */
  function initScrollFx() {
    if (reduceMotion) return;
    var items = $$('[data-dt-progress]').map(function (el) {
      return { el: el, mode: el.getAttribute('data-dt-progress') || 'through', p: -1 };
    });
    if (!items.length) return;
    var rects = [];
    onScroll(function () {
      var vh = window.innerHeight, i, it, r, p;
      for (i = 0; i < items.length; i++) rects[i] = items[i].el.getBoundingClientRect(); /* read everything, then write */
      for (i = 0; i < items.length; i++) {
        it = items[i]; r = rects[i];
        if (!r.height) continue;
        if (it.mode === 'out') p = -r.top / r.height;
        else if (it.mode === 'in') p = (vh - r.top) / r.height;
        else p = (vh - r.top) / (vh + r.height);
        p = Math.round(clamp(p, 0, 1) * 1000) / 1000;
        if (p !== it.p) { it.p = p; it.el.style.setProperty('--p', p); }
      }
    });
  }

  /* ------------------------------------------------------------------------
     3D tilt with a light glare that follows the pointer. Uses the individual
     `rotate` property so it composes with reveal and hover transforms.
     ------------------------------------------------------------------------ */
  function initTilt() {
    if (!finePointer || reduceMotion) return;
    $$('[data-dt-tilt]').forEach(function (el) {
      var max = parseFloat(el.getAttribute('data-dt-tilt')) || 6;
      var glare = doc.createElement('span');
      glare.className = 'dt-tilt__glare';
      glare.setAttribute('aria-hidden', 'true');
      el.appendChild(glare);
      el.classList.add('dt-tilt');
      if (el.parentElement && !el.parentElement.style.perspective) el.parentElement.style.perspective = '1300px';

      var tx = 0, ty = 0, cx = 0, cy = 0, running = false;
      function frame() {
        cx += (tx - cx) * 0.14;
        cy += (ty - cy) * 0.14;
        var done = Math.abs(tx - cx) < 0.0015 && Math.abs(ty - cy) < 0.0015;
        if (done) { cx = tx; cy = ty; }
        var mag = Math.sqrt(cx * cx + cy * cy);
        /* the side under the pointer lifts towards the viewer */
        el.style.rotate = mag < 0.002 ? '' : cy.toFixed(4) + ' ' + (-cx).toFixed(4) + ' 0 ' + (mag * 2 * max).toFixed(2) + 'deg';
        el.style.setProperty('--tx', cx.toFixed(3));
        el.style.setProperty('--ty', cy.toFixed(3));
        if (done) running = false; else raf(frame);
      }
      function kick() { if (!running) { running = true; raf(frame); } }
      on(el, 'pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = el.getBoundingClientRect();
        tx = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
        ty = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
        el.style.setProperty('--gx', ((tx + 0.5) * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', ((ty + 0.5) * 100).toFixed(1) + '%');
        el.classList.add('is-tilting');
        kick();
      });
      on(el, 'pointerleave', function () { tx = 0; ty = 0; el.classList.remove('is-tilting'); kick(); });
    });
  }

  /* ------------------------------------------------------------------------
     Custom cursor (every page, mouse only): a dot that tracks the pointer
     exactly and a ring that trails it, grows over anything clickable and shows
     a label from [data-cursor]. Text fields and iframes keep the system cursor.
     ------------------------------------------------------------------------ */
  function initCursor() {
    if (!finePointer || reduceMotion) return;
    var ring = doc.createElement('div');
    var dot = doc.createElement('div');
    var label = doc.createElement('span');
    ring.className = 'dt-cursor-ring';
    dot.className = 'dt-cursor-dot';
    label.className = 'dt-cursor-ring__label';
    ring.setAttribute('aria-hidden', 'true');
    dot.setAttribute('aria-hidden', 'true');
    ring.appendChild(label);
    doc.body.appendChild(ring);
    doc.body.appendChild(dot);

    var HOVER = 'a[href], button:not(:disabled), summary, label[for], [role="tab"], input[type="range"], input[type="checkbox"], input[type="radio"], [data-dt-lightbox]';
    var NATIVE = 'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, iframe, [contenteditable="true"]';
    var mx = 0, my = 0, rx = 0, ry = 0, running = false, shown = false, lastT = 0, dotX = NaN, dotY = NaN;

    function setState(cls, on_) { ring.classList.toggle(cls, on_); dot.classList.toggle(cls, on_); }
    function placeDot() {
      if (mx === dotX && my === dotY) return;
      dotX = mx; dotY = my;
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0) translate(-50%,-50%)';
    }
    /* One rAF loop moves the dot and the ring together, in step with the screen.
       Time-based easing: the ring glides the same on 60Hz and 144Hz screens and
       settles exactly on the pointer instead of stopping a fraction short. */
    function frame(now) {
      var dt = lastT ? Math.min(now - lastT, 50) : 16.7;
      lastT = now;
      placeDot();
      var k = 1 - Math.pow(1 - 0.55, dt / 16.7);
      rx += (mx - rx) * k;
      ry += (my - ry) * k;
      if (Math.abs(mx - rx) < 0.1 && Math.abs(my - ry) < 0.1) { rx = mx; ry = my; running = false; lastT = 0; }
      ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0) translate(-50%,-50%)';
      if (running) raf(frame);
    }
    function hide() { shown = false; setState('is-visible', false); }

    on(doc, 'pointermove', function (e) {
      if (e.pointerType !== 'mouse') { hide(); return; }
      mx = e.clientX; my = e.clientY;
      if (!shown) {
        placeDot();
        rx = mx; ry = my; /* reappear under the pointer instead of sweeping in from where it left */
        root.classList.add('dt-cursor-on');
        shown = true;
        setState('is-visible', true);
      }
      if (!running) { running = true; raf(frame); }
    }, { passive: true });

    function updateTarget(t) {
      if (!t || !t.closest) return;
      var labelled = t.closest('[data-cursor]');
      var txt = labelled ? labelled.getAttribute('data-cursor') : '';
      if (txt) label.textContent = txt;
      setState('is-native', !!t.closest(NATIVE));
      setState('is-label', !!txt);
      ring.classList.toggle('is-ink', !!txt && labelled.getAttribute('data-cursor-style') === 'ink');
      setState('is-hover', !txt && !!t.closest(HOVER));
      ring.classList.toggle('is-small', !!t.closest('.dt-mega a, .dt-drop a, .dt-mega button, .dt-drop button'));
    }
    on(doc, 'pointerover', function (e) { updateTarget(e.target); });
    /* The page moves under a still pointer while scrolling: re-check what is under it */
    var scrollT = 0;
    on(window, 'scroll', function () {
      if (!shown) return;
      clearTimeout(scrollT);
      scrollT = setTimeout(function () { updateTarget(doc.elementFromPoint(mx, my)); }, 120);
    }, { passive: true });
    on(doc, 'pointerout', function (e) { if (!e.relatedTarget) hide(); }); /* left the window or entered an iframe */
    on(doc, 'pointerdown', function (e) { if (e.pointerType === 'mouse') setState('is-down', true); });
    on(doc, 'pointerup', function () { setState('is-down', false); });
    on(window, 'blur', hide);
  }

  /* Footer wordmark: letters rise as the footer arrives and light up on hover */
  function initWordmark() {
    if (reduceMotion) return;
    $$('[data-dt-wordmark]').forEach(function (wm) {
      if (wm.children.length) return;
      var txt = wm.textContent.trim();
      wm.textContent = '';
      txt.split('').forEach(function (ch, i) {
        var s = doc.createElement('span');
        s.className = 'dt-wm__l';
        s.style.setProperty('--i', i);
        s.textContent = ch;
        wm.appendChild(s);
      });
      wm.classList.add('is-split');
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  /* ------------------------------------------------------------------------
     FUTURISTIC LAYER: starfield, hero floor, text scramble, progress, HUD,
     neon card edges. Redesigned pages only (body.dt-modern).
     ------------------------------------------------------------------------ */
  function isModern() { return doc.body.classList.contains('dt-modern'); }

  /* Starfield: depth-parallax stars that streak with scroll speed. */
  function initStarfield() {
    var canvas = doc.createElement('canvas');
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    /* older pages paint opaque section backgrounds, so there the stars sit on top and blend in */
    canvas.className = isModern() ? 'fx-stars' : 'fx-stars fx-stars--over';
    canvas.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(canvas);

    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = 0, h = 0, stars = [];
    var lastY = window.scrollY, vel = 0, running = false, visible = !doc.hidden;

    function build() {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(clamp(w * h / (w < 760 ? 9000 : 7200), 40, 190));
      stars = [];
      for (var i = 0; i < n; i++) {
        var z = Math.pow(Math.random(), 1.6) * 0.85 + 0.15; /* most stars far away */
        stars.push({
          x: Math.random() * w, y: Math.random() * h, z: z,
          r: 0.35 + z * 1.25,
          tw: Math.random() * Math.PI * 2, ts: 0.6 + Math.random() * 1.6,
          gold: Math.random() < 0.16
        });
      }
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      var sy = window.scrollY;
      /* white theme (home page toggle): darker stars so they show on a light background */
      var light = doc.documentElement.getAttribute('data-dt-theme') === 'light';
      var cGold = light ? '196,128,0' : '255,197,61';
      var cNear = light ? '24,32,58' : '235,240,255';
      var cFar = light ? '96,110,146' : '170,200,255';
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        /* parallax: deeper stars move less with the page */
        var x = s.x, y = ((s.y - sy * s.z * 0.22) % h + h) % h;
        var a = (0.35 + s.z * 0.6) * (reduceMotion ? 1 : 0.75 + 0.25 * Math.sin(t * 0.001 * s.ts + s.tw));
        var col = s.gold ? cGold : (s.z > 0.7 ? cNear : cFar);
        var streak = Math.min(Math.abs(vel) * s.z * 0.15, 4); /* capped so fast scrolls don't look like rain */
        if (streak > 1.2) {
          ctx.strokeStyle = 'rgba(' + col + ',' + (a * 0.85).toFixed(3) + ')';
          ctx.lineWidth = s.r * 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + (vel > 0 ? streak : -streak)); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.2832); ctx.fill();
        }
      }
    }

    /* Redraw at ~30fps while the page is still (stars only twinkle) and every
       frame while scrolling, so the canvas leaves frame time for the cursor. */
    var lastDraw = 0;
    function loop(t) {
      if (!visible) { running = false; return; }
      var y = window.scrollY;
      vel += ((y - lastY) - vel) * 0.25;
      lastY = y;
      if (Math.abs(vel) > 0.3 || t - lastDraw >= 33) { lastDraw = t; draw(t); }
      raf(loop);
    }
    function start() { if (!running && !reduceMotion) { running = true; raf(loop); } }

    build();
    draw(0);
    on(window, 'resize', function () { build(); if (reduceMotion) draw(0); });
    if (reduceMotion) { onScroll(function () { draw(0); }); return; }
    on(doc, 'visibilitychange', function () { visible = !doc.hidden; if (visible) { lastY = window.scrollY; start(); } });
    start();
  }

  /* Perspective grid floor + horizon line behind heroes */
  function initHeroFloor() {
    if (!isModern()) return;
    $$('.dt-page-hero, .dt-hero:not(.dt-hero--orbit)').forEach(function (hero) {
      if ($('.fx-floor', hero)) return;
      var floor = doc.createElement('div'); floor.className = 'fx-floor'; floor.setAttribute('aria-hidden', 'true');
      var hz = doc.createElement('div'); hz.className = 'fx-horizon'; hz.setAttribute('aria-hidden', 'true');
      hero.insertBefore(hz, hero.firstChild);
      hero.insertBefore(floor, hero.firstChild);
    });
  }

  /* Decode effect: text resolves from random glyphs */
  var GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&/<>=+';
  function scramble(el, dur, tick) {
    if (reduceMotion || el._fxScr) return;
    var node = null;
    for (var i = 0; i < el.childNodes.length; i++) {
      var c = el.childNodes[i];
      if (c.nodeType === 3 && c.nodeValue.trim()) { node = c; break; }
    }
    if (!node) return;
    var text = el._fxText || (el._fxText = node.nodeValue);
    var start = performance.now(), lastSwap = -1e9, out = text;
    el._fxScr = true;
    (function step(now) {
      var p = clamp((now - start) / dur, 0, 1);
      if (!tick || now - lastSwap >= tick || p >= 1) { /* tick: ms between glyph swaps (calmer flicker) */
        lastSwap = now; out = '';
        for (var j = 0; j < text.length; j++) {
          var ch = text[j];
          if (ch === ' ' || j / text.length < p * 1.15 - 0.15) out += ch;
          else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
      }
      node.nodeValue = p < 1 ? out : text;
      if (p < 1) raf(step);
      else el._fxScr = false;
    })(start);
  }

  function initScramble() {
    if (!isModern() || reduceMotion) return;
    var eyebrows = $$('main .dt-eyebrow');
    if ('IntersectionObserver' in window && eyebrows.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { scramble(en.target, 900); io.unobserve(en.target); }
        });
      }, { threshold: 0.6 });
      eyebrows.forEach(function (el) { io.observe(el); });
    }
    if (finePointer) {
      $$('.dt-eyebrow, .dt-link-arrow, .dt-footer__col a, .dt-footer a.dt-footer__link').forEach(function (el) {
        on(el, 'mouseenter', function () { scramble(el, 420); });
      });
    }
  }

  /* Thin scroll progress bar along the top edge */
  function initProgress() {
    if (!isModern() || $('.dt-read-progress')) return;
    var bar = doc.createElement('div');
    bar.className = 'fx-progress';
    bar.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(bar);
    onScroll(function () {
      var max = doc.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty('--sp', max > 0 ? clamp(window.scrollY / max, 0, 1).toFixed(4) : 0);
    });
  }

  /* HUD rail: one tick per section, labelled from the section's eyebrow */
  function initHud() {
    if (!isModern()) return;
    var secs = $$('main > section').filter(function (s) { return s.offsetHeight > 200; });
    var items = secs.map(function (s, i) {
      var eb = $('.dt-eyebrow', s);
      var txt = eb ? (eb._fxText || eb.textContent) : (s.classList.contains('dt-hero') || s.classList.contains('dt-page-hero') ? 'Intro' : s.getAttribute('aria-label') || '');
      return { el: s, label: (txt || '').trim().replace(/\s+/g, ' ').slice(0, 28) };
    }).filter(function (it) { return it.label; });
    if (items.length < 3) return;

    var nav = doc.createElement('nav');
    nav.className = 'fx-hud';
    nav.setAttribute('aria-label', 'Page sections');
    var count = doc.createElement('div');
    count.className = 'fx-hud__count';
    count.setAttribute('aria-hidden', 'true');
    nav.appendChild(count);
    var total = (items.length < 10 ? '0' : '') + items.length;
    items.forEach(function (it, i) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'fx-hud__btn';
      b.innerHTML = '<span class="fx-hud__lbl"></span><span class="fx-hud__tick"></span>';
      b.firstChild.textContent = it.label;
      b.setAttribute('aria-label', 'Go to ' + it.label);
      on(b, 'click', function () {
        it.el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      });
      it.btn = b;
      nav.appendChild(b);
    });
    doc.body.appendChild(nav);

    var footer = $('.dt-footer');
    var current = -1;
    onScroll(function () {
      var mark = window.innerHeight * 0.4, idx = 0;
      for (var i = 0; i < items.length; i++) if (items[i].el.getBoundingClientRect().top <= mark) idx = i;
      if (idx !== current) {
        if (current > -1) items[current].btn.classList.remove('is-active');
        items[idx].btn.classList.add('is-active');
        items[idx].btn.setAttribute('aria-current', 'true');
        if (current > -1) items[current].btn.removeAttribute('aria-current');
        current = idx;
        count.innerHTML = '<b>' + (idx < 9 ? '0' : '') + (idx + 1) + '</b> / ' + total;
      }
      nav.classList.toggle('is-hidden', !!footer && footer.getBoundingClientRect().top < window.innerHeight * 0.7);
    });
  }

  /* Neon edge that follows the pointer around glass cards */
  var FX_CARDS = '.dt-card, .dt-svc, .dt-camp, .dt-ccard, .dt-role, .dt-member, .dt-post, .dt-tst__card, .dt-process__card, .dt-ind, .dt-aside-card, .dt-formcard, .dt-author, .dt-explorer__panel, .dt-steps__panel, .dt-calc';
  function initFxCards() {
    if (!isModern() || !finePointer) return;
    $$(FX_CARDS).forEach(function (card) {
      if (card.closest('.dt-footer')) return;
      card.classList.add('fx-card');
      var edge = doc.createElement('span');
      edge.className = 'fx-edge';
      edge.setAttribute('aria-hidden', 'true');
      card.appendChild(edge);
    });
    var active = null, ev = null, queued = false;
    /* at most one measure + write per frame, however fast the mouse reports */
    function apply() {
      queued = false;
      var e = ev;
      var card = e.target && e.target.closest ? e.target.closest('.fx-card') : null;
      if (card !== active) {
        if (active) active.classList.remove('is-near');
        if (card) card.classList.add('is-near');
        active = card;
      }
      if (card) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      }
    }
    on(doc, 'pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      ev = e;
      if (!queued) { queued = true; raf(apply); }
    }, { passive: true });
  }

  /* Kinetic band: pins to the viewport and maps vertical scroll to each row's
     full horizontal length, so every service name passes through view. */
  function initKinetic() {
    var band = $('[data-dt-kinetic]');
    if (!band || reduceMotion) return;
    var pin = $('.dt-kinetic__pin', band);
    var rows = $$('.dt-kinetic__row', band);
    if (!pin || !rows.length) return;
    band.classList.add('is-pinned');
    var meter = doc.createElement('div');
    meter.className = 'dt-kinetic__meter';
    meter.innerHTML = '<i></i>';
    pin.appendChild(meter);

    var vw = 0, gut = 0, widths = [], travel = 0, lastP = -1;
    function measure() {
      vw = doc.documentElement.clientWidth;
      gut = Math.max(20, Math.min(vw * 0.04, 40));
      widths = rows.map(function (r) { return r.scrollWidth; });
      travel = Math.max.apply(null, widths.map(function (w) { return Math.max(0, w - vw + gut * 2); }));
      band.style.height = Math.round(pin.offsetHeight + travel / 1.5) + 'px';
      lastP = -1;
    }
    function update() {
      var r = band.getBoundingClientRect();
      var span = r.height - pin.offsetHeight;
      var p = span > 0 ? clamp(-r.top / span, 0, 1) : 0;
      if (Math.abs(p - lastP) < 0.0005) return;
      lastP = p;
      rows.forEach(function (row, i) {
        var ov = Math.max(0, widths[i] - vw + gut * 2);
        var k = i % 2 ? 1 - p : p; /* alternate rows travel in opposite directions */
        row.style.setProperty('--kx', (gut - k * ov).toFixed(1) + 'px');
      });
      meter.style.setProperty('--kp', p.toFixed(4));
    }
    measure();
    onScroll(update);
    on(window, 'resize', function () { measure(); update(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); update(); });
  }

  /* Hero signal bus: a live feed of example leads; the matching channel chip
     lights up and the Delemon core blips as each one "arrives". */
  function initBus() {
    var bus = $('[data-fx-bus]');
    if (!bus) return;
    var t = $('[data-fx-feed-t]', bus), s = $('[data-fx-feed-s]', bus);
    var feed = $('.fx-bus__feed', bus);
    var chips = $$('.fx-bus__chip[data-ch]', bus);
    var msgs = [
      { ch: 'meta', t: 'New enquiry · Meta lead form', s: '2-bed off-plan · sent to CRM' },
      { ch: 'google', t: 'Form submitted · Google Search', s: 'Villa enquiry · agent notified on WhatsApp' },
      { ch: 'seo', t: 'Call click · SEO landing page', s: 'Downtown apartment · logged in CRM' },
      { ch: 'social', t: 'New DM · Instagram', s: 'Payment plan question · meeting booked' }
    ];
    var i = 0, timer = null;
    function light(ch) {
      chips.forEach(function (c) { c.classList.toggle('is-hot', c.getAttribute('data-ch') === ch); });
      bus.classList.add('is-blip');
      setTimeout(function () { bus.classList.remove('is-blip'); }, 600);
    }
    function next() {
      i = (i + 1) % msgs.length;
      var m = msgs[i];
      feed.classList.add('is-swapping');
      setTimeout(function () {
        t.textContent = m.t; s.textContent = m.s;
        feed.classList.remove('is-swapping');
        light(m.ch);
      }, 400);
    }
    chips.forEach(function (c) {
      on(c, 'mouseenter', function () {
        var k = msgs.map(function (m) { return m.ch; }).indexOf(c.getAttribute('data-ch'));
        if (k > -1) { i = k - 1; next(); }
      });
    });
    light(msgs[0].ch);
    if (reduceMotion) return;
    whenVisible(bus, function (vis) {
      clearInterval(timer);
      if (vis) timer = setInterval(function () { if (!doc.hidden) next(); }, 3200);
    }, { threshold: 0.1 });
  }

  /* Images hot-linked from other sites sometimes disappear. Replace the
     browser's broken-image glyph with a quiet placeholder that carries the
     alt text, so the layout still reads as designed. */
  function initDeadImages() {
    function mark(img) {
      if (img.classList.contains('dt-img-dead')) return;
      img.classList.add('dt-img-dead');
      var box = img.closest('figure, .dm-tile__media, .dm-photo, .dt-card__media');
      if (!box) return;
      box.classList.add('dt-has-dead-img');
      if (img.alt) box.setAttribute('data-dt-alt', img.alt);
    }
    $$('.dt-modern main img').forEach(function (img) {
      on(img, 'error', function () { mark(img); });
      if (img.complete && !img.naturalWidth && (img.currentSrc || img.src)) {
        /* Already settled before this script ran: probe again, so an SVG
           without intrinsic size is not mistaken for a dead image. */
        var probe = new Image();
        probe.onerror = function () { mark(img); };
        probe.src = img.currentSrc || img.src;
      }
    });
  }

  /* ------------------------------------------------------------------------
     Smooth scrolling (mouse wheels only). Wheel notches glide instead of
     jumping; trackpads, touch, keyboard and the scrollbar stay native. Wheels
     over a scrollable panel (mega menu, drawer, modal) scroll that panel.
     In-page #anchors glide to their target below the fixed header.
     ------------------------------------------------------------------------ */
  function initSmoothScroll() {
    if (reduceMotion) return;
    var target = window.scrollY, current = target, running = false, lastT = 0, selfScroll = false;

    function maxY() { return Math.max(0, root.scrollHeight - window.innerHeight); }
    function frame(now) {
      if (!running) { lastT = 0; return; }
      var dt = lastT ? Math.min(now - lastT, 64) : 16.7;
      lastT = now;
      current += (target - current) * (1 - Math.pow(1 - 0.18, dt / 16.7));
      if (Math.abs(target - current) < 0.5) current = target;
      selfScroll = true;
      window.scrollTo({ top: current, left: window.scrollX, behavior: 'instant' });
      if (current !== target) raf(frame); else { running = false; lastT = 0; }
    }
    function glideTo(y) {
      target = clamp(y, 0, maxY());
      if (!running) { current = window.scrollY; running = true; raf(frame); }
    }

    /* keep in step with scrolls we did not start (keyboard, scrollbar, scrollIntoView) */
    on(window, 'scroll', function () {
      if (selfScroll) { selfScroll = false; return; }
      if (!running) target = current = window.scrollY;
    }, { passive: true });

    /* Mouse wheels scroll natively: the browser scrolls on its own thread, so the
       page never lags behind the wheel and the cursor stays responsive. A wheel
       turn only cancels an anchor glide that is still running. */
    on(window, 'wheel', function () {
      if (running) { running = false; target = current = window.scrollY; }
    }, { passive: true });

    on(doc, 'click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a || a.hasAttribute('data-dt-no-smooth') || a.target === '_blank') return;
      if (a.pathname !== location.pathname || a.host !== location.host) return;
      var id = decodeURIComponent(a.hash.slice(1));
      if (!id) return;
      var el = doc.getElementById(id);
      if (!el) return;
      e.preventDefault();
      var hdr = $('[data-dt-header]');
      var off = hdr ? hdr.getBoundingClientRect().height + 16 : 0;
      glideTo(el.getBoundingClientRect().top + window.scrollY - off);
      if (history.pushState) history.pushState(null, '', '#' + id);
    });
  }

  function boot() {
    var modules = [initHeader, initDrawer, initLeadForms, initSplit, initReveal, initCounters, initWords, initPointerFx,
      initTabs, initSteps, initLightbox, initCalc, initCarousels, initAccordions, initEngine,
      initProcess, initDock, initMarquee, initFilters, initArticle, initCardSearch, initApply,
      initWordmark, initScrollFx, initTilt, initCursor, initSmoothScroll,
      initKinetic, initBus, initHeroFloor, initStarfield, initScramble, initProgress, initHud, initFxCards,
      initDeadImages];
    modules.forEach(function (fn) {
      try { fn(); } catch (err) { if (window.console) console.warn('[dt] ' + (fn.name || 'module') + ' failed:', err); }
    });
    queueScroll();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
