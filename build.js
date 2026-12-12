// Builds the website into the _site folder.
// You never need to run this yourself: GitHub runs it every time you change a file.
// (If you ever want to run it on your own computer: `npm install` once, then `npm run build`.)

const fs = require('fs');
const ASSET_V = require('crypto').createHash('md5').update(require('fs').readFileSync(__dirname + '/assets/style.css')).update(require('fs').readFileSync(__dirname + '/assets/site.js')).digest('hex').slice(0, 8);
const path = require('path');
const { marked } = require('marked');

const ROOT = __dirname;
const OUT = path.join(ROOT, '_site');
const PREVIEW = process.env.PREVIEW === '1'; // makes links end in index.html for offline previews
const SITE_URL = 'https://tannvi-researcher.github.io'; // change this if the address changes

marked.setOptions({ breaks: true, gfm: true });

// ---------- helpers ----------
function read(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

// ---------- curly quotes everywhere a reader sees text ----------
function slugify(t) { return String(t).toLowerCase().replace(/&amp;/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function smartText(str, prev = ' ') {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i], before = i ? str[i - 1] : prev, after = str[i + 1] || ' ';
    if (c === '"') out += /[\s(\[{—–\-‘“>]/.test(before) || before === '' ? '“' : '”';
    else if (c === "'") {
      if (/[\p{L}\p{N}]/u.test(before)) out += '’';                       // don't, tannvi's, 90's
      else if (/\d/.test(after) && /\s/.test(before)) out += '’';         // '90s
      else out += /[\s(\[{—–\-“]/.test(before) ? '‘' : '’';
    } else out += c;
  }
  return out;
}
const SMART_ATTRS = /\b(alt|title|aria-label|data-t|content)="([^"]*)"/g;
function decodeQ(t) { return t.replace(/&quot;|&#34;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'"); }
function smartHtml(html) {
  let prev = ' ', skip = null;
  return html.split(/(<[^>]+>)/).map(part => {
    if (part.startsWith('<')) {
      const tag = (part.match(/^<\/?([a-z0-9]+)/i) || [])[1];
      const lower = tag ? tag.toLowerCase() : '';
      if (part[1] !== '/' && ['script', 'style', 'pre', 'code', 'textarea'].includes(lower)) skip = lower;
      else if (part[1] === '/' && lower === skip) skip = null;
      if (/^<(p|li|h[1-6]|div|section|br|td|th|blockquote|figcaption)\b/i.test(part)) prev = ' ';
      return part.replace(SMART_ATTRS, (m, a, v) => (a === 'content' && !/[\s]/.test(v)) ? m : `${a}="${smartText(decodeQ(v)).replace(/"/g, '&quot;')}"`);
    }
    if (skip || !part) return part;
    const t = smartText(decodeQ(part), prev);
    prev = part.slice(-1);
    return t;
  }).join('');
}

function write(rel, html) {
  if (rel.endsWith('.html')) html = smartHtml(html);
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function frontMatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: src };
  const data = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    const key = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim();
    if (val.startsWith('[') && val.endsWith(']')) val = val.slice(1, -1).split(',').map(s => s.trim()).filter(Boolean);
    else if (/^".*"$/.test(val)) val = val.slice(1, -1).replace(/\\"/g, '"');
    data[key] = val;
  }
  return { data, body: src.slice(m[0].length) };
}

// Relative links so the site works from any address.
function makeLinker(depth) {
  const prefix = depth === 'abs' ? '/' : depth ? '../'.repeat(depth) : './';
  return function link(p) {
    p = p.replace(/^\//, '');
    if (PREVIEW && (p === '' || p.endsWith('/'))) p += 'index.html';
    if (p === '' && !PREVIEW) return prefix;
    if (depth === 'abs') return prefix + p;
    return prefix + p;
  };
}
function fixRootLinks(html, link) {
  return html.replace(/href="\/(?!\/)([^"]*)"/g, (_, p) => `href="${link('/' + p)}"`);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function niceDate(iso) { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; }

// ---------- content ----------
function vocab(md) {
  const t = md.replace(/\]\([^)]*\)/g, ' ').replace(/<[^>]+>/g, ' ').replace(/https?:\S+/g, ' ').toLowerCase().replace(/[’']/g, '').match(/[a-z\u0900-\u097f]{3,}/g) || [];
  return [...new Set(t)].join(' ');
}
const pieces = fs.readdirSync(path.join(ROOT, 'content/pieces'))
  .filter(f => f.endsWith('.md'))
  .map(f => {
    const { data, body } = frontMatter(read('content/pieces/' + f));
    const date = String(data.date);
    const [y, mo, d] = date.split('-');
    const slug = data.slug || f.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/, '');
    const collections = Array.isArray(data.collections) ? data.collections : (data.collections ? [data.collections] : []);
    const html = marked.parse(body);
    const plain = body.replace(/\\(.)/g, '$1').replace(/[*_>#]/g, '');
    const words = plain.split(/\s+/).filter(w => /\w/.test(w)).length;
    const lines = body.trim().split('\n').length;
    const firstLine = plain.split('\n').map(s => s.trim())
      .find(s => s.length > 12 && /[a-z]/i.test(s) && !/^[.…\-–—~()]+$/.test(s) && !/^\(.*\)$/.test(s) && !/^(tuning|key|capo|draft)/i.test(s)) || '';
    const moods = [['Blues', 'blues'], ['Purple', 'purple'], ['Maroon', 'maroon'], ['Yellow', 'yellow']].filter(([c]) => collections.includes(c)).map(([, m]) => m);
    if (!moods.length) moods.push('maroon');
    const mood = moods.join(' ');
    return {
      title: data.title, date, slug, collections, mood, moods, html, words, lines,
      form: collections.includes('Poetry') ? 'poem' : collections.includes('Story') ? 'story' : 'prose',
      style: data.style || '', warning: data.warning || '',
      firstLine: firstLine.slice(0, 140), vocab: vocab(body),
      url: `${y}/${mo}/${d}/${slug}/`,
      oldUrl: data.old_url || '',
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

const about = frontMatter(read('content/about.md'));

function parseLinks() {
  const groups = {}; let cur = null;
  for (const line of read('content/links.md').split('\n')) {
    const h = line.match(/^#\s+(.*)/); if (h) { cur = h[1].trim(); groups[cur] = []; continue; }
    const l = line.match(/^-\s+\[(.*?)\]\((.*?)\)\s*(?:\|\s*(.*))?$/);
    if (l && cur) groups[cur].push({ label: l[1], href: l[2], note: (l[3] || '').trim() });
  }
  return groups;
}
const links = parseLinks();

// Desk: content/desk.md, "# heading" then "- item" lines (markdown allowed). Empty headings are skipped.
function parseDesk() {
  const f = path.join(ROOT, 'content/desk.md');
  if (!fs.existsSync(f)) return [];
  const out = []; let cur = null;
  for (const line of read('content/desk.md').split('\n')) {
    const h = line.match(/^#\s+(.*)/); if (h) { cur = { title: h[1].trim(), items: [] }; out.push(cur); continue; }
    const sub = line.match(/^\s+-\s+(.*)/);
    if (sub && cur && cur.items.length) { const last = cur.items[cur.items.length - 1]; (last.subs = last.subs || []).push(marked.parseInline(sub[1].trim())); continue; }
    const li = line.match(/^-\s+(.*)/); if (li && cur) cur.items.push({ html: marked.parseInline(li[1].trim()) });
  }
  return out.filter(d => d.items.length);
}
const desk = parseDesk();
// Bookshelf: content/bookshelf.md, "# shelf" then "- Title | Author | link" lines
function parseShelf() {
  const f = path.join(ROOT, 'content/bookshelf.md');
  if (!fs.existsSync(f)) return [];
  const shelves = []; let cur = null;
  for (const line of read('content/bookshelf.md').split('\n')) {
    const h = line.match(/^#\s+(.+)/); if (h) { cur = { title: h[1].trim(), books: [] }; shelves.push(cur); continue; }
    const b = line.match(/^-\s+(.+)/); if (b && cur) { const [title, author, isbn, cover] = b[1].split('|').map(x => x.trim()); cur.books.push({ title, author, isbn, cover, href: `https://www.amazon.in/s?k=${isbn}` }); }
  }
  return shelves.filter(x => x.books.length);
}
const shelf = parseShelf();
function isbn10(i13) { const core = String(i13).replace(/\D/g, '').slice(3, 12); let sum = 0; for (let k = 0; k < 9; k++) sum += (10 - k) * +core[k]; const c = (11 - (sum % 11)) % 11; return core + (c === 10 ? 'X' : String(c)); }


const CITIES = {
  delhi: { file: 'assets/maps/delhi.svg', name: 'new delhi', coords: '28.61° n · 77.21° e' },
  bangalore: { file: 'assets/maps/bangalore.svg', name: 'bengaluru', coords: '12.97° n · 77.59° e' },
};
function cityFig(key, cls, link) {
  const c = CITIES[key];
  return `<figure class="city ${cls}" aria-hidden="true"><img src="${link(c.file)}" alt="" loading="lazy" decoding="async"></figure>`;
}
function cityLabel(key) { const c = CITIES[key]; return `<p class="city-label"><span>${c.name}</span>${c.coords}</p>`; }

function parseList(file) {
  const { data, body } = frontMatter(read(file));
  const items = body.split('\n').map(l => l.match(/^(\d+)\.\s+(.*)$/)).filter(Boolean).map(([, n, text]) => {
    const t = text.trim();
    const done = /^~~.*~~$/.test(t) && (t.match(/~~/g) || []).length === 2;
    const inner = done ? t.slice(2, -2) : t;
    return { n: Number(n), done, html: marked.parseInline(inner) };
  });
  return { ...data, items };
}
const lists = ['content/lists/25-before-25.md', 'content/lists/before-i-die.md'].map(parseList);

function parseBooks() {
  const books = []; let cur = null;
  for (const line of read('content/anthologies.md').split('\n')) {
    const h = line.match(/^#\s+(.*)/); if (h) { cur = { title: h[1].trim(), links: [] }; books.push(cur); continue; }
    const c = line.match(/^cover:\s*(\S+)/); if (c && cur) { cur.cover = c[1]; continue; }
    const l = line.match(/^-\s+\[(.*?)\]\((.*?)\)/); if (l && cur) cur.links.push({ label: l[1], href: l[2] });
  }
  return books;
}
const books = parseBooks();

// Performances: content/performances.md, one "# venue" block each with date / photo / alt / piece lines
function parsePerformances() {
  const f = path.join(ROOT, 'content/performances.md');
  if (!fs.existsSync(f)) return [];
  const out = []; let cur = null;
  for (const line of read('content/performances.md').split('\n')) {
    const h = line.match(/^#\s+(.*)/); if (h) { cur = { venue: h[1].trim() }; out.push(cur); continue; }
    const kv = line.match(/^(date|photo|alt|piece):\s*(.+)/); if (kv && cur) cur[kv[1]] = kv[2].trim();
  }
  return out.filter(p => p.date).sort((a, b) => b.date.localeCompare(a.date));
}
const performances = parsePerformances();

// Opinion articles: one Markdown file per article in content/articles/
const articlesDir = path.join(ROOT, 'content/articles');
const articles = (fs.existsSync(articlesDir) ? fs.readdirSync(articlesDir) : [])
  .filter(f => f.endsWith('.md') && !f.startsWith('_'))
  .map(f => {
    const { data, body } = frontMatter(read('content/articles/' + f));
    const slug = data.slug || f.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/, '');
    const words = body.split(/\s+/).filter(w => /\w/.test(w)).length;
    return { title: data.title, date: String(data.date), subtitle: data.subtitle || '', published: data.published || '', link: data.link || '', image: data.image || '', draft: data.draft === 'true', slug, words, vocab: vocab(body), html: marked.parse(body), url: `soapbox/${slug}/` };
  })
  .filter(a => a.title && a.date && (!a.draft || process.env.DRAFTS === '1'))
  .sort((a, b) => b.date.localeCompare(a.date));

// ---------- layout ----------
function layout({ title, description = about.data.intro, depth, body, bodyClass = '', active = '', maps = false }) {
  const link = makeLinker(depth);
  if (maps) body = `<div class="page-maps">
<div class="page-maps-layer" aria-hidden="true"><img class="pm pm-delhi" src="${link('assets/maps/delhi.svg')}" alt="" loading="lazy"><img class="pm pm-blr" src="${link('assets/maps/bangalore.svg')}" alt="" loading="lazy"></div>
${body}
</div>`;
  const nav = [['About', ''], ['CV', 'cv/'], ['Scratch', 'scratch/'], ['Soapbox', 'soapbox/'], ['Lists', 'lists/', lists], ['Print & Stage', 'print-and-stage/']];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta name="theme-color" content="#f3ece1">
<link rel="icon" href="${link('assets/favicon.svg')}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${link('assets/style.css')}?v=${ASSET_V}">
</head>
<body class="${bodyClass}" id="top">
<div class="grain" aria-hidden="true"></div>
<header class="topbar">
  <a class="brand" href="${link('')}">tannvi</a>
  <nav aria-label="Main">
    ${nav.map(([label, p, sub]) => {
      const a = `<a href="${link(p)}"${active === label ? ' aria-current="page"' : ''}>${esc(label)}</a>`;
      if (!sub) return a;
      return `<div class="has-menu">${a}<div class="menu">${sub.map(l => `<a href="${link(l.url)}">${esc(l.title)}</a>`).join('')}</div></div>`;
    }).join('\n    ')}
  </nav>
</header>
${body}
<footer class="footer">
  <div class="footer-inner">
    <p class="footer-name"><em>tannvi</em></p>
    <p class="footer-links">${(links['Find me'] || []).map(l => `<a href="${esc(l.href)}" rel="me">${esc(l.label)}</a>`).join('<span>·</span>')}</p>
    <nav class="footer-nav" aria-label="Footer">${nav.map(([label, p]) => `<a href="${link(p)}">${esc(label)}</a>`).join('')}</nav>
    <a class="to-top" href="#top">back to top ↑</a>
    <p class="footer-small">[ written by a human, built and looked after by Claude ]</p>
  </div>
</footer>
<script src="${link('assets/art.js')}"></script>
<script src="${link('assets/site.js')}?v=${ASSET_V}"></script>
</body>
</html>`;
}

function artTag(p, cls = '') {
  return `<div class="art ${cls}" data-seed="${esc(p.slug)}" data-mood="${p.mood}" aria-hidden="true"></div>`;
}
function tags(p) {
  return p.collections.map(c => `<span class="tag tag-${c.toLowerCase()}">${esc(c)}</span>`).join('');
}
function card(p, link) {
  return `<a class="card" href="${link(p.url)}" data-collections="${p.collections.join(' ').toLowerCase()} ${p.form}" data-title="${esc(p.title.toLowerCase())} ${esc(p.firstLine.toLowerCase())}">
  ${artTag(p, 'art-thumb')}
  <div class="card-body">
    <div class="card-meta"><time datetime="${p.date}">${niceDate(p.date)}</time>${tags(p)}</div>
    <h3 class="card-title">${esc(p.title)}</h3>
    <p class="card-line">${esc(p.firstLine)}</p>
  </div>
</a>`;
}
function tile(p, link) {
  const [y, m] = p.date.split('-');
  return `<a class="${tileClass(p.moods)}" style="${moodVars(p.moods)}" href="${link(p.url)}" data-collections="${p.collections.join(' ').toLowerCase()} ${p.form}" data-title="${esc(p.title.toLowerCase())} ${esc(p.firstLine.toLowerCase())}">
  ${artTag(p, 'art-tile')}
  <span class="tile-kind"><i></i>${p.form}</span>
  <span class="tile-title">${esc(p.title)}</span>
  <span class="tile-hover"><span class="tile-line">${esc(p.firstLine)}</span><time datetime="${p.date}">${MONTHS[+m - 1].slice(0, 3)} ${y}</time></span>
</a>`;
}
const SHADES = {
  blues: [['#16224a', '#a9bdf0'], ['#1c2c5e', '#c4d2f5'], ['#101a3a', '#8ea6e6'], ['#23346b', '#d8e1f8'], ['#0e1733', '#a9bdf0']],
  purple: [['#2e1240', '#dcb6ef'], ['#3c1752', '#e8cdf5'], ['#24103a', '#c79be0'], ['#4a1c5e', '#f0dcf8'], ['#2a0f3a', '#d7aef0']],
  yellow: [['#5a3a06', '#f7dc8f'], ['#6b4608', '#f9e4a8'], ['#4a3005', '#f2d27a'], ['#7a520c', '#fbeabb'], ['#523405', '#f4d684']],
  maroon: [['#3a0a18', '#f2b8c6'], ['#4a0e20', '#f6c9d4'], ['#2c0812', '#e9a2b4'], ['#561226', '#f9d6df'], ['#33091a', '#eeafbf']],
};
const MOOD_COL = { blues: '#6f8fe0', purple: '#b06ad4', maroon: '#b23a55', yellow: '#e0b13c' };
function tileClass(moods) { return ['tile', ...moods.map(m => 'tile-' + m), moods.length > 1 ? 'tile-mix' : ''].filter(Boolean).join(' '); }
function moodVars(moods) { return `--m1:${MOOD_COL[moods[0]]};--m2:${MOOD_COL[moods[moods.length - 1]]}`; }
function hashStr(str) { let x = 2166136261; for (const c of str) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
function spine(p, link, maxW, maxL) {
  const k = hashStr(p.slug) % 5;
  const [bg, fg] = SHADES[p.moods[0]][k];
  const bg2 = SHADES[p.moods[p.moods.length - 1]][k][0];
  const hv = Math.sqrt(p.words / maxW).toFixed(3), wv = Math.sqrt(p.lines / maxL).toFixed(3);
  const d = niceDate(p.date);
  const lean = hashStr(p.slug + 'lean') % 9 === 0 ? ' lean' : '';
  return `<div class="slot${lean}" data-collections="${p.collections.join(' ').toLowerCase()} ${p.form}" data-title="${esc(p.title.toLowerCase())} ${esc(p.firstLine.toLowerCase())}">
    <a class="spine${p.moods.length > 1 ? ' spine-mix' : ''}" href="${link(p.url)}" style="--h:${hv};--w:${wv};--bg:${bg};--bg2:${bg2};--fg:${fg}" data-t="${esc(p.title)}" data-d="${d}" data-f="${p.form}" data-m="${p.mood}" data-y="${p.date.slice(0, 4)}" aria-label="${esc(p.title)}, ${d}">
      <span class="spine-mark">${p.form === 'poem' ? '❦' : p.form === 'story' ? '§' : '¶'}</span>
      <span class="spine-title">${esc(p.title)}</span>
      <span class="spine-mark">${p.date.slice(2, 4)}</span>
    </a>
  </div>`;
}
function shelves(link) {
  const maxW = Math.max(...pieces.map(p => p.words)), maxL = Math.max(...pieces.map(p => p.lines));
  const years = [...new Set(pieces.map(p => p.date.slice(0, 4)))];
  return years.map(y => {
    const items = pieces.filter(p => p.date.startsWith(y));
    return `<div class="shelf" data-year="${y}">
  <button class="shelf-year" type="button" aria-expanded="true">${y}<span>${items.length} ${items.length === 1 ? 'piece' : 'pieces'}</span><i aria-hidden="true"></i></button>
  <div class="row">
  ${items.map(p => spine(p, link, maxW, maxL)).join('\n  ')}
  </div>
</div>`;
  }).join('\n');
}
function vinylData(link) {
  const lead = a => { const m = a.html.replace(/<[^>]+>/g, '').split('\n').find(x => x.trim().length > 40) || ''; return m.trim().replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'); };
  return JSON.stringify([
    ...pieces.map(p => ({ t: smartText(p.title), d: p.date, k: p.form, m: p.mood, l: smartText(p.firstLine), u: link(p.url), v: p.vocab })),
    ...articles.map(a => ({ t: a.title, d: a.date, k: 'soapbox', i: a.image ? link(a.image) : '', l: smartText(lead(a)), u: link(a.url), v: a.vocab })),
  ]).replace(/</g, '\\u003c');
}
function piecesData(link) {
  return JSON.stringify(pieces.map(p => ({ t: smartText(p.title), d: p.date, s: p.slug, c: p.collections, m: p.mood, f: p.form, l: smartText(p.firstLine), w: p.words, u: link(p.url) }))).replace(/</g, '\\u003c');
}

// ---------- pages ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// Home
{
  const link = makeLinker(0);
  const bodyHtml = fixRootLinks(marked.parse(about.body), link);
  // split the about markdown into sections by h2
  const parts = bodyHtml.split(/<h2>(.*?)<\/h2>/);
  const lead = parts[0];
  const sections = {};
  for (let i = 1; i < parts.length; i += 2) sections[parts[i]] = parts[i + 1];
  const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
  const before = (sections['Before this'] || '').match(/<li>([\s\S]*?)<\/li>/g) || [];
  const html = `
<main id="top">
<section class="hero has-photo">
  <div class="hero-art">
    <div class="hero-wash" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <img class="hero-map hero-map-delhi" src="${link('assets/maps/delhi.svg')}" alt="" aria-hidden="true">
    <img class="hero-map hero-map-blr" src="${link('assets/maps/bangalore.svg')}" alt="" aria-hidden="true">
    <img class="hero-kid" src="${link('assets/hero-cutout.webp')}" alt="Tannvi as a child, in a yellow sweater, on a garden chair">
  </div>
  <canvas class="ink" aria-hidden="true"></canvas>
  <div class="aura" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="hero-inner">
    <p class="kicker">law · technology · policy · poetry</p>
    <h1 class="hero-name" aria-label="${esc(about.data.name)}">${[...about.data.name].map((c, i) => `<span class="ch" style="--i:${i}" aria-hidden="true">${esc(c)}</span>`).join('')}</h1>
    <p class="hero-line">researches <span class="rotator" data-words="responsible AI|data governance|technology policy|privacy law|poetry at 2 AM">responsible AI</span></p>
  </div>
  <a class="scroll-cue" href="#about">scroll<span></span></a>
</section>

<div class="cities">
${cityFig('delhi', 'city-delhi', link)}
${cityFig('bangalore', 'city-blr', link)}
<section class="about" id="about">
  <div class="section-label"><span>About</span></div>
  <div class="about-lead reveal">${lead}</div>
</section>

${sections['How I got here'] ? `<section class="story reveal">
  <div class="section-label"><span>How I got here</span></div>
  <div class="story-body">${sections['How I got here']}</div>
</section>` : ''}

<section class="now reveal">
  <div class="section-label"><span>Now</span></div>
  <div class="now-card"><span class="pulse" aria-hidden="true"></span>${sections['Now'] || ''}</div>
</section>
${desk.length ? `
<section class="desk reveal">
  <div class="section-label"><span>On my desk</span></div>
  <div class="desk-body">
  ${desk.map(d => `<div class="desk-col"><h3>${esc(d.title)}</h3><ul>${d.items.map(i => `<li>${i.html}${i.subs ? `<ul class="desk-sub">${i.subs.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></div>`).join('\n  ')}
  </div>
</section>` : ''}

<section class="timeline-wrap">
  <div class="section-label"><span>Before this</span></div>
  <ol class="timeline">
    ${before.map((li, i) => `<li class="reveal"><span class="numeral">${roman[i] || i + 1}</span><div>${li.replace(/<\/?li>/g, '')}</div></li>`).join('\n    ')}
  </ol>
</section>

<section class="also reveal">
  <div class="section-label"><span>Also</span></div>
  <div class="also-body">${sections['Also'] || ''}${sections['Outside of that'] || ''}</div>
</section>

${shelf.length ? `<section class="shelf reveal">
  <div class="section-label"><span>Bookshelf</span></div>
  <div class="shelf-body">
  <div class="shelf-row shelf-one"><div class="shelf-books">${shelf.map((sh, si) => `<div class="shelf-group"><p class="sg-label">${esc(sh.title)}</p><div class="sg-books">${sh.books.map((bk, bi) => `<a class="shelf-book sb-${(si * 3 + bi) % 6}" href="${esc(bk.href)}" target="_blank" rel="noopener" title="Buy ${esc(smartText(bk.title))} on Amazon"><span class="sb-title">${esc(smartText(bk.title))}</span><span class="sb-author">${esc(bk.author)}</span><img class="sb-cover" src="${bk.cover ? esc(bk.cover) : `https://images-na.ssl-images-amazon.com/images/P/${isbn10(bk.isbn)}.01.L.jpg`}" data-alt-src="https://covers.openlibrary.org/b/isbn/${bk.isbn}-L.jpg?default=false" alt="Cover of ${esc(smartText(bk.title))}" loading="lazy"></a>`).join('')}</div></div>`).join('')}</div></div>
  </div>
</section>
` : ''}
<section class="lately">
  <div class="section-label"><span>Lately</span></div>
  <div class="lately-body">
    <div class="tiles lately-tiles reveal">
    ${[...pieces.map(p => ({ date: p.date, html: tile(p, link) })),
       ...articles.map(a => ({ date: a.date, html: `<a class="op-tile" href="${link(a.url)}">
      ${a.image ? `<img src="${link(a.image)}" alt="" loading="lazy">` : '<span class="op-tile-blank"></span>'}
      <span class="op-tile-date">soapbox</span>
      <span class="op-tile-title">${esc(a.title)}</span>
    </a>` }))]
      .sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 3).map(x => x.html).join('\n    ')}
    </div>
    <p class="lately-more"><a class="text-link" href="${link('scratch/')}">all of scratch →</a> <a class="text-link" href="${link('soapbox/')}">all of soapbox →</a></p>
  </div>
</section>

</div>
</main>
<script type="application/json" id="pieces-data">${piecesData(link)}</script>`;
  // numbered contents beside the sections, like the CV
  let n = 0; const idx = [];
  let sectioned = html.replace(/<section class="([^"]*)"( id="[^"]*")?>\s*<div class="section-label"><span>([^<]+)<\/span><\/div>/g, (m, cls, idAttr, label) => {
    n++; const id = slugify(label); idx.push([id, label, n]);
    return `<section class="${cls} cv-sec home-sec" id="${id}">\n  <h2 class="home-h"><span class="n">${String(n).padStart(2, '0')}</span>${label}</h2>`;
  });
  const nav = `<nav class="cv-index home-index" aria-label="On this page"><ol>${idx.map(([id, label, k]) => `<li><a href="#${id}"><span class="n">${String(k).padStart(2, '0')}</span>${label}</a></li>`).join('')}</ol></nav>`;
  const orbit = fs.existsSync(path.join(ROOT, 'content/partials/orbit.svg')) ? read('content/partials/orbit.svg') : '';
  sectioned = sectioned.replace(/(<section class="now[^"]*"[^>]*>[\s\S]*?)(<\/section>)/, `$1  ${orbit}\n$2`);
  const withNav = sectioned.replace(/(<div class="cities">[\s\S]*?<\/figure>\s*<figure[\s\S]*?<\/figure>)/, `$1\n<div class="cv-layout home-layout">\n${nav}\n<div class="cv-sections home-sections">`).replace(/\n<\/div>\n<\/main>/, '\n</div>\n</div>\n</div>\n</main>');
  write('index.html', layout({ title: `${about.data.name}`, depth: 0, body: withNav, bodyClass: 'home', active: 'About' }));
}

// Scratch index
function scratchPage(depth) {
  const link = makeLinker(depth);
  const years = [...new Set(pieces.map(p => p.date.slice(0, 4)))];
  const count = f => pieces.filter(p => p.form === f || p.collections.map(c => c.toLowerCase()).includes(f)).length;
  return layout({
    title: 'Scratch · tannvi', depth, active: 'Scratch', bodyClass: 'scratch', maps: true,
    description: 'A little internet journal: poems, small essays and stories.',
    body: `
<main>
<section class="page-head">
  <p class="kicker">a little internet journal</p>
  <h1>Scratch</h1>
</section>
<section class="note-wrap"><div class="op-note"><p>poems, small stories and feelings i couldn't keep to myself, colour coded by mood.</p></div></section>

<section class="controls" aria-label="Filter pieces">
  <div class="chips" role="group">
    <button class="chip" aria-pressed="true" data-filter="all">All <span>${pieces.length}</span></button>
    <button class="chip chip-poem" aria-pressed="false" data-filter="poem">Poetry <span>${count('poem')}</span></button>
    <button class="chip chip-prose" aria-pressed="false" data-filter="prose">Prose <span>${count('prose')}</span></button>
    ${count('story') ? `<button class="chip chip-story" aria-pressed="false" data-filter="story">Stories <span>${count('story')}</span></button>` : ''}
    <button class="chip chip-blues" aria-pressed="false" data-filter="blues"><i></i>Blues <span>${count('blues')}</span></button>
    <button class="chip chip-purple" aria-pressed="false" data-filter="purple"><i></i>Purple <span>${count('purple')}</span></button>
    ${count('yellow') ? `<button class="chip chip-yellow" aria-pressed="false" data-filter="yellow"><i></i>Yellow <span>${count('yellow')}</span></button>` : ''}
    ${count('maroon') ? `<button class="chip chip-maroon" aria-pressed="false" data-filter="maroon"><i></i>Maroon <span>${count('maroon')}</span></button>` : ''}
  </div>
  <div class="controls-right">
    <label class="search"><span class="sr-only">Search</span><input type="search" id="scratch-search" placeholder="try a word: love, rain, home…" data-search></label>
    <button class="btn btn-solid" type="button" data-surprise>surprise me</button>
  </div>
</section>

<section class="vinyl" data-vinyl hidden aria-live="polite">
  <div class="vinyl-deck">
    <div class="vinyl-ring" data-ring>
      <div class="vinyl-orbit" data-orbit></div>
      <div class="platter" data-platter><div class="platter-disc"><div class="platter-label" data-plabel></div></div><span class="tonearm" aria-hidden="true"></span></div>
    </div>
    <div class="vinyl-info" data-vinfo></div>
  </div>
</section>

<section class="shelves" data-cards>
  <div class="book-open" data-book hidden aria-live="polite"></div>
  ${shelves(link)}
</section>
<p class="empty" data-empty hidden>Nothing here with that word. Try another?</p>

<section class="sky-wrap">
  <div class="sky-head">
    <h2>The timeline</h2>
  </div>
  <div class="sky" data-sky role="img" aria-label="Every piece plotted by date"></div>
  <div class="sky-tip" data-sky-tip hidden></div>
  <div class="legend">
    <span><i class="dot dot-blues"></i>Blues</span>
    <span><i class="dot dot-purple"></i>Purple</span>
    <span><i class="dot dot-maroon"></i>Maroon</span>
    <span><i class="dot dot-yellow"></i>Yellow</span>
  </div>
</section>
</main>
<script type="application/json" id="pieces-data">${piecesData(link)}</script>
<script type="application/json" id="vinyl-data">${vinylData(link)}</script>`
  });
}
write('scratch/index.html', scratchPage(1));

// Old WordPress category addresses forward to Scratch (keeps old links alive)
for (const [p, f] of [['category/scratch/', ''], ['category/scratch/poetry/', 'poem'], ['category/scratch/blues/', 'blues'], ['category/scratch/purple/', 'purple']]) {
  const depth = p.split('/').filter(Boolean).length;
  const link = makeLinker(depth);
  const target = link('scratch/') + (f ? `#${f}` : '');
  write(p + 'index.html', `<!doctype html><meta charset="utf-8"><title>Scratch</title><meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${target}"><a href="${target}">Scratch</a>`);
}

// Piece pages
pieces.forEach((p, i) => {
  const depth = 4;
  const link = makeLinker(depth);
  const newer = pieces[i - 1], older = pieces[i + 1];
  const mins = Math.max(1, Math.round(p.words / 200));
  const body = `
<div class="progress" aria-hidden="true"><span></span></div>
<main class="piece ${p.moods.map(m => 'mood-' + m).join(' ')}">
  <header class="piece-head">
    ${artTag(p, 'art-hero')}
    <div class="piece-head-inner">
      <p class="piece-meta"><time datetime="${p.date}">${niceDate(p.date)}</time><span>·</span>${p.form}<span>·</span>${mins} min</p>
      <h1>${esc(p.title)}</h1>
      <div class="piece-tags">${tags(p)}</div>
      <div class="listen" hidden>
        <button class="listen-play" type="button" aria-label="Listen to this piece"><span class="listen-icon" aria-hidden="true"></span><span class="listen-label" data-idle="listen to this piece">listen to this piece</span></button>
        <button class="listen-stop" type="button" aria-label="Stop" hidden>stop</button>
        <span class="listen-bar" aria-hidden="true"><i></i></span>
        <span class="listen-time">${mins} min</span>
      </div>
    </div>
  </header>
  <article class="piece-body ${p.form === 'story' ? 'prose story' : p.form} ${p.style.split(' ').filter(Boolean).map(s => 'is-' + s).join(' ')}${p.warning ? ' has-warning' : ''}">
    ${p.warning ? `<div class="warning" data-warning><p class="warning-label">Content note</p><p>This piece touches on ${esc(p.warning.toLowerCase())}.</p><button class="btn" type="button" data-reveal>read on</button></div>` : ''}
    <div class="piece-text${/^<p>\s*(["'\u2018\u201c]|&quot;|&#39;)/.test(p.html) ? ' no-drop' : ''}">${p.html}</div>
    <p class="fin" aria-hidden="true">❦</p>
  </article>
  <nav class="piece-nav" aria-label="More pieces">
    ${older ? `<a class="pn pn-prev glow" href="${link(older.url)}" data-key="ArrowLeft"><span class="pn-dir">← older</span><span class="pn-title">${esc(older.title)}</span></a>` : '<span></span>'}
    <a class="pn pn-all" href="${link('scratch/')}">all of Scratch</a>
    ${newer ? `<a class="pn pn-next glow" href="${link(newer.url)}" data-key="ArrowRight"><span class="pn-dir">newer →</span><span class="pn-title">${esc(newer.title)}</span></a>` : '<span></span>'}
  </nav>
</main>`;
  write(p.url + 'index.html', layout({ title: `${p.title} · tannvi`, description: p.firstLine, depth, body, bodyClass: 'piece-page', active: 'Scratch' }));
});

// Old addresses for pieces whose date changed: send visitors to the new page
pieces.filter(p => p.oldUrl).forEach(p => {
  const depth = p.oldUrl.split('/').filter(Boolean).length;
  const target = makeLinker(depth)(p.url);
  write(p.oldUrl.replace(/^\//, '') + 'index.html', `<!doctype html><meta charset="utf-8"><title>${esc(p.title)}</title><meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${target}"><a href="${target}">${esc(p.title)}</a>`);
});

// Lists
lists.forEach((l, idx) => {
  const depth = 1;
  const link = makeLinker(depth);
  const done = l.items.filter(i => i.done).length;
  const other = lists[1 - idx];
  const body = `
<main>
<section class="page-head list-head">
  <div>
    <p class="kicker"><a class="text-link" href="${link('lists/')}">bucket lists</a></p>
    <h1>${esc(l.title)}</h1>
    <p class="page-intro">${esc(l.intro || '')}</p>
    <p class="list-switch">also: <a class="text-link" href="${link(other.url)}">${esc(other.title)}</a></p>
  </div>
  <div class="ring" style="--p:${(done / l.items.length).toFixed(4)}" role="img" aria-label="${done} of ${l.items.length} done">
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg" pathLength="1"/></svg>
    <div class="ring-label"><strong>${done}</strong><span>of ${l.items.length} done</span></div>
  </div>
</section>
<section class="controls" aria-label="Filter list">
  <div class="chips" role="group">
    <button class="chip" aria-pressed="true" data-lfilter="all">All</button>
    <button class="chip" aria-pressed="false" data-lfilter="todo">Still to do</button>
    <button class="chip" aria-pressed="false" data-lfilter="done">Done</button>
  </div>
  <div class="controls-right"><button class="btn" type="button" data-dice>what next? ⚄</button></div>
</section>
<ol class="wish">
  ${l.items.map(it => `<li class="wish-item glow${it.done ? ' done' : ''}" data-done="${it.done}"><span class="wish-n">${String(it.n).padStart(2, '0')}</span><span class="wish-t">${it.html}</span><span class="wish-mark" aria-label="${it.done ? 'done' : 'not yet'}">${it.done ? '✓' : ''}</span></li>`).join('\n  ')}
</ol>
</main>`;
  write(l.url.replace(/^\//, '') + 'index.html', layout({ title: `${l.title} · tannvi`, depth, body, bodyClass: 'list-page', active: 'Lists' }));
});

// Bucket lists landing page
{
  const depth = 1;
  const link = makeLinker(depth);
  const body = `
<main>
<section class="page-head">
  <p class="kicker">things to do</p>
  <h1>Bucket lists</h1>
</section>
<section class="list-cards">
  ${lists.map((l, i) => {
    const done = l.items.filter(x => x.done).length;
    const next = l.items.filter(x => !x.done).slice(0, 3);
    return `<a class="list-card list-card-${i} glow" href="${link(l.url)}">
    <div class="ring ring-sm" style="--p:${(done / l.items.length).toFixed(4)}" aria-hidden="true">
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg" pathLength="1"/></svg>
      <div class="ring-label"><strong>${done}</strong><span>of ${l.items.length}</span></div>
    </div>
    <div class="list-card-body">
      <h2>${esc(l.title)}</h2>
      <p class="lc-count">${done} of ${l.items.length} crossed off</p>
      <p class="lc-intro">${esc(l.intro || '')}</p>
      <ul class="lc-next">${next.map(x => `<li>${x.html}</li>`).join('')}</ul>
      <span class="lc-open">open the list →</span>
    </div>
  </a>`;
  }).join('\n  ')}
</section>
</main>`;
  write('lists/index.html', layout({ title: 'Bucket lists · tannvi', depth, body, bodyClass: 'lists-page', active: 'Lists', maps: true }));
}

// Opinions: list page and one page per article
{
  const depth = 1;
  const link = makeLinker(depth);
  const teaser = a => { const m = a.html.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').split('\n').find(x => x.trim().length > 40) || ''; const t = (a.subtitle || m).trim(); return t.length > 150 ? t.slice(0, 150).replace(/\s+\S*$/, '').replace(/[.,;:!?]+$/, '') + '…' : t; };
  const mins = a => Math.max(1, Math.round(a.words / 200));
  const [lead, ...rest] = articles;
  const list = articles.length
    ? `<div class="op-mag">
  <a class="op-lead" href="${link(lead.url)}">
    <span class="op-lead-img">${lead.image ? `<img src="${link(lead.image)}" alt="" loading="lazy">` : '<span class="op-tile-blank"></span>'}</span>
    <span class="op-lead-text">
      <span class="op-meta"><span class="op-new">latest</span> ${esc(niceDate(lead.date))} · ${mins(lead)} min</span>
      <span class="op-lead-title">${esc(lead.title)}</span>
      <span class="op-lead-teaser">${esc(smartText(teaser(lead)))}</span>
      <span class="op-lead-go">read it →</span>
    </span>
  </a>
  ${rest.length ? `<ol class="op-rows">
  ${rest.map(a => `<li><a class="op-row" href="${link(a.url)}">
    <span class="op-row-img">${a.image ? `<img src="${link(a.image)}" alt="" loading="lazy">` : '<span class="op-tile-blank"></span>'}</span>
    <span class="op-row-text"><span class="op-row-title">${esc(a.title)}</span><span class="op-meta">${esc(niceDate(a.date))} · ${mins(a)} min</span></span>
  </a></li>`).join('\n  ')}
  </ol>` : ''}
</div>`
    : `<p class="op-empty">Coming soon.</p>`;
  const body = `
<main>
<section class="page-head">
  <h1>Soapbox</h1>
</section>
<section class="op-wrap">
<div class="op-note"><p>Where I climb up and say what I think about law, tech, power and the people caught in between.</p><p><strong>Disclaimer:</strong> I write these pieces independently, in my own time, as an academic exercise. All views, errors and omissions are my own. They do not represent the views of any current or past employer, or of any organisation I am or have been associated with.</p><p>The illustrations are made with Claude Design.</p></div>
${list}
</section>
</main>`;
  write('soapbox/index.html', layout({ title: 'Soapbox · tannvi', depth, body, bodyClass: 'opinions-page', active: 'Soapbox', maps: true }));
}
// old opinions addresses forward to soapbox
{
  const fwd = (from, to) => write(from + 'index.html', `<!doctype html><meta charset="utf-8"><title>Soapbox</title><meta http-equiv="refresh" content="0; url=${SITE_URL}/${to}"><link rel="canonical" href="${SITE_URL}/${to}"><a href="${SITE_URL}/${to}">Soapbox</a>`);
  fwd('opinions/', 'soapbox/');
  articles.forEach(a => fwd('opinions/' + a.slug + '/', a.url));
}
articles.forEach(a => {
  const depth = 2;
  const link = makeLinker(depth);
  const mins = Math.max(1, Math.round(a.words / 200));
  const body = `
<div class="progress" aria-hidden="true"><span></span></div>
<main class="piece">
  <header class="op-head">
    <p class="piece-meta"><time datetime="${a.date}">${niceDate(a.date)}</time><span>·</span>${mins} min</p>
    <h1>${esc(a.title)}</h1>
    ${a.subtitle ? `<p class="op-head-sub">${esc(a.subtitle)}</p>` : ''}
    ${a.published ? `<p class="op-pub">First published in ${a.link ? `<a class="text-link" href="${esc(a.link)}">${esc(a.published)}</a>` : esc(a.published)}</p>` : ''}
    <div class="listen" hidden>
      <button class="listen-play" type="button" aria-label="Listen to this piece"><span class="listen-icon" aria-hidden="true"></span><span class="listen-label">Listen to this piece</span></button>
      <button class="listen-stop" type="button" aria-label="Stop" hidden>stop</button>
      <span class="listen-bar" aria-hidden="true"><i></i></span>
      <span class="listen-time">${mins} min</span>
    </div>
  </header>
  <article class="piece-body prose">
    <div class="piece-text">${fixRootLinks(a.html, link)}</div>
  </article>
  ${(() => { const more = articles.filter(b => b.slug !== a.slug).slice(0, 2); return more.length ? `<section class="keep-reading" aria-label="Keep reading">
    <p class="kicker">keep reading</p>
    <div class="op-tiles">${more.map(b => `<a class="op-tile" href="${link(b.url)}">
      ${b.image ? `<img src="${link(b.image)}" alt="" loading="lazy">` : '<span class="op-tile-blank"></span>'}
      <span class="op-tile-date">${esc(niceDate(b.date))}<span class="op-min"> · ${Math.max(1, Math.round(b.words / 200))} min</span></span>
      <span class="op-tile-title">${esc(b.title)}</span>
    </a>`).join('')}</div>
  </section>` : ''; })()}
  <nav class="piece-nav" aria-label="More">
    <span></span><a class="pn pn-all" href="${link('soapbox/')}">all of soapbox</a><span></span>
  </nav>
</main>`;
  write(a.url + 'index.html', layout({ title: `${a.title} · tannvi`, description: a.subtitle, depth, body, bodyClass: 'piece-page', active: 'Soapbox' }));
});

// Career and Research: content/<name>.md, front matter + "## " sections
// CV: each role becomes a row with its dates in a narrow left column
function cvEntries(b) {
  const chunks = b.split(/(?=<h3>)/);
  return chunks.map(c => {
    if (!c.startsWith('<h3>')) return c;
    const m = c.match(/^(<h3>[\s\S]*?<\/h3>)\s*<p><em>([\s\S]*?)<\/em>([\s\S]*?)<\/p>([\s\S]*)$/);
    if (!m) return `<div class="cv-entry"><p class="cv-date"></p><div class="cv-main">${c}</div></div>`;
    const [, h3, date, extra, rest] = m;
    return `<div class="cv-entry"><p class="cv-date">${date}</p><div class="cv-main">${h3}${extra.trim() ? `<p class="cv-note">${extra.replace(/^\s*·\s*/, '')}</p>` : ''}${rest}</div></div>`;
  }).join('');
}
for (const name of ['cv']) {
  const f = 'content/' + name + '.md';
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  const depth = 1;
  const link = makeLinker(depth);
  const { data, body } = frontMatter(read(f));
  const parts = fixRootLinks(marked.parse(body), link).split(/<h2>(.*?)<\/h2>/);
  const secs = [];
  for (let i = 1; i < parts.length; i += 2) secs.push([parts[i], parts[i + 1]]);
  const html = `
<main class="profile cities">
${data.city ? cityFig(data.city, 'city-head', link) : ''}
<section class="page-head${data.photo ? ' has-art' : ''}">
  ${data.photo ? `<div class="hero-art cv-art">
    <div class="hero-wash" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <img class="hero-map hero-map-delhi" src="${link('assets/maps/delhi.svg')}" alt="" aria-hidden="true">
    <img class="hero-map hero-map-blr" src="${link('assets/maps/bangalore.svg')}" alt="" aria-hidden="true">
    <img class="hero-kid" src="${link(data.photo)}" alt="Tannvi, headshot in a black blazer">
  </div>` : ''}
  <p class="kicker">${esc(data.kicker || '')}</p>
  <h1>${esc(data.title)}</h1>
  ${data.updated ? `<p class="cv-updated">Updated ${esc(data.updated)}</p>` : ''}
  ${data.city ? cityLabel(data.city) : ''}
  <button type="button" class="cv-print" onclick="window.print()">Save as PDF <span aria-hidden="true">↓</span></button>
</section>
<div class="cv-layout">
  <nav class="cv-index" aria-label="On this page">
    <ol>${secs.map(([h], i) => `<li><a href="#${slugify(h.replace(/<[^>]+>/g, ''))}"><span class="n">${String(i + 1).padStart(2, '0')}</span>${h}</a></li>`).join('')}</ol>
  </nav>
  <div class="cv-sections">
${secs.map(([h, b], i) => `  <section class="cv-sec" id="${slugify(h.replace(/<[^>]+>/g, ''))}">
    <h2><span class="n">${String(i + 1).padStart(2, '0')}</span>${h}</h2>
    <div class="profile-body">${cvEntries(b)}</div>
  </section>`).join('\n')}
  </div>
</div>
</main>`;
  write(name + '/index.html', layout({ title: `${data.title} · tannvi`, depth, body: html, bodyClass: 'profile-page cv-page', active: data.title, maps: true }));
}
// old addresses forward to the CV
for (const old of ['career', 'research']) {
  const target = `${SITE_URL}/cv/`;
  write(old + '/index.html', `<!doctype html><meta charset="utf-8"><title>CV</title><meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${target}"><a href="${target}">CV</a>`);
}

// Anthologies
{
  const depth = 1;
  const link = makeLinker(depth);
  const body = `
<main>
<section class="page-head">
  <p class="kicker">anthologies · performances</p>
  <h1>Print &amp; Stage</h1>
</section>
<section class="in-print">
  <div class="section-label"><span>In print</span></div>
  <p class="page-intro">Collections my poems have appeared in.</p>
</section>
<section class="books">
  ${books.map(b => `<article class="book">
    <div class="book-3d" data-tilt><div class="book-fallback" aria-hidden="true"><div class="art" data-seed="${esc(b.title)}" data-mood="ember"></div><strong>${esc(b.title)}</strong><span>anthology</span></div>${b.cover ? `<img src="${esc(b.cover)}" alt="Cover of ${esc(b.title)}" loading="lazy" onerror="this.remove()">` : ''}<span class="book-shine" aria-hidden="true"></span></div>
    <h2>${esc(b.title)}</h2>
    <p class="book-links">${b.links.map(l => `<a class="text-link" href="${esc(l.href)}">${esc(l.label)}</a>`).join('<span>·</span>')}</p>
  </article>`).join('\n  ')}
</section>
${performances.length ? `<section class="stage" id="on-stage">
  <div class="section-label"><span>On stage</span></div>
  <div class="stage-list">
  ${performances.map(p => `<figure class="gig">
    ${p.photo ? `<img src="${link(p.photo.replace(/^\//, ''))}" alt="${esc(p.alt || 'Tannvi performing at ' + p.venue)}" loading="lazy">` : ''}
    <figcaption><time datetime="${p.date}">${niceDate(p.date)}</time><strong>${esc(p.venue)}</strong>${p.piece ? `<span>read ${esc(p.piece)}</span>` : ''}</figcaption>
  </figure>`).join('\n  ')}
  </div>
</section>` : ''}
</main>`;
  write('print-and-stage/index.html', layout({ title: 'Print & Stage · tannvi', depth, body, bodyClass: 'books-page', active: 'Print & Stage', maps: true }));
  // old address forwards to the new one
  const target = `${SITE_URL}/print-and-stage/`;
  write('anthologies/index.html', `<!doctype html><meta charset="utf-8"><title>Print & Stage</title><meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${target}"><a href="${target}">Print & Stage</a>`);
}

// 404
{
  const body = `<main><section class="page-head lost"><p class="kicker">404</p><h1>Lost, a little.</h1><p class="page-intro">This page doesn't exist, or it has been archived for a rewrite.</p><p><a class="btn" href="/">go home</a></p></section></main>`;
  write('404.html', layout({ title: 'Not found · tannvi', depth: 'abs', body }));
}

// Static assets
fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'sitemap.txt'), ['', 'scratch/', 'soapbox/', ...articles.map(a => a.url), 'before-i-die/', '25-before-25/', 'print-and-stage/', 'cv/', ...pieces.map(p => p.url)].map(u => `${SITE_URL}/${u}`).join('\n') + '\n');

console.log(`Built ${pieces.length} pieces, ${lists.length} lists, ${books.length} books into _site/${PREVIEW ? ' (preview links)' : ''}`);
