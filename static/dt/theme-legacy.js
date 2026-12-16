/* ==========================================================================
   Black theme for the older pages (body.dt-legacy).

   Each older page hardcodes its own light colours in its <style> blocks, so
   instead of a hand-written override per page this reads the page's own CSS
   and writes a darker twin of every rule that sets a light background, dark
   text or a light border. The twins are scoped to
   html:not([data-dt-theme="light"]), so the theme toggle (theme.js) switches
   between the original white page and the black one instantly, and edits to
   a page's CSS are picked up without touching this file.

   Only the page's own styles are converted: the header, footer and other
   .dt-scope parts are themed by dt.css / theme-light.css, and Bootstrap
   (cross-origin, unreadable) gets a fixed set of overrides below.
   ========================================================================== */
(function () {
  var body = document.body;
  if (!body || !body.classList.contains('dt-legacy') || !window.CSS) return;

  var DARK = ':where(html:not([data-dt-theme="light"]))';
  var rootStyle = getComputedStyle(document.documentElement);

  /* ---- colour parsing ---------------------------------------------------- */
  var ctx = document.createElement('canvas').getContext('2d');
  var parseCache = {};
  function parse(str) {
    if (str in parseCache) return parseCache[str];
    var out = null;
    if (ctx && CSS.supports('color', str)) {
      ctx.fillStyle = '#010203'; ctx.fillStyle = str;
      var v = ctx.fillStyle, m;
      if (v.charAt(0) === '#') out = [parseInt(v.substr(1, 2), 16), parseInt(v.substr(3, 2), 16), parseInt(v.substr(5, 2), 16), 1];
      else if ((m = v.match(/rgba?\(([^)]+)\)/))) { m = m[1].split(',').map(parseFloat); out = [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; }
      if (out && v === '#010203' && !/^#010203$/i.test(str.trim())) out = null; /* not understood */
    }
    return (parseCache[str] = out);
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hsla(h, s, l, a) {
    return 'hsla(' + Math.round(h) + ', ' + Math.round(s * 100) + '%, ' + Math.round(l * 1000) / 10 + '%, ' + Math.round(a * 1000) / 1000 + ')';
  }

  /* role: 'bg' (backgrounds), 'text', 'border'. Returns a new colour string, or null to keep. */
  function mapColor(c, role) {
    var p = parse(c);
    if (!p || p[3] === 0) return null;
    var hsl = rgbToHsl(p[0], p[1], p[2]), h = hsl[0], s = hsl[1], l = hsl[2];
    var neutral = s < 0.12;
    if (neutral) { h = 228; }
    if (role === 'bg') {
      if (l < 0.6 || (s > 0.45 && l < 0.86)) return null;          /* already dark, or a real colour (gold, blue) */
      /* white cards (the usual pattern on grey sections) land a step lighter than the grey */
      var nl = l > 0.985 ? 0.095 : 0.06 + (1 - l) * 0.32;
      return hsla(h, neutral ? 0.22 : Math.min(s, 0.35) * 0.6, nl, p[3]);
    }
    if (role === 'border') {
      if (l < 0.55) return null;
      return hsla(h, neutral ? 0.18 : Math.min(s, 0.3) * 0.6, 0.15 + (1 - l) * 0.25, p[3]);
    }
    /* text */
    if (l < 0.45 || (l < 0.62 && s < 0.2)) {
      return hsla(h, neutral ? 0.12 : Math.min(s, 0.4), Math.max(0.68, 0.93 - l * 0.55), p[3]);
    }
    return null;
  }

  var COLOR_RE = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)|\b(?:white|black|whitesmoke|gainsboro|lightgr[ae]y|silver|gr[ae]y|darkgr[ae]y|dimgr[ae]y|snow|ivory|aliceblue|ghostwhite|linen|beige|lavender|floralwhite|seashell|oldlace|honeydew|mintcream|azure)\b/gi;

  /* Swap every colour in a value; leaves url(...) untouched. */
  function mapValue(val, role) {
    if (val.indexOf('var(') !== -1) val = resolveVars(val);
    var changed = false;
    var urls = [];
    var v = val.replace(/url\([^)]*\)/gi, function (u) { urls.push(u); return '\u0000' + (urls.length - 1) + '\u0000'; });
    v = v.replace(COLOR_RE, function (c) {
      var n = mapColor(c, role);
      if (n) { changed = true; return n; }
      return c;
    });
    if (!changed) return null;
    return v.replace(/\u0000(\d+)\u0000/g, function (_, i) { return urls[+i]; });
  }

  /* var(--x, fallback) -> the value defined on :root (or the fallback) */
  function resolveVars(val) {
    for (var guard = 0; guard < 5 && val.indexOf('var(') !== -1; guard++) {
      val = val.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, function (_, name, fb) {
        var r = rootStyle.getPropertyValue(name).trim();
        return r || (fb || '').trim() || 'transparent';
      });
    }
    return val;
  }

  function roleOf(prop) {
    if (prop === 'color' || prop === '-webkit-text-fill-color' || prop === 'caret-color' ||
        prop === 'fill' || prop === 'stroke' || prop === 'text-decoration-color' || prop === '-webkit-text-stroke-color') return 'text';
    if (prop === 'background-color' || prop === 'background-image' || prop === 'background') return 'bg';
    if (/^(border|outline|column-rule)(-.*)?-color$/.test(prop) || prop === 'border-color' || prop === 'outline-color') return 'border';
    return null;
  }

  /* Shorthands written with var() can't be split into longhands by the browser,
     so their longhands read back empty: convert these as a whole. */
  var SHORTHANDS = { 'background': 'bg', 'border': 'border', 'border-top': 'border', 'border-right': 'border',
    'border-bottom': 'border', 'border-left': 'border', 'border-block': 'border', 'border-inline': 'border',
    'border-block-start': 'border', 'border-block-end': 'border', 'border-inline-start': 'border',
    'border-inline-end': 'border', 'border-color': 'border', 'outline': 'border' };

  /* Converts one declaration block. Returns "prop: value;" text or ''. */
  function convertStyle(style, forceImportant) {
    var out = [], bgChanged = false, keepText = false, shadow = null, i, prop, val;
    /* text on a solid colour that stays (a gold button) keeps its own dark text */
    var bgc = style.getPropertyValue('background-color');
    if (!bgc) { var bsh = style.getPropertyValue('background'); if (bsh.indexOf('var(') !== -1) bgc = (resolveVars(bsh).match(COLOR_RE) || [''])[0]; }
    if (bgc) {
      var bgv = bgc.indexOf('var(') !== -1 ? resolveVars(bgc) : bgc;
      var bp = parse(bgv.trim());
      if (bp && bp[3] > 0.5 && !mapColor(bgv.trim(), 'bg') && rgbToHsl(bp[0], bp[1], bp[2])[2] > 0.35) keepText = true;
    }
    for (i = 0; i < style.length; i++) {
      prop = style[i];
      var role = roleOf(prop);
      if (!role || (role === 'text' && keepText)) continue;
      val = style.getPropertyValue(prop);
      if (!val) continue;
      var n = mapValue(val, role);
      if (n === null) continue;
      if (role === 'bg') bgChanged = true;
      out.push(prop + ': ' + n + ((forceImportant || style.getPropertyPriority(prop)) ? ' !important' : '') + ';');
    }
    for (var sh in SHORTHANDS) {
      val = style.getPropertyValue(sh);
      if (!val || val.indexOf('var(') === -1) continue;
      var ns = mapValue(val, SHORTHANDS[sh]);
      if (ns === null) continue;
      if (SHORTHANDS[sh] === 'bg') bgChanged = true;
      out.push(sh + ': ' + ns + ((forceImportant || style.getPropertyPriority(sh)) ? ' !important' : '') + ';');
    }
    /* light cards lean on soft shadows that vanish on black: add a faint edge */
    if (bgChanged && (shadow = style.getPropertyValue('box-shadow')) && shadow !== 'none' && shadow.indexOf('inset') === -1) {
      out.push('box-shadow: ' + shadow + ', inset 0 0 0 1px rgba(255, 255, 255, .07)' + (style.getPropertyPriority('box-shadow') || forceImportant ? ' !important' : '') + ';');
    }
    return out.join(' ');
  }

  /* split "a, b:is(c, d)" at top-level commas */
  function splitSelectors(sel) {
    var parts = [], depth = 0, start = 0, q = null;
    for (var i = 0; i < sel.length; i++) {
      var ch = sel.charAt(i);
      if (q) { if (ch === q && sel.charAt(i - 1) !== '\\') q = null; continue; }
      if (ch === '"' || ch === "'") q = ch;
      else if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ',' && depth === 0) { parts.push(sel.slice(start, i)); start = i + 1; }
    }
    parts.push(sel.slice(start));
    return parts;
  }

  function scopeSelector(sel) {
    return splitSelectors(sel).map(function (s) {
      s = s.trim();
      var m = s.match(/^(html|:root)(?![\w-])/i);
      if (m) return 'html:where(:not([data-dt-theme="light"]))' + s.slice(m[0].length);
      return DARK + ' ' + s;
    }).join(', ');
  }

  function convertRules(rules) {
    var out = '';
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.type === 1) {                                   /* style rule */
        if (!r.selectorText || /(^|[\s,>+~])\.dt-/.test(r.selectorText)) continue;
        var d = convertStyle(r.style, false);
        if (d) out += scopeSelector(r.selectorText) + ' { ' + d + ' }\n';
      } else if (r.type === 4 || r.type === 12) {           /* @media, @supports */
        var inner = convertRules(r.cssRules);
        if (inner) out += (r.type === 4 ? '@media ' + r.media.mediaText : '@supports ' + r.conditionText) + ' {\n' + inner + '}\n';
      }
    }
    return out;
  }

  function ownSheet(sheet) {
    var node = sheet.ownerNode;
    if (!node || node.hasAttribute('data-dt-legacy-dark')) return false;
    if (node.closest && node.closest('.dt-scope')) return false;
    if (sheet.href) {
      try { var u = new URL(sheet.href, location.href); if (u.origin !== location.origin || u.pathname.indexOf('/static/dt/') !== -1) return false; }
      catch (e) { return false; }
    }
    return true;
  }

  /* ---- Bootstrap and page base (fixed overrides) -------------------------- */
  var css = [
    'html:not([data-dt-theme="light"]) body.dt-legacy { background-color: #070910; color: #D5DAE6; }',
    DARK + ' :is(.bg-white, .bg-light, .bg-body) { background-color: #10131C !important; }',
    DARK + ' :is(.text-dark, .text-body, .text-black) { color: #E6E9F2 !important; }',
    DARK + ' :is(.text-muted, .text-secondary) { color: #9AA3B5 !important; }',
    DARK + ' :is(.card, .modal-content, .dropdown-menu, .list-group-item, .accordion-item, .popover, .toast, .offcanvas) { background-color: #10131C; color: inherit; border-color: rgba(255, 255, 255, .1); }',
    DARK + ' .accordion-button { background-color: #10131C; color: #E6E9F2; }',
    DARK + ' .accordion-button:not(.collapsed) { background-color: rgba(250, 178, 6, .1); color: #FAB206; }',
    DARK + ' .accordion-button::after { filter: invert(1); }',
    DARK + ' :is(.form-control, .form-select) { background-color: #0C0F17; color: #E6E9F2; border-color: rgba(255, 255, 255, .14); }',
    DARK + ' :is(.form-control, .form-select):focus { background-color: #0C0F17; color: #fff; }',
    DARK + ' :is(input, textarea)::placeholder { color: #7D8597; }',
    DARK + ' .table { --bs-table-bg: transparent; color: inherit; border-color: rgba(255, 255, 255, .1); }',
    DARK + ' :is(.border, .border-top, .border-bottom, .border-start, .border-end, hr) { border-color: rgba(255, 255, 255, .1) !important; }',
    DARK + ' .btn-light { background-color: #1A1F2B; border-color: #1A1F2B; color: #fff; }',
    DARK + ' .btn-close { filter: invert(1); }'
  ].join('\n') + '\n';

  /* ---- the page's own stylesheets ----------------------------------------- */
  var sheets = document.styleSheets;
  for (var s = 0; s < sheets.length; s++) {
    if (!ownSheet(sheets[s])) continue;
    var rules;
    try { rules = sheets[s].cssRules; } catch (e) { continue; }
    if (rules) css += convertRules(rules);
  }

  /* ---- style="" attributes in the page content ---------------------------- */
  var tagged = document.querySelectorAll('body [style]');
  var n = 0;
  for (var k = 0; k < tagged.length; k++) {
    var el = tagged[k];
    if (el.closest('.dt-scope, svg') || el.matches('.fx-stars, .dt-cursor-ring, .dt-cursor-dot')) continue;
    var d = convertStyle(el.style, true);
    if (!d) continue;
    el.setAttribute('data-dt-dk', ++n);
    css += DARK + ' [data-dt-dk="' + n + '"] { ' + d + ' }\n';
  }

  var tag = document.createElement('style');
  tag.setAttribute('data-dt-legacy-dark', '');
  tag.textContent = css;
  body.appendChild(tag);
})();
