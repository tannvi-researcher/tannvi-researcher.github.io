/* Interactions for tannvi's site. */
(function () {
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var data = (function () { var el = $('#pieces-data'); try { return el ? JSON.parse(el.textContent) : []; } catch (e) { return []; } })();
  var MOOD = { blues: '#6f8fe0', purple: '#b06ad4', maroon: '#b23a55', yellow: '#e0b13c', ember: '#d0492f' };
  var MOODNAME = { blues: 'Blues', purple: 'Purple', maroon: 'Maroon', yellow: 'Yellow' };
  function moodsOf(m) { return String(m || 'maroon').split(' '); }

  // top bar background after scrolling
  var bar = $('.topbar');
  function onScroll() { if (bar) bar.classList.toggle('scrolled', window.scrollY > 30); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // reveal on scroll
  if ('IntersectionObserver' in window) {
    var rio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }); }, { threshold: 0.12 });
    $$('.reveal, .ring').forEach(function (el) { rio.observe(el); });
  } else { $$('.reveal, .ring').forEach(function (el) { el.classList.add('in'); }); }

  // cursor glow on cards and rows
  document.addEventListener('pointermove', function (e) {
    var t = e.target.closest && e.target.closest('.glow, .tile');
    if (!t) return;
    var r = t.getBoundingClientRect();
    t.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    t.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  // ---------- hero: ink in water ----------
  var canvas = $('.ink');
  if (canvas) {
    var ctx = canvas.getContext('2d');
    var W, H, DPR, parts = [], mouse = { x: -9999, y: -9999, active: false }, running = true, t = 0;
    var cols = ['208,73,47', '155,28,44', '106,20,32', '231,163,147', '198,90,110'];
    function size() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * DPR; canvas.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.fillStyle = '#0b0607'; ctx.fillRect(0, 0, W, H);
      var count = Math.min(1400, Math.floor(W * H / 900));
      parts = [];
      for (var i = 0; i < count; i++) parts.push(spawn({}));
    }
    function spawn(p) {
      p.x = Math.random() * W; p.y = Math.random() * H; p.life = 0; p.max = 80 + Math.random() * 220;
      p.c = cols[(Math.random() * cols.length) | 0]; p.w = Math.random() < 0.08 ? 1.6 : 0.7; return p;
    }
    function field(x, y) {
      var s = 0.0022;
      return Math.sin(x * s + t * 0.0007) * 1.3 + Math.cos(y * s * 1.3 - t * 0.0005) * 1.1 + Math.sin((x + y) * s * 0.6 + t * 0.0003);
    }
    function frame() {
      if (!running) return;
      step();
      requestAnimationFrame(frame);
    }
    function step() {
      t += 16;
      ctx.fillStyle = 'rgba(11,6,7,0.06)'; ctx.fillRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i], a = field(p.x, p.y);
        var vx = Math.cos(a) * 0.9, vy = Math.sin(a) * 0.9;
        if (mouse.active) {
          var dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < 32000) { var f = (32000 - d2) / 32000; vx += (-dy * 0.012 + dx * 0.004) * f * 3; vy += (dx * 0.012 + dy * 0.004) * f * 3; }
        }
        var nx = p.x + vx, ny = p.y + vy;
        var alpha = Math.sin(Math.PI * p.life / p.max) * 0.85;
        ctx.strokeStyle = 'rgba(' + p.c + ',' + alpha.toFixed(3) + ')'; ctx.lineWidth = p.w;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx, ny); ctx.stroke();
        p.x = nx; p.y = ny; p.life++;
        if (p.life > p.max || p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) spawn(p);
      }
    }
    size(); window.addEventListener('resize', function () { clearTimeout(size.t); size.t = setTimeout(size, 200); });
    var hero = $('.hero');
    hero.addEventListener('pointermove', function (e) { var r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.active = true; });
    hero.addEventListener('pointerleave', function () { mouse.active = false; });
    if (reduce) { running = false; for (var k = 0; k < 240; k++) step(); }
    else {
      new IntersectionObserver(function (es) { var vis = es[0].isIntersecting; if (vis && !running) { running = true; frame(); } else if (!vis) running = false; }).observe(hero);
      frame();
    }
  }

  // rotating word in hero
  var rot = $('.rotator');
  if (rot && !reduce) {
    var words = rot.getAttribute('data-words').split('|'), wi = 0;
    setInterval(function () { wi = (wi + 1) % words.length; rot.textContent = words[wi]; rot.classList.remove('swap'); void rot.offsetWidth; rot.classList.add('swap'); }, 2600);
  }

  // ---------- cards built from data ----------
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function cardHTML(p) {
    var ms = moodsOf(p.m);
    return '<a class="tile ' + ms.map(function (x) { return 'tile-' + x; }).join(' ') + (ms.length > 1 ? ' tile-mix' : '') + '" style="--m1:' + MOOD[ms[0]] + ';--m2:' + MOOD[ms[ms.length - 1]] + '" href="' + p.u + '"><div class="art art-tile" data-seed="' + p.s + '" data-mood="' + p.m + '" aria-hidden="true"></div>' +
      '<span class="tile-kind"><i></i>' + p.f + '</span><span class="tile-title">' + esc(p.t) + '</span>' +
      '<span class="tile-hover"><span class="tile-line">' + esc(p.l) + '</span><time>' + MON[+p.d.slice(5, 7) - 1] + ' ' + p.d.slice(0, 4) + '</time></span></a>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var rc = $('[data-random-cards]');
  if (rc && data.length) {
    var shuffle = function () {
      var pool = data.slice(), pick = [];
      while (pick.length < 3 && pool.length) pick.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
      rc.innerHTML = pick.map(cardHTML).join('');
      window.paintArt && window.paintArt(rc);
    };
    shuffle();
    var sb = $('[data-shuffle]'); if (sb) sb.addEventListener('click', shuffle);
  }

  // ---------- scratch: the sky ----------
  var sky = $('[data-sky]'), tip = $('[data-sky-tip]');
  var stars = [];
  if (sky && data.length) {
    var NS = 'http://www.w3.org/2000/svg';
    var W2 = 1180, H2 = 380, padX = 50, padY = 40;
    var times = data.map(function (p) { return +new Date(p.d); });
    var t0 = Math.min.apply(null, times), t1 = Math.max.apply(null, times);
    var y0 = new Date(new Date(t0).getFullYear(), 0, 1).getTime(), y1 = new Date(new Date(t1).getFullYear() + 1, 0, 1).getTime();
    function X(t) { return padX + (t - y0) / (y1 - y0) * (W2 - padX * 2); }
    function h(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; }
    var bands = { yellow: 0.1, blues: 0.3, maroon: 0.5, ember: 0.5, purple: 0.72 };
    function bandOf(m) { var ms = moodsOf(m); return ms.reduce(function (a, x) { return a + bands[x]; }, 0) / ms.length; }
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W2 + ' ' + H2); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    var mixes = {};
    data.forEach(function (p) { var ms = moodsOf(p.m); if (ms.length > 1) mixes[ms.join('-')] = ms; });
    var mixDefs = Object.keys(mixes).map(function (k) { var ms = mixes[k]; return '<linearGradient id="mix-' + k + '" x1="0" y1="0" x2="1" y2="1">' + ms.map(function (x, i) { return '<stop offset="' + (i / (ms.length - 1)) + '" stop-color="' + MOOD[x] + '"/>'; }).join('') + '</linearGradient>'; }).join('');
    var html = '<defs>' + mixDefs + '<radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>';
    // background dust
    for (var i = 0; i < 140; i++) { var sx = (h('d' + i) % W2), sy = (h('e' + i * 7) % H2); html += '<circle cx="' + sx + '" cy="' + sy + '" r="' + (h('f' + i) % 10 / 10 + .2).toFixed(2) + '" fill="#efe6dc" opacity="' + ((h('g' + i) % 30) / 100 + .05).toFixed(2) + '"/>'; }
    for (var y = new Date(y0).getFullYear(); y <= new Date(y1).getFullYear(); y++) {
      var xx = X(new Date(y, 0, 1).getTime());
      html += '<line class="yr-line" x1="' + xx + '" x2="' + xx + '" y1="' + padY + '" y2="' + (H2 - 34) + '"/>';
      if (y < new Date(y1).getFullYear()) html += '<text class="yr" x="' + (xx + 8) + '" y="' + (H2 - 14) + '">' + y + '</text>';
    }
    var pts = data.slice().sort(function (a, b) { return a.d.localeCompare(b.d); }).map(function (p) {
      var jitter = ((h(p.s) % 1000) / 1000 - 0.5) * 0.3;
      return { p: p, x: X(+new Date(p.d)), y: padY + (bandOf(p.m) + jitter) * (H2 - padY * 2 - 30), r: 3 + Math.min(6, p.w / 90) };
    });
    // nudge dots apart so none sit on top of each other
    var yMin = padY, yMax = H2 - 44;
    for (var it = 0; it < 120; it++) {
      var moved = false;
      for (var a = 0; a < pts.length; a++) for (var b = a + 1; b < pts.length; b++) {
        var A = pts[a], B = pts[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) || 0.01, need = A.r + B.r + 7;
        if (d < need) {
          var push = (need - d) / 2, ux = dx / d, uy = dy / d;
          if (Math.abs(uy) < 0.35) { uy = (h(A.p.s) % 2 ? 1 : -1) * 0.8; ux *= 0.6; }
          A.x -= ux * push * 0.4; B.x += ux * push * 0.4; A.y -= uy * push; B.y += uy * push; moved = true;
        }
      }
      pts.forEach(function (q) { q.y = Math.max(yMin, Math.min(yMax, q.y)); });
      if (!moved) break;
    }
    html += '<path class="thread" d="' + pts.map(function (q, i) { return (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join(' ') + '"/>';
    svg.innerHTML = html;
    pts.forEach(function (q, i) {
      var g = document.createElementNS(NS, 'g');
      var qms = moodsOf(q.p.m), col = qms.length > 1 ? 'url(#mix-' + qms.join('-') + ')' : MOOD[qms[0]];
      g.innerHTML = '<circle class="star-halo" cx="' + q.x + '" cy="' + q.y + '" r="' + (q.r * 1.9) + '" fill="' + col + '" opacity=".14"/>' +
        '<circle class="star" cx="' + q.x + '" cy="' + q.y + '" r="' + q.r + '" fill="' + col + '" tabindex="0" role="link" aria-label="' + esc(q.p.t) + '"><animate attributeName="opacity" values="1;.55;1" dur="' + (2.5 + (h(q.p.s) % 30) / 10) + 's" repeatCount="indefinite"/></circle>';
      g.setAttribute('data-f', (q.p.c.join(' ') + ' ' + q.p.f).toLowerCase());
      g.setAttribute('data-q', (q.p.t + ' ' + q.p.l).toLowerCase());
      svg.appendChild(g);
      var star = g.querySelector('.star');
      function show() {
        var sr = sky.getBoundingClientRect(), wr = sky.parentNode.getBoundingClientRect(), br = star.getBoundingClientRect();
        tip.innerHTML = '<strong>' + esc(q.p.t) + '</strong><span>' + esc(q.p.l) + '</span>';
        tip.hidden = false;
        var left = br.left + br.width / 2 - wr.left;
        left = Math.max(150, Math.min(wr.width - 150, left));
        tip.style.left = left + 'px'; tip.style.top = (br.top - wr.top) + 'px';
        star.setAttribute('r', q.r * 1.8);
      }
      function hide() { tip.hidden = true; star.setAttribute('r', q.r); }
      var tapped = false;
      star.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(); });
      star.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
      star.addEventListener('focus', show); star.addEventListener('blur', function () { hide(); tapped = false; });
      star.addEventListener('click', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse' && !tapped) { tapped = true; show(); return; }
        location.href = q.p.u;
      });
      star.addEventListener('keydown', function (e) { if (e.key === 'Enter') location.href = q.p.u; });
      stars.push(g);
    });
    sky.appendChild(svg);
  }

  // ---------- scratch: shelves, filters, search, surprise ----------
  var cardsWrap = $('[data-cards]');
  if (cardsWrap) {
    var filter = 'all', query = '';
    var chips = $$('[data-filter]'), search = $('[data-search]'), empty = $('[data-empty]');
    var book = $('[data-book]'), pulled = null;
    function closeBook() { if (pulled) pulled.classList.remove('pulled'); pulled = null; if (book) book.hidden = true; }
    function apply() {
      var shown = 0;
      $$('.slot', cardsWrap).forEach(function (c) {
        var ok = (filter === 'all' || c.getAttribute('data-collections').split(' ').indexOf(filter) > -1) && (!query || c.getAttribute('data-title').indexOf(query) > -1);
        c.classList.toggle('is-hidden', !ok); if (ok) shown++;
      });
      $$('.shelf', cardsWrap).forEach(function (sh) { sh.classList.toggle('is-hidden', !$$('.slot:not(.is-hidden)', sh).length); });
      stars.forEach(function (g) {
        var ok = (filter === 'all' || g.getAttribute('data-f').split(' ').indexOf(filter) > -1) && (!query || g.getAttribute('data-q').indexOf(query) > -1);
        g.classList.toggle('dim', !ok);
      });
      if (empty) empty.hidden = shown > 0;
      cardsWrap.classList.toggle('filtering', filter !== 'all' || !!query);
      closeBook();
    }
    // on phones, fold all but the two newest years
    var small = window.matchMedia('(max-width: 760px)');
    $$('.shelf', cardsWrap).forEach(function (sh, i) {
      var b = $('.shelf-year', sh);
      function setF(f) { sh.classList.toggle('folded', f); b.setAttribute('aria-expanded', f ? 'false' : 'true'); }
      if (small.matches && i > 1) setF(true);
      b.addEventListener('click', function () { if (small.matches) { setF(!sh.classList.contains('folded')); if (pulled && pulled.closest('.shelf') === sh) closeBook(); } });
    });
    // click a spine: pull it out and show its cover above the shelf
    $$('.spine', cardsWrap).forEach(function (sp) {
      sp.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (pulled === sp) { closeBook(); return; }
        if (pulled) pulled.classList.remove('pulled');
        pulled = sp; sp.classList.add('pulled');
        var m = sp.getAttribute('data-m');
        book.innerHTML = '<div class="cover' + (moodsOf(m).length > 1 ? ' cover-mix' : '') + '" style="--bg:' + sp.style.getPropertyValue('--bg') + ';--bg2:' + sp.style.getPropertyValue('--bg2') + ';--fg:' + sp.style.getPropertyValue('--fg') + '"><span>' + moodsOf(m).map(function (x) { return MOODNAME[x]; }).join(' + ') + '</span><strong>' + esc(sp.getAttribute('data-t')) + '</strong><span>' + sp.getAttribute('data-y') + '</span></div>' +
          '<div class="book-info"><h2>' + esc(sp.getAttribute('data-t')) + '</h2><p>' + sp.getAttribute('data-d') + ' · ' + sp.getAttribute('data-f') + '</p><a class="btn btn-solid" href="' + sp.getAttribute('href') + '">read it →</a> <button class="btn" type="button" data-close>put it back</button></div>';
        book.hidden = false;
        var shelf = sp.closest('.shelf'); shelf.parentNode.insertBefore(book, shelf);
        book.querySelector('[data-close]').addEventListener('click', closeBook);
        book.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
      });
    });
    chips.forEach(function (ch) {
      ch.addEventListener('click', function () {
        filter = ch.getAttribute('data-filter');
        chips.forEach(function (c) { c.setAttribute('aria-pressed', c === ch ? 'true' : 'false'); });
        history.replaceState(null, '', filter === 'all' ? location.pathname : '#' + filter);
        apply();
      });
    });
    if (search) search.addEventListener('input', function () { query = search.value.trim().toLowerCase(); apply(); });
    var h0 = location.hash.replace('#', '');
    if (h0) { var pre = chips.filter(function (c) { return c.getAttribute('data-filter') === h0; })[0]; if (pre) pre.click(); }
    var sr = $('[data-surprise]');
    var vinyl = $('[data-vinyl]'), vdEl = $('#vinyl-data');
    if (sr && vinyl && vdEl) {
      var VD = JSON.parse(vdEl.textContent), ring = $('[data-ring]'), orbit = $('[data-orbit]'), platter = $('[data-platter]'), plabel = $('[data-plabel]'), vinfo = $('[data-vinfo]');
      var recs = [], theta = 0, raf = 0, picked = -1, lastQ = '';
      var KIND = { poem: 'poem', prose: 'prose', story: 'story', soapbox: 'soapbox' };
      function clip(t) { if (t.length <= 130) return t; return t.slice(0, 130).replace(/\s+\S*$/, '').replace(/[.,;:!?]+$/, '') + '\u2026'; }
      function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
      function labelBg(r) {
        if (r.i) return 'center/cover no-repeat url("' + r.i + '")';
        var ms = moodsOf(r.m).map(function (x) { return MOOD[x] || MOOD.maroon; });
        return ms.length > 1 ? 'conic-gradient(from 30deg,' + ms.concat(ms[0]).join(',') + ')' : 'radial-gradient(circle at 35% 30%,' + ms[0] + ',color-mix(in srgb,' + ms[0] + ' 55%,#1a0d10))';
      }
      function find(q) {
        var terms = q.toLowerCase().split(/\s+/).filter(Boolean), hits = [];
        if (!terms.length) return { list: shuffle(VD).slice(0, 10), exact: true };
        VD.forEach(function (r) {
          var sc = 0, tl = r.t.toLowerCase(), v = ' ' + r.v;
          terms.forEach(function (w) { if (tl.indexOf(w) > -1) sc += 3; else if (v.indexOf(' ' + w) > -1) sc += 1; else sc -= 99; });
          if (sc > 0) hits.push({ r: r, s: sc + Math.random() });
        });
        hits.sort(function (a, b) { return b.s - a.s; });
        if (!hits.length) return { list: shuffle(VD).slice(0, 10), exact: false };
        return { list: hits.slice(0, 12).map(function (h) { return h.r; }), exact: true };
      }
      function layoutRing() {
        var W = ring.offsetWidth, n = recs.length, R = W / 2 - W * 0.085;
        $$('.rec', orbit).forEach(function (el, i) {
          var a = i * 360 / n - 90;
          el.style.transform = 'rotate(' + a + 'deg) translateX(' + R + 'px) rotate(' + (-a) + 'deg)';
        });
        orbit.style.transform = 'rotate(' + theta + 'deg)';
        $$('.rec-in', orbit).forEach(function (el) { el.style.transform = 'rotate(' + (-theta) + 'deg)'; });
      }
      function setTheta(t) { theta = t; orbit.style.transform = 'rotate(' + t + 'deg)'; $$('.rec-in', orbit).forEach(function (el) { el.style.transform = 'rotate(' + (-t) + 'deg)'; }); }
      function show(k) {
        picked = k; var r = recs[k];
        $$('.rec', orbit).forEach(function (el, i) { el.classList.toggle('on', i === k); });
        plabel.style.background = labelBg(r);
        plabel.innerHTML = r.i ? '' : '<span>' + esc(r.t) + '</span>';
        platter.classList.add('playing');
        var y = r.d.slice(0, 4);
        vinfo.innerHTML = '<p class="v-kicker">' + (lastQ ? recs.length + ' record' + (recs.length > 1 ? 's' : '') + ' for \u201c' + esc(lastQ) + '\u201d' : 'a random spin') + '</p>' +
          '<p class="v-kind">' + KIND[r.k] + ' \u00b7 ' + y + '</p><h2>' + esc(r.t) + '</h2>' + (r.l ? '<p class="v-line">' + esc(clip(r.l)) + '</p>' : '') +
          '<p class="v-actions"><a class="btn btn-solid" href="' + r.u + '">read it \u2192</a> <button class="btn" type="button" data-respin>spin again</button> <button class="btn btn-ghost" type="button" data-vclose>close</button></p>' +
          '<p class="v-hint">or tap any record on the ring</p>';
        vinfo.querySelector('[data-respin]').addEventListener('click', function () { spin(lastQ); });
        vinfo.querySelector('[data-vclose]').addEventListener('click', function () { cancelAnimationFrame(raf); vinyl.hidden = true; });
      }
      function spin(q) {
        cancelAnimationFrame(raf); lastQ = q;
        var res = find(q); recs = res.list;
        if (!res.exact) lastQ = '';
        orbit.innerHTML = recs.map(function (r, i) {
          return '<button class="rec" type="button" data-i="' + i + '" title="' + esc(r.t) + '" aria-label="' + esc(r.t) + '"><span class="rec-in"><span class="rec-disc"></span><span class="rec-label" style="background:' + labelBg(r).replace(/"/g, '&quot;') + '"></span></span></button>';
        }).join('');
        $$('.rec', orbit).forEach(function (b) { b.addEventListener('click', function () { cancelAnimationFrame(raf); show(+b.getAttribute('data-i')); if (!reduce) drift(); }); });
        vinyl.hidden = false; platter.classList.remove('playing'); plabel.innerHTML = ''; plabel.style.background = '';
        vinfo.innerHTML = '<p class="v-kicker">' + (res.exact ? (q ? 'spinning \u201c' + esc(q) + '\u201d\u2026' : 'spinning\u2026') : 'nothing with \u201c' + esc(q) + '\u201d, so here\u2019s a random spin') + '</p>';
        layoutRing();
        vinyl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        var k = (Math.random() * recs.length) | 0, n = recs.length;
        var start = theta % 360, end = -k * 360 / n + 360 * 3;
        if (reduce) { setTheta(end); show(k); return; }
        var t0 = performance.now(), dur = 2600;
        (function step(now) {
          var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
          setTheta(start + (end - start) * e);
          if (p < 1) raf = requestAnimationFrame(step); else { show(k); drift(); }
        })(t0);
      }
      function drift() {
        var last = performance.now();
        (function d(now) { setTheta(theta + (now - last) * 0.004); last = now; raf = requestAnimationFrame(d); })(last);
      }
      sr.addEventListener('click', function () { spin(search ? search.value.trim() : ''); });
      if (search) search.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); spin(search.value.trim()); } });
      window.addEventListener('resize', function () { if (!vinyl.hidden) layoutRing(); });
    }
  }

  // ---------- piece page ----------
  var prog = $('.progress span');
  if (prog) {
    var body = $('.piece-body');
    var upd = function () {
      var r = body.getBoundingClientRect(), total = r.height - window.innerHeight * 0.6;
      var p = Math.max(0, Math.min(1, (-r.top + window.innerHeight * 0.3) / Math.max(1, total)));
      prog.style.transform = 'scaleX(' + p + ')';
    };
    window.addEventListener('scroll', upd, { passive: true }); upd();
    document.addEventListener('keydown', function (e) {
      if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      var a = $('[data-key="' + e.key + '"]'); if (a) location.href = a.getAttribute('href');
    });
    var rv = $('[data-reveal]');
    if (rv) rv.addEventListener('click', function () { $('.piece-body').classList.add('revealed'); });
  }

  // ---------- lists ----------
  var wish = $$('.wish-item');
  if (wish.length) {
    var lchips = $$('[data-lfilter]');
    lchips.forEach(function (ch) {
      ch.addEventListener('click', function () {
        var f = ch.getAttribute('data-lfilter');
        lchips.forEach(function (c) { c.setAttribute('aria-pressed', c === ch ? 'true' : 'false'); });
        wish.forEach(function (w) { var d = w.getAttribute('data-done') === 'true'; w.classList.toggle('is-hidden', (f === 'done' && !d) || (f === 'todo' && d)); });
      });
    });
    var dice = $('[data-dice]');
    if (dice) dice.addEventListener('click', function () {
      var todo = wish.filter(function (w) { return w.getAttribute('data-done') !== 'true' && !w.classList.contains('is-hidden'); });
      if (!todo.length) return;
      wish.forEach(function (w) { w.classList.remove('picked'); });
      var n = 0, steps = reduce ? 1 : 12, cur;
      (function roll() {
        if (cur) cur.classList.remove('picked');
        cur = todo[(Math.random() * todo.length) | 0]; cur.classList.add('picked');
        if (++n < steps) setTimeout(roll, 60 + n * 12); else cur.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      })();
    });
  }

  // ---------- books: tilt ----------
  $$('[data-tilt]').forEach(function (b) {
    b.addEventListener('pointermove', function (e) {
      var r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      b.style.transform = 'rotateY(' + ((x - 0.5) * 16) + 'deg) rotateX(' + ((0.5 - y) * 12) + 'deg) translateZ(0)';
      b.style.setProperty('--mx', (x * 100) + '%'); b.style.setProperty('--my', (y * 100) + '%');
    });
    b.addEventListener('pointerleave', function () { b.style.transform = ''; });
  });
})();

// CV: highlight the section you are reading in the side contents
(function () {
  var links = document.querySelectorAll('.cv-index a'); if (!links.length || !('IntersectionObserver' in window)) return;
  var map = {}; links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { links.forEach(function (a) { a.classList.remove('on'); }); var a = map[e.target.id]; if (a) a.classList.add('on'); } });
  }, { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('.cv-sec').forEach(function (s) { io.observe(s); });
})();

// listen: read a Soapbox piece aloud with the reader's own device voice
(function () {
  var box = document.querySelector('.listen'), synth = window.speechSynthesis;
  if (!box || !synth || !window.SpeechSynthesisUtterance) return;
  box.hidden = false;
  var play = box.querySelector('.listen-play'), stop = box.querySelector('.listen-stop'), label = box.querySelector('.listen-label'), bar = box.querySelector('.listen-bar i');
  var title = document.querySelector('.op-head h1, .piece-head h1');
  var paras = [].slice.call(document.querySelectorAll('.piece-text p, .piece-text li, .piece-text h2, .piece-text h3, .piece-text blockquote'));
  var chunks = [{ el: title, text: title ? title.textContent : '' }].concat(paras.map(function (p) { return { el: p, text: p.textContent.replace(/\s+/g, ' ').trim() }; })).filter(function (c) { return c.text; });
  var i = 0, state = 'idle', voice = null;
  function pickVoice() {
    var vs = synth.getVoices(); if (!vs.length) return;
    // a British or American woman's voice; devices don't label gender, so go by the voice's name
    var female = /female|sonia|libby|hazel|serena|kate|stephanie|martha|fiona|victoria|samantha|allison|ava|susan|zira|jenny|aria|michelle|ana|emma|nicky|joanna|salli|kendra|kimberly|ivy|amy|google us english$/i;
    var male = /male\b(?!.*female)|daniel|rishi|alex|fred|arthur|oliver|george|guy|ryan|david|mark|thomas|tom|aaron|eric|christopher|brian|ravi/i;
    var en = function (v, re) { return re.test(v.lang.replace('_', '-')); };
    var good = function (v) { return /natural|neural|premium|enhanced|google|online/i.test(v.name); };
    var pools = [/^en-GB/i, /^en-US/i];
    voice = null;
    for (var k = 0; k < pools.length && !voice; k++) {
      var w = vs.filter(function (v) { return en(v, pools[k]) && female.test(v.name) && !(male.test(v.name) && !/female/i.test(v.name)); });
      voice = w.filter(good)[0] || w[0] || null;
    }
    if (!voice) {
      var rest = vs.filter(function (v) { return (en(v, /^en-GB/i) || en(v, /^en-US/i)) && !male.test(v.name); });
      voice = rest.filter(good)[0] || rest[0] || vs.filter(function (v) { return /^en-(GB|US)/i.test(v.lang.replace('_', '-')); })[0] || null;
    }
  }
  pickVoice(); if (synth.onvoiceschanged !== undefined) synth.onvoiceschanged = pickVoice;
  function mark() {
    chunks.forEach(function (c, k) { if (c.el) c.el.classList.toggle('is-reading', k === i && state === 'playing'); });
    bar.style.width = Math.round((i / chunks.length) * 100) + '%';
  }
  function speak() {
    if (i >= chunks.length) { reset(); bar.style.width = '100%'; return; }
    var u = new SpeechSynthesisUtterance(chunks[i].text);
    if (voice) u.voice = voice; u.lang = voice ? voice.lang : 'en-GB'; u.rate = 0.98;
    u.onend = function () { if (state === 'playing') { i++; speak(); } };
    mark(); synth.speak(u);
    if (chunks[i].el && chunks[i].el.getBoundingClientRect().top > innerHeight * .8) chunks[i].el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function setUI() { box.classList.toggle('is-playing', state === 'playing'); label.textContent = state === 'playing' ? 'Pause' : state === 'paused' ? 'Resume' : (label.dataset.idle || 'Listen to this piece'); stop.hidden = state === 'idle'; }
  function reset() { state = 'idle'; synth.cancel(); i = 0; mark(); setUI(); }
  play.addEventListener('click', function () {
    if (state === 'idle') { state = 'playing'; synth.cancel(); speak(); }
    else if (state === 'playing') { state = 'paused'; synth.pause(); }
    else { state = 'playing'; synth.resume(); if (!synth.speaking) speak(); }
    setUI(); mark();
  });
  stop.addEventListener('click', reset);
  window.addEventListener('pagehide', function () { synth.cancel(); });
})();

// bookshelf covers: try Open Library, then Amazon by ISBN-10; keep the drawn cover if neither has one
(function () {
  document.querySelectorAll('.sb-cover').forEach(function (img) {
    function fallback() {
      var alt = img.getAttribute('data-alt-src');
      if (alt) { img.removeAttribute('data-alt-src'); img.src = alt; } else { img.remove(); }
    }
    img.addEventListener('error', fallback);
    img.addEventListener('load', function () { if (img.naturalWidth < 20) fallback(); else img.classList.add('is-loaded'); });
    if (img.complete) { if (!img.naturalWidth) fallback(); else if (img.naturalWidth < 20) fallback(); }
  });
})();

// bookshelf arrows: scroll each shelf by about one screen of covers
(function () {
  document.querySelectorAll('.shelf-row').forEach(function (row) {
    var track = row.querySelector('.shelf-books'); if (!track) return;
    var nav = document.createElement('div'); nav.className = 'shelf-nav';
    nav.innerHTML = '<button type="button" aria-label="Scroll left">‹</button><button type="button" aria-label="Scroll right">›</button>';
    row.appendChild(nav);
    function fit() { nav.style.display = track.scrollWidth > track.clientWidth + 4 ? '' : 'none'; }
    fit(); window.addEventListener('resize', fit); window.addEventListener('load', fit);
    var b = nav.querySelectorAll('button');
    b[0].addEventListener('click', function () { track.scrollBy({ left: -track.clientWidth * 0.8, behavior: 'smooth' }); });
    b[1].addEventListener('click', function () { track.scrollBy({ left: track.clientWidth * 0.8, behavior: 'smooth' }); });
  });
})();

// CV: long lists show the first few items, with a button for the rest
(function () {
  if (!document.body.classList.contains('cv-page')) return;
  document.querySelectorAll('.cv-sections ul').forEach(function (ul) {
    if (ul.closest('#opinion-writing')) return;
    var items = Array.prototype.filter.call(ul.children, function (li) { return li.tagName === 'LI'; });
    var keep = ul.parentElement.closest('li') ? 3 : 6;
    if (items.length <= keep + 1) return;
    items.slice(keep).forEach(function (li) { li.classList.add('cv-more'); });
    ul.classList.add('cv-folded');
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'cv-toggle';
    var label = function () { return ul.classList.contains('cv-folded') ? 'Show ' + (items.length - keep) + ' more' : 'Show fewer'; };
    b.textContent = label(); b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function () {
      ul.classList.toggle('cv-folded');
      b.textContent = label(); b.setAttribute('aria-expanded', String(!ul.classList.contains('cv-folded')));
    });
    ul.after(b);
  });
})();

// pause SVG line-art motion for people who prefer less movement
(function () {
  if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  document.querySelectorAll('svg.orbit').forEach(function (s) { if (s.pauseAnimations) s.pauseAnimations(); });
})();
