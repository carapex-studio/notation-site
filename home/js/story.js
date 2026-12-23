// Home scroll story. One number, p, runs from -1 (top of the page) to 6 (end of the story); see Poses below.
// Every frame sets the theme colours and the tablet's state from p. With reduce motion,
// p snaps to each chapter's finished state and colours fade instead of moving.
(() => {
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const story = $('story'), dock = $('dock'), intro = $('intro'), rail = $('rail');
  if (!story) return;
  // Reduce motion, unless the visitor asked for the animations with the hero's button
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = { asked: false, get matches() { return lessMotion.matches && !this.asked; }, addEventListener: (t, f) => lessMotion.addEventListener && lessMotion.addEventListener(t, f) };
  try { reduce.asked = sessionStorage.getItem('notation-play') === '1'; } catch (e) {}
  { const b = $('play-motion');
    if (b && reduce.matches) { b.hidden = false; b.addEventListener('click', () => { try { sessionStorage.setItem('notation-play', '1'); } catch (e) {} location.reload(); }); } }
  const SHOTS = window.NOTATION_SCREENS || {};

  const el = (tag, attrs, parent, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  };

  /* ---------- Themes (from the app: Frost, Frost night, Paper) ---------- */
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 1];
  const T = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? hex(v) : v]));
  const frost = T({ bg: '#F6F8FA', surface: '#EDF1F5', text: '#1B1F24', muted: '#57606A', faint: [27, 31, 36, .08],
    acc: '#0088B0', 'acc-deep': '#006786', 'acc-tint': '#E9F8FF', acc2: '#D6006C', paper: '#FFFFFF', ink: '#1B1F24',
    rule: '#D5DEEA', hl: [255, 226, 122, 1], dot: '#1764E8', mark: '#111318', bezel: '#16191D', glow: [0, 136, 176, .26] });
  const night = T({ bg: '#15181B', surface: '#1D2125', text: '#E7EAEE', muted: '#9BA5B0', faint: [255, 255, 255, .08],
    acc: '#38A6CF', 'acc-deep': '#62C5EE', 'acc-tint': '#103545', acc2: '#FF458E', paper: '#1D2125', ink: '#E7EAEE',
    rule: '#2C3137', hl: [56, 166, 207, .34], dot: '#5B93F5', mark: '#F4EFE4', bezel: '#050607', glow: [56, 166, 207, .32] });
  const paper = T({ bg: '#F5EEDF', surface: '#ECE2CD', text: '#2A2118', muted: '#6B5A45', faint: [42, 33, 24, .08],
    acc: '#9F4F18', 'acc-deep': '#7F3E10', 'acc-tint': '#F8E7D5', acc2: '#B0213F', paper: '#FFFBF2', ink: '#2A2118',
    rule: '#E6DAC2', hl: [244, 213, 138, 1], dot: '#1764E8', mark: '#2A2118', bezel: '#2A2118', glow: [159, 79, 24, .2] });
  const mk = (light, dark) => [T(light), T(dark)];
  const [sage, sageN] = mk(
    { bg: '#EEF2EA', surface: '#E3E9DD', text: '#1C2419', muted: '#55604F', faint: [28, 36, 25, .08], acc: '#2A7350', 'acc-deep': '#1F5E41', 'acc-tint': '#E2F2E7', acc2: '#C2462B', paper: '#FAFCF7', ink: '#1C2419', rule: '#DFE6D8', hl: [240, 222, 130, 1], dot: '#1764E8', mark: '#1C2419', bezel: '#1C2419', glow: [42, 115, 80, .2] },
    { bg: '#131A15', surface: '#1B241E', text: '#E2EBE3', muted: '#9AAA9E', faint: [255, 255, 255, .08], acc: '#5DBA8A', 'acc-deep': '#82D2A6', 'acc-tint': '#173828', acc2: '#F07A5A', paper: '#1B241E', ink: '#E2EBE3', rule: '#2B3830', hl: [93, 186, 138, .3], dot: '#5B93F5', mark: '#F4EFE4', bezel: '#050806', glow: [93, 186, 138, .26] });
  const studyN = T({ bg: '#1C1712', surface: '#261F18', text: '#EFE6D8', muted: '#B3A58F', faint: [255, 255, 255, .08], acc: '#E39A55', 'acc-deep': '#F0B47A', 'acc-tint': '#3F2A17', acc2: '#FF5C7A', paper: '#261F18', ink: '#EFE6D8', rule: '#3A3026', hl: [227, 154, 85, .3], dot: '#5B93F5', mark: '#F4EFE4', bezel: '#0B0806', glow: [227, 154, 85, .24] });
  const [indigo, indigoN] = mk(
    { bg: '#F2F1FA', surface: '#E7E5F5', text: '#1D1B33', muted: '#5B5873', faint: [29, 27, 51, .08], acc: '#4F46C8', 'acc-deep': '#3D35A6', 'acc-tint': '#ECEAFF', acc2: '#D6336C', paper: '#FDFCFF', ink: '#1D1B33', rule: '#E1DEF2', hl: [255, 226, 122, 1], dot: '#1764E8', mark: '#1D1B33', bezel: '#1D1B33', glow: [79, 70, 200, .2] },
    { bg: '#14132A', surface: '#1D1B38', text: '#E6E4F7', muted: '#A3A0C4', faint: [255, 255, 255, .08], acc: '#8C85F5', 'acc-deep': '#ABA6FF', 'acc-tint': '#29265C', acc2: '#FF5C93', paper: '#1D1B38', ink: '#E6E4F7', rule: '#312E58', hl: [140, 133, 245, .3], dot: '#8C85F5', mark: '#F4EFE4', bezel: '#07061A', glow: [140, 133, 245, .3] });
  const [graphite, graphiteN] = mk(
    { bg: '#FAFAFA', surface: '#EFEFEF', text: '#111111', muted: '#5E5E5E', faint: [17, 17, 17, .08], acc: '#1A1A1A', 'acc-deep': '#111111', 'acc-tint': '#E8E8E8', acc2: '#E0301E', paper: '#FFFFFF', ink: '#111111', rule: '#E6E6E6', hl: [255, 226, 122, 1], dot: '#1764E8', mark: '#111111', bezel: '#111111', glow: [0, 0, 0, .1] },
    { bg: '#0A0A0A', surface: '#161616', text: '#F2F2F2', muted: '#A0A0A0', faint: [255, 255, 255, .08], acc: '#EDEDED', 'acc-deep': '#F2F2F2', 'acc-tint': '#262626', acc2: '#FF5A47', paper: '#161616', ink: '#F2F2F2', rule: '#2E2E2E', hl: [255, 255, 255, .18], dot: '#5B93F5', mark: '#F4EFE4', bezel: '#000000', glow: [255, 255, 255, .08] });
  const PAPERS = { frost: [frost, night], sage: [sage, sageN], study: [paper, studyN], indigo: [indigo, indigoN], graphite: [graphite, graphiteN] };
  [['frost', frost], ['night', night], ['paper', paper], ['sage', sage], ['sageN', sageN], ['studyN', studyN], ['indigo', indigo], ['indigoN', indigoN], ['graphite', graphite], ['graphiteN', graphiteN]]
    .forEach(([n, o]) => Object.defineProperty(o, 'name', { value: n, enumerable: false }));
  let chosen = null; // { paper, night } picked in chapter six
  const root = document.documentElement.style;
  const themeMeta = document.querySelector('meta[name=theme-color]');
  let lastTheme = '';
  const colors = {}; // current theme colours as [r,g,b,a], shared with the 3D tablet
  function setTheme(a, b, t) {
    const key = (a === b ? 'x' : t.toFixed(3)) + a.name + '|' + b.name;
    if (key === lastTheme) return;
    lastTheme = key;
    for (const k in a) {
      const x = a[k], y = b[k];
      const c = [0, 1, 2].map(i => Math.round(x[i] + (y[i] - x[i]) * t));
      colors[k] = [c[0], c[1], c[2], x[3] + (y[3] - x[3]) * t];
      root.setProperty('--' + k, `rgba(${c[0]},${c[1]},${c[2]},${+(x[3] + (y[3] - x[3]) * t).toFixed(3)})`);
    }
    const lightish = o => o.bg[0] + o.bg[1] + o.bg[2] > 384;
    root.setProperty('--ruled-o', (a === frost ? 1 - t : 0).toFixed(3));
    root.colorScheme = lightish(t > .5 ? b : a) ? 'light' : 'dark';
    if (themeMeta) themeMeta.content = root.getPropertyValue('--bg'); // inline value: no forced style recalc
  }

  /* ---------- Drawn stand-ins (replaced by screenshots from screens.js) ---------- */
  const rules = $('rules');
  for (let y = 214; y < 1000; y += 62) el('line', { x1: 0, x2: 1600, y1: y, y2: y, stroke: 'var(--rule)', 'stroke-width': 2 }, rules);

  const noteLines = [
    ['Lecture 7 — Entropy', 124, 174, 66, 600],
    ['• how many ways a system', 146, 268, 48],
    ['   can be arranged', 146, 330, 48],
    ['• always rises in an', 146, 424, 48],
    ['   isolated system → 2nd law', 146, 486, 48],
    ['ΔS = Q / T', 206, 616, 60, 600],
  ];
  const nGroup = $('n-lines');
  const defs = el('defs', {}, $('L-notes'));
  const wipes = noteLines.map(([t, x, y, s, w], i) => {
    const cp = el('clipPath', { id: 'nc' + i }, defs);
    const r = el('rect', { x: x - 12, y: y - s, width: 0, height: s * 1.45 }, cp);
    el('text', { class: 'hand', x, y, 'font-size': s, 'font-weight': w || 500, 'clip-path': `url(#nc${i})` }, nGroup, t);
    return r;
  });

  const leftText = [
    'When a cup of tea cools on a desk, its warmth',
    'does not wander back into it. The heat spreads',
    'into the room, and it stays there. Physicists give',
    'this one-way drift a name: entropy. It counts the',
    'ways a system can be arranged and still look the',
    'same from outside. A tidy stack of paper has few;',
    'a scattered one has many. Left alone, things drift',
    'toward the arrangements that are most common,',
    'and that is why time seems to have a direction.',
  ];
  const rightText = [
    'The idea reaches beyond engines. A message can be',
    'measured the same way: one that could have said',
    'many things carries more than one whose ending',
    'you can guess before you read it.',
    '',
    'Writing by hand slows the drift. Each note is a',
    'small act of order, a place where scattered ideas',
    'are gathered and kept. Margins, underlines and',
    'questions turn a page you read into a page you own.',
    '',
    'The next chapter follows heat into the engine.',
  ];
  const nextText = [
    'Engines turn heat into work, but never all of it.',
    'Some warmth always slips away into the room, and',
    'no design, however clever, can win it back.',
    '',
    'That missing share is the price of a direction.',
    'Carnot saw it first, watching steam push pistons',
    'in the mills; it took a generation more to see',
    'that the same law runs a cup of tea, a star, and',
    'the slow untidying of an empty room.',
  ];
  const lines = (g, arr, x, y0, size = 26, gap = 48) => arr.forEach((t, i) => t && el('text', { class: 'pdf-t', x, y: y0 + i * gap, 'font-size': size, opacity: .86 }, g, t));
  lines($('pdf-left'), leftText, 110, 290);

  // the page under the turning leaf: what you see on the right once the page has turned
  const underText = [
    'Watt\'s engine wasted most of the coal it burned.',
    'Better valves helped, and so did hotter steam,',
    'but a limit remained, set by the two temperatures',
    'between which the engine worked.',
    '',
    'The hotter the boiler and the colder the river,',
    'the more of the heat could become motion. The',
    'rest was always paid to the cold side, as if the',
    'world charged a fee for every useful turn.',
  ];
  lines($('pdf-right'), underText, 890, 130);
  // the right page is drawn on the turning leaf so it can fold over
  const face = $('leaf-face'), back = $('leaf-back');
  el('rect', { width: 800, height: 1000, fill: 'var(--paper)' }, face);
  lines(face, rightText, 90, 130);
  el('text', { class: 'pdf-t', x: 680, y: 930, 'font-size': 20, opacity: .5 }, face, '42');
  el('rect', { width: 800, height: 1000, fill: 'var(--paper)' }, back);
  el('text', { class: 'pdf-t', x: 110, y: 120, 'font-size': 20, 'letter-spacing': 3, style: 'fill:var(--acc)' }, back, 'CHAPTER FOUR');
  el('text', { class: 'pdf-t', x: 110, y: 190, 'font-size': 54, 'font-weight': 600 }, back, 'The engine');
  lines(back, nextText, 110, 290);
  el('text', { class: 'pdf-t', x: 110, y: 930, 'font-size': 20, opacity: .5 }, back, '43');

  // The second spread (Five · your own book): page 44 turns over to 45, with 46 beneath it.
  const ownText = [
    'So every engine keeps two places at two different',
    'temperatures, and lives off the fall between them,',
    'the way a mill lives off falling water.',
    '',
    'Take away the cold side and nothing moves at all,',
    'however fierce the fire. It is the difference that',
    'does the work, never the heat by itself.',
    '',
    'You carry one with you. Breakfast is the boiler;',
    'the air on your skin is the river.',
  ];
  const plateText = [
    'The arrow that leaves for the river can be made',
    'thin, but it can never be rubbed out.',
  ];
  const spreads = [], html0 = document.documentElement;
  let liteBook = null;
  {
    const wrap = host => { const g = el('g', {}); while (host.firstChild) g.appendChild(host.firstChild); host.appendChild(g); return g; };
    const pdfSvg = pdf0 => pdf0.parentNode;
    const one = wrap(face), two = el('g', { style: 'display:none' }, face);
    el('rect', { width: 800, height: 1000, fill: 'var(--paper)' }, two); lines(two, underText, 90, 130);
    el('text', { class: 'pdf-t', x: 680, y: 930, 'font-size': 20, opacity: .5 }, two, '44');
    spreads.push([one, two]);
    const oneB = wrap(back), twoB = el('g', { style: 'display:none' }, back);
    el('rect', { width: 800, height: 1000, fill: 'var(--paper)' }, twoB); lines(twoB, ownText, 110, 130);
    el('text', { class: 'pdf-t', x: 110, y: 930, 'font-size': 20, opacity: .5 }, twoB, '45');
    spreads.push([oneB, twoB]);
    const under = pdfSvg($('pdf-right')), oneU = el('g', {}), twoU = el('g', { style: 'display:none' });
    [...under.children].forEach(n => { if (n.tagName !== 'rect' || n.id) oneU.appendChild(n); });
    under.append(oneU, twoU);
    el('text', { class: 'pdf-t', x: 110, y: 120, 'font-size': 20, 'letter-spacing': 3, style: 'fill:var(--acc)' }, twoU, 'CHAPTER FOUR');
    el('text', { class: 'pdf-t', x: 110, y: 190, 'font-size': 54, 'font-weight': 600 }, twoU, 'The engine');
    lines(twoU, nextText, 110, 290); lines(twoU, plateText, 890, 800);
    el('text', { class: 'pdf-t', x: 110, y: 930, 'font-size': 20, opacity: .5 }, twoU, '43');
    el('text', { class: 'pdf-t', x: 1480, y: 930, 'font-size': 20, opacity: .5 }, twoU, '46');
    spreads.push([oneU, twoU]);
    // without 3D, the two pages made your own are pictures of the ones js/tablet3d.js draws
    if (html0.classList.contains('lite') || reduce.matches) bookPages();
    function bookPages() {
      if (bookPages.done) return; bookPages.done = true;
      el('image', { href: 'home/assets/screens/book-left.webp', x: 46.3, y: 0, width: 707.4, height: 1000, preserveAspectRatio: 'none' }, twoB);
      el('image', { href: 'home/assets/screens/book-right.webp', x: 800, y: 0, width: 707.4, height: 1000, preserveAspectRatio: 'none' }, twoU);
    }
    liteBook = bookPages;
  }

  // Library: tree and covers
  const tree = $('lib-tree');
  [['Home', 0], ['All notebooks', 0], ['Pinned', 0], ['PDFs', 0], ['', 0], ['Coursework', 1, 'var(--acc)'], ['Year 2', 2, 'var(--acc)'], ['Work', 1, 'var(--acc2)'], ['Reading', 1, '#C9A227'], ['Trash', 0]]
    .forEach(([t, lvl, c], i) => {
      if (!t) return;
      const y = i * 64;
      if (t === 'Coursework') el('rect', { x: -14, y: y - 38, width: 300, height: 54, rx: 10, fill: 'var(--acc)', opacity: .12 }, tree);
      if (c) el('rect', { x: lvl * 22, y: y - 26, width: 26, height: 20, rx: 4, fill: c, opacity: .8 }, tree);
      el('text', { class: 'ui-t', x: lvl * 22 + (c ? 40 : 0), y, 'font-size': 24, 'font-weight': t === 'Coursework' ? 600 : 400, opacity: c || t === 'Home' ? 1 : .7 }, tree, t);
    });
  const treeItems = [['Home', 0], ['All notebooks', 0], ['Pinned', 0], ['PDFs', 0], ['', 0], ['Coursework', 1, 'var(--acc)'], ['Year 2', 2, 'var(--acc)'], ['Work', 1, 'var(--acc2)'], ['Reading', 1, '#C9A227'], ['Trash', 0]];
  const covers = $('lib-covers');
  const kinds = [['Physics', 'ruled'], ['Calculus', 'grid'], ['Lecture notes', 'hand'], ['Reading list', 'solid', 'var(--acc)'],
    ['Chemistry lab', 'dots'], ['Essays', 'solid', 'var(--acc2)'], ['Sketches', 'hand'], ['Revision', 'ruled']];
  const coverEls = kinds.map(([title, kind, col], i) => {
    const x = 430 + (i % 4) * 285, y = 210 + Math.floor(i / 4) * 390;
    const g = el('g', { class: 'pop', style: 'opacity:0' }, covers);
    el('rect', { x: x + 4, y: y + 10, width: 230, height: 300, rx: 4, fill: '#000', opacity: .08 }, g);
    el('rect', { x, y, width: 230, height: 300, rx: 4, fill: col || 'var(--paper)' }, g);
    if (kind === 'ruled') for (let k = 1; k < 12; k++) el('line', { x1: x + 14, x2: x + 216, y1: y + k * 24, y2: y + k * 24, stroke: 'var(--rule)', 'stroke-width': 2 }, g);
    if (kind === 'grid') for (let k = 1; k < 13; k++) { el('line', { x1: x, x2: x + 230, y1: y + k * 23, y2: y + k * 23, stroke: 'var(--rule)', 'stroke-width': 1.5 }, g); if (k < 10) el('line', { y1: y, y2: y + 300, x1: x + k * 23, x2: x + k * 23, stroke: 'var(--rule)', 'stroke-width': 1.5 }, g); }
    if (kind === 'dots') for (let a = 1; a < 10; a++) for (let b = 1; b < 13; b++) el('circle', { cx: x + a * 23, cy: y + b * 23, r: 2, fill: 'var(--rule)' }, g);
    if (kind === 'hand') { el('text', { class: 'hand', x: x + 22, y: y + 62, 'font-size': 34 }, g, i === 2 ? 'Week 9' : 'ideas'); el('path', { d: `M${x + 24} ${y + 110} c40 -20 80 20 120 0 s60 -10 80 0 M${x + 24} ${y + 150} c30 -10 60 10 100 0`, stroke: 'var(--ink)', 'stroke-width': 3, fill: 'none', opacity: .5 }, g); }
    if (kind === 'solid') el('text', { class: 'pdf-t', x: x + 22, y: y + 260, 'font-size': 26, 'font-weight': 600, style: 'fill:#fff' }, g, title);
    if (i === 0 || i === 5) el('circle', { cx: x + 206, cy: y + 24, r: 10, fill: 'var(--acc2)' }, g);
    el('text', { class: 'ui-t', x, y: y + 342, 'font-size': 22, 'font-weight': 600 }, g, title);
    el('circle', { cx: x + 6, cy: y + 368, r: 6, fill: ['var(--acc)', 'var(--acc2)', '#C9A227'][i % 3] }, g);
    return g;
  });

  /* ---------- Real screenshots, where provided ---------- */
  const shot = (layer, src, extra) => {
    const host = $(layer).tagName === 'svg' ? $(layer).parentNode : $(layer);
    const img = new Image();
    img.className = 'layer shot'; img.alt = ''; img.decoding = 'async'; img.src = src;
    img.style.cssText = 'object-fit:cover;' + (extra || '');
    host.appendChild(img);
    return img;
  };
  const real = {};
  const S = SHOTS;
  if (S.write && S.write.start) {
    $('L-notes').style.visibility = 'hidden';
    real.write = { start: shot('L-notes', S.write.start), end: S.write.end && shot('L-notes', S.write.end, 'clip-path:inset(0 0 100% 0)') };
  }
  if (S.read && S.read.start) {
    $('L-pdf').querySelector('svg').style.visibility = 'hidden';
    const s = shot('L-pdf', S.read.start, 'z-index:0');
    face.parentNode.style.cssText = `background:url("${S.read.start}") right/200% 100% no-repeat`; face.style.display = 'none';
    if (S.read.end) { back.parentNode.style.cssText = `background:url("${S.read.end}") left/200% 100% no-repeat;transform:rotateY(180deg)`; back.style.display = 'none'; }
    real.read = { start: s, end: S.read.end && shot('L-pdf', S.read.end, 'opacity:0;z-index:0') };
    $('leaf').style.zIndex = 1;
  }
  if (S.library && S.library.start) {
    $('L-lib').style.visibility = 'hidden';
    real.lib = { start: shot('L-lib', S.library.start, 'opacity:0'), end: S.library.end && shot('L-lib', S.library.end, 'opacity:0') };
  }
  if (S.private && S.private.start) real.priv = shot('L-lib', S.private.start, 'opacity:0');

  /* ---------- Poses: where the tablet stands, recomputed on resize ---------- */
  // p runs from -1 to 7:
  //  -1..0 intro → front      0..1 Write, front (it writes)      1..2 Pens, tablet left
  //   2..3 Read, front (Night; the page turns)                  3..4 Look it up, tablet right
  //   4..5 Your own book, front and tipped back (Paper; a page curls over)
  //   5..6 Organise, tablet left                                 6..7 Private, small and centred
  const END = 7;
  // Scroll schedule: every move gets the same scroll length (MOVE screens), and every finished
  // state rests for HOLD screens before the next move, so the pacing is even from beat to beat.
  const BEATS = [0, 0.9, 1.8, 2.94, 3.78, 4.78, 5.9, END]; // p where each move ends
  const HOLDS = [0.9, 1.8, 2.94, 3.78, 4.78, 5.9, END];    // finished states that rest (the last one so you can pick a paper)
  const INTRO = 1.2, MOVE = 2.1, HOLD = 0.9; // a move takes about two screens of scrolling
  const KNOTS = [[0, -1]]; // [u, p]: u = screens scrolled into the story
  { let u = 0;
    BEATS.forEach((b, i) => {
      u += i === 0 ? INTRO : MOVE; KNOTS.push([u, b]);
      if (HOLDS.includes(b)) { u += HOLD; KNOTS.push([u, b]); }
    });
  }
  const RANGE = KNOTS[KNOTS.length - 1][0];
  const uToP = u => {
    if (u <= 0) return -1;
    for (let i = 1; i < KNOTS.length; i++) {
      const [u1, p1] = KNOTS[i], [u0, p0] = KNOTS[i - 1];
      if (u <= u1) return u1 === u0 ? p1 : p0 + (p1 - p0) * (u - u0) / (u1 - u0);
    }
    return END;
  };
  const pToU = p => { for (const [u, q] of KNOTS) if (q >= p) return u; return RANGE; };
  // where scrolling comes to rest: the middle of each hold, the top and the end
  const LANDINGS = [0, ...HOLDS.map(h => pToU(h) + HOLD / 2)];
  const inHold = u => HOLDS.some(h => { const a = pToU(h); return u >= a - .02 && u <= a + HOLD + .02; });
  // The page under the story scrolls a little with every move, like paper under a resting tablet:
  // the hero, the captions and the unbroken line (js/line.js) ride on it. movesAt(p) counts moves:
  // 0 at the top, 1 when the intro is done, c + 2 when chapter c rests.
  const SLIDE = .5; // screens of paper per move
  const MOVES = [-1, ...BEATS];
  const movesAt = p => { for (let k = 0; k < MOVES.length - 1; k++) if (p <= MOVES[k + 1]) return k + clamp((p - MOVES[k]) / (MOVES[k + 1] - MOVES[k])); return MOVES.length - 1; };
  const BASE_W = 720, RATIO = (690 / (3392 / 2400) + 47.5) / 720; // tablet width in CSS px, height/width with bezel (the real tablet's shape)
  let vh = innerHeight, vw = innerWidth, storyTop = 0, poses = {}, keys = [], narrow = false, K = 1;
  function layout() {
    // the pinned stage's own height (100svh): it stays put when a phone's address bar slides away
    vh = story.querySelector('.stage').clientHeight || innerHeight; vw = document.documentElement.clientWidth; narrow = vw <= 860;
    story.style.height = Math.round((RANGE + 1) * vh) + 'px';
    storyTop = story.getBoundingClientRect().top + scrollY;
    const P = (w, x, y, rx = 0, ry = 0, rz = 0) => ({ s: w / BASE_W, x, y, rx, ry, rz });
    // large screens: scale the whole story up from a 1440 px design, at most 1.6×
    K = Math.min(1.6, Math.max(1, Math.min(vw / 1440, vh / 860)));
    document.documentElement.style.setProperty('--k', K.toFixed(3));
    const introW = Math.min(vw * (narrow ? .94 : .86), 1060 * K);
    const introTop = intro.offsetTop + intro.offsetHeight + (narrow ? 30 : 44);
    if (!narrow) {
      // room above the front poses: the top bar plus the front caption, measured (it grows on big screens)
      const capH = Math.max(...[...document.querySelectorAll('.cap.front:not(#private):not(#book)')].map(e => e.offsetHeight));
      const T = 68 + vh * .025 + capH + 22, B = 78;
      const fw = Math.min(vw * .8, (vh - T - B) / RATIO, 1080 * K);
      // side poses: the tablet fills the space beside the caption, edge to edge within the side margins
      const gut = Math.min(96, Math.max(20, vw * .045));
      const capW = Math.min(vw * .34, 420 * K), gap = 56 * K;
      const sw = Math.min(vw - 2 * gut - capW - 2 * gap, 820 * K, (vh - 150) / RATIO);
      const sideX = (capW + gap) / 2;
      // the last pose sits between the top bar and the Private caption, whatever the window height
      const capTop = vh - (82 + vh * .02) - $('private').offsetHeight;
      const room = capTop - 24 - (68 + 20);
      const smw = Math.min(vw * .44, 580 * K, room / RATIO);
      const smY = (68 + 20 + capTop - 24) / 2 - vh / 2;
      poses = {
        intro: P(introW, 0, introTop + introW * RATIO / 2 - vh / 2, 16),
        front: P(fw, 0, (T + vh - B) / 2 - vh / 2),
        left: P(sw, -sideX, 6, 5, 22, -2.5),
        right: P(sw, sideX, 6, 5, -22, 2.5),
        small: P(smw, 0, smY, 6, 0, 0),
        book: (() => { // under its own, taller caption; tipped back a little so the curl lifts off the glass
          const Tb = 68 + vh * .025 + $('book').offsetHeight + 18, bw = Math.min(vw * .8, (vh - Tb - B) / RATIO, 1080 * K);
          return P(bw, 0, (Tb + vh - B) / 2 - vh / 2, 13, -9, 1);
        })(),
      };
    } else {
      const fw = Math.min(vw * .94, (vh * .48) / RATIO);
      const top = Math.max(68 + 16 + fw * RATIO / 2, vh * .34) - vh / 2;
      poses = {
        intro: P(introW, 0, introTop + introW * RATIO / 2 - vh / 2, 14),
        front: P(fw, 0, top),
        left: P(fw * .9, -vw * .03, top, 4, 14, -2),
        right: P(fw * .9, vw * .03, top, 4, -14, 2),
        small: P(fw * .82, 0, top, 8),
        book: P(fw * .94, 0, top, 10, -8, 1),
      };
    }
    keys = [[-1, 'intro'], [0, 'front'], [1.0, 'front'], [1.3, 'left'], [1.95, 'left'], [2.25, 'front'], [3.0, 'front'],
      [3.3, 'right'], [3.95, 'right'], [4.25, 'book'], [4.95, 'book'], [5.25, 'left'], [6.0, 'left'], [6.3, 'small'], [END, 'small']];
    placePops();
    cur = targetP();
    frame(true, cur);
    if (window.InkLine) window.InkLine.build();
  }
  // pop-out anchors sit beside the tablet in its side poses
  const popsRead = $('pops-read'), popsKeep = $('pops-keep');
  function placePops() {
    const r = poses.right, l = poses.left;
    if (!r) return;
    if (narrow) { // phones: they float over the foot of the tablet, above the words
      const words = document.querySelectorAll('.cap'); // on a short phone they move up to stay clear of the words
      const at = (q, cap, tall) => `translate(${vw / 2}px,${Math.min(vh / 2 + q.y + BASE_W * RATIO * q.s / 2, vh - 74 - words[cap].offsetHeight - 14 - tall)}px)`;
      popsRead.style.transform = at(r, 3, 14 + popsRead.children[1].offsetHeight); popsKeep.style.transform = at(l, 5, 32 + popsKeep.children[0].offsetHeight); return;
    }
    popsRead.style.transform = `translate(${vw / 2 + r.x - BASE_W * r.s * .5}px,${vh / 2 + r.y}px) scale(${K})`;
    popsKeep.style.transform = `translate(${vw / 2 + l.x + BASE_W * l.s * .5}px,${vh / 2 + l.y}px) scale(${K})`;
  }
  function poseAt(p) {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const [p0, a] = keys[i], [p1, b] = keys[i + 1];
    const t = ease(seg(p, p0, p1));
    const A = poses[a], B = poses[b], o = {};
    for (const k in A) o[k] = lerp(A[k], B[k], t);
    o.side = Math.abs(o.ry) / 22;
    return o;
  }

  /* ---------- Helpers ---------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const overshoot = t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const dash = (id, t) => { const e = $(id); if (e) e.style.strokeDashoffset = 1 - t; };
  const caps = [...document.querySelectorAll('.cap')];
  const pens = [...document.querySelectorAll('.pens li')];
  const readCards = [...popsRead.children], keepChips = [...popsKeep.children];
  const railLinks = [...rail.querySelectorAll('a')];
  const tabletEl = dock.querySelector('.tablet');
  const floor = $('floor');
  const notes = $('L-notes'), pdf = $('L-pdf'), lib = $('L-lib'), leaf = $('leaf'), shade = $('leaf-shade'), toast = $('toast');
  const CH = [0, 1.9, 4.9, 6.15]; // chapter starts for the rail
  const REST = [[-.5, -1], [1.15, .9], [2.1, 1.8], [3.15, 2.94], [4.1, 3.78], [5.1, 4.78], [6.15, 5.9], [99, END]];

  railLinks.concat([...document.querySelectorAll('a[href="#write"]')]).forEach(a => a.addEventListener('click', e => {
    const ch = a.dataset.ch != null ? +a.dataset.ch : 0;
    e.preventDefault();
    const target = [0.9, 2.94, 5.9, END][ch];
    scrollTo({ top: storyTop + (pToU(target) + HOLD / 2) * vh, behavior: reduce.matches ? 'auto' : 'smooth' });
  }));

  // when each part of the first page is written (fractions of the Write beat)
  const WRITE = {
    line: i => [.05 + i * .075, .05 + i * .075 + .065],
    hl: [.5, .55], ul: [.55, .61], ax: [.62, .68], cv: [.68, .78], cl: [.78, .81], tl: [.81, .83],
  };
  const veil = $('veil'), hintWrite = $('hint-write'), html = document.documentElement;

  /* ---------- Changes that must never be seen half done ----------
     The theme and the picture on the screen switch at a point in the scroll and then play out in
     time (.4 s), so wherever the reader stops, the words are never grey on grey and two screens
     never sit on top of each other. */
  const GATE_AT = { night: 2.07, paper: 4.05, pdf: 2.07, lib: 5.05, priv: 6.4 }, gates = {}, GATE_MS = 400;
  let gateT = 0, gatesMoving = false;
  function stepGates(p, now, jump) {
    const dt = gateT ? Math.min(64, now - gateT) : 16; gateT = now; gatesMoving = false;
    for (const k in GATE_AT) {
      const to = p >= GATE_AT[k] ? 1 : 0;
      if (gates[k] == null || jump || reduce.matches) gates[k] = to;
      else if (gates[k] !== to) { gates[k] = clamp(gates[k] + Math.sign(to - gates[k]) * dt / GATE_MS); gatesMoving = gatesMoving || gates[k] !== to; }
    }
  }

  /* ---------- One frame ---------- */
  let lastP = null;
  const targetP = () => clamp(uToP((scrollY - storyTop) / vh), -1, END);
  function frame(force, pIn) {
    let p = pIn == null ? targetP() : pIn;
    if (reduce.matches) p = REST.find(([b]) => p < b)[1];
    if (!force && p === lastP && !gatesMoving) return;
    stepGates(p, performance.now(), lastP == null);
    lastP = p;

    // theme
    if (gates.paper > 0 && gates.paper < 1) setTheme(night, paper, ease(gates.paper));
    else if (!gates.paper) setTheme(frost, night, ease(gates.night));
    else if (!chosen || p < 6.05) setTheme(paper, paper, 0);
    else { const pk = PAPERS[chosen.paper][chosen.night ? 1 : 0]; setTheme(pk, pk, 0); }

    // tablet pose
    const e0 = ease(seg(p, -1, 0));
    const q = poseAt(p);
    dock.style.transform = `translate3d(${q.x}px,${q.y}px,0) rotateX(${q.rx}deg) rotateY(${q.ry}deg) rotateZ(${q.rz}deg) scale(${q.s})`;
    tabletEl.style.setProperty('--sheen', clamp(q.side * 1.2).toFixed(2));
    // floor shadow under the tablet: wider and softer when it stands turned
    const hh = BASE_W * RATIO * q.s;
    floor.style.transform = `translate(${vw / 2 + q.x}px,${vh / 2 + q.y + hh / 2 + 26}px) scale(${q.s * (.86 + .1 * q.side)},${.7 + .5 * q.side})`;
    floor.style.opacity = (.35 + .5 * q.side) * (.4 + .6 * e0);

    // intro
    const e = ease(seg(p, -1, 0));
    intro.style.opacity = clamp(1 - e * 1.8);
    intro.style.transform = `translateY(${-SLIDE * vh * movesAt(p)}px)`;
    intro.classList.toggle('away', e > .3);
    rail.classList.toggle('on', p > -.1 && p < END - .03);

    // captions
    const m = movesAt(p);
    caps.forEach((c, i) => {
      const a = +c.dataset.in, b = +c.dataset.out;
      const o = seg(p, a, a + .15) * (1 - seg(p, b - .15, b));
      c.style.opacity = o;
      // captions ride on the paper: they arrive from below and leave upwards with it
      c.style.transform = capBase(c) + `translateY(${SLIDE * vh * (i + 2 - m)}px)`;
      c.style.pointerEvents = o > .5 ? 'auto' : 'none';
      c.setAttribute('aria-hidden', o < .5);
    });
    const ch = CH.reduce((n, s, i) => p >= s - .02 ? i : n, 0);
    railLinks.forEach((a, i) => a.classList.toggle('on', i === ch && p > -.1));

    // pens slide out of the tablet, one by one
    pens.forEach((li, i) => {
      const k = seg(p, 1.38 + i * .06, 1.55 + i * .06) * (1 - seg(p, 1.83, 1.95));
      li.style.opacity = k;
      li.style.transform = `translateX(${(1 - overshoot(clamp(k))) * -60}px)`;
    });

    // Two · Calm: the tablet's tools and the website's own chrome step back together
    const calm = ease(seg(p, 1.02, 1.45)) * (1 - ease(seg(p, 1.85, 2.1)));
    html.classList.toggle('calming', calm > 0);
    root.setProperty('--calm', calm.toFixed(3));
    veil.style.opacity = calm;
    const tool = $('n-tool'); if (tool) tool.style.opacity = 1 - calm;
    // One · after the stylus has written, the tablet is yours to write on
    hintWrite.classList.toggle('on', html.classList.contains('gl3d') && p > .84 && p < 1.02);

    // layers
    const notesO = 1 - gates.pdf;
    notes.style.opacity = real.write ? 0 : notesO;
    if (real.write) { real.write.start.style.opacity = notesO; if (real.write.end) real.write.end.style.opacity = notesO; }
    pdf.style.opacity = gates.pdf * (1 - gates.lib);
    lib.style.opacity = gates.lib;

    // Write (front): lines, then highlight, underline, graph and labels, one after another
    const w = clamp(p, 0, 1);
    if (real.write) {
      const top = S.write.page || 0; // the written page shows from the top of the paper down
      if (real.write.end) real.write.end.style.clipPath = `inset(0 0 ${100 - 100 * (top + (1 - top) * seg(w, .05, .8))}% 0)`;
    } else {
      wipes.forEach((r, i) => r.setAttribute('width', 1200 * seg(w, ...WRITE.line(i))));
      $('n-hl').style.transform = `scaleX(${seg(w, ...WRITE.hl)})`;
      dash('n-ul', seg(w, ...WRITE.ul));
      dash('n-ax', seg(w, ...WRITE.ax));
      dash('n-cv', seg(w, ...WRITE.cv));
      $('n-cl').style.opacity = seg(w, ...WRITE.cl);
      $('n-tl').style.opacity = seg(w, ...WRITE.tl);
    }

    // Read (front): highlight, margin note, then the page turns
    if (!real.read) {
      $('p-hl').style.transform = `scaleX(${ease(seg(p, 2.25, 2.38))})`;
      dash('p-ar', ease(seg(p, 2.36, 2.46)));
      $('p-note').style.opacity = seg(p, 2.42, 2.5);
      const d = 0; // the floating cards show it
      const dict = $('p-dict');
      dict.style.opacity = d;
      dict.style.transform = `translateY(${(1 - d) * 16}px) scale(${.96 + .04 * d})`;
    }
    // the second turn (Five) starts from the spread the first one opened
    const two = p >= 3.9, turn = two ? ease(seg(p, 4.3, 4.74)) : ease(seg(p, 2.55, 2.92));
    if (!real.read) spreads.forEach(([a, b]) => { a.style.display = two ? 'none' : ''; b.style.display = two ? '' : 'none'; });
    leaf.style.transform = `rotateY(${-180 * turn}deg)`;
    shade.style.opacity = Math.sin(turn * Math.PI) * .9;
    if (real.read && real.read.end) real.read.end.style.opacity = turn >= 1 ? 1 : 0;

    // Look it up (tablet right): the dictionary and translation lift out of the screen
    readCards.forEach((c, i) => {
      const k = seg(p, 3.4 + i * .1, 3.6 + i * .1) * (1 - seg(p, 3.85, 3.98));
      const kk = overshoot(clamp(k));
      c.style.opacity = k;
      c.style.transform = narrow ? `translate(${(i ? -vw * .47 + 74 : -vw * .47) + 8}px,${(i ? 14 : -92) - (1 - kk) * 40}px) scale(${.85 + .15 * kk})`
        : `translate(${-60 + i * 50 + (1 - kk) * 200}px,${(i ? 30 : -170) + (1 - kk) * 20}px) scale(${.85 + .15 * kk})`;
    });

    // Organise (tablet left): covers arrive, then tags and folders float out
    const o = clamp(p - 5.2, 0, 1);
    if (real.lib) {
      // the screenshots sit beside the library layer, not inside it, so they take its fade themselves
      const lo = gates.lib;
      real.lib.start.style.opacity = lo;
      if (real.lib.end) real.lib.end.style.opacity = lo * seg(o, .3, .6);
    } else {
      coverEls.forEach((g, i) => {
        const k = ease(seg(o, .02 + i * .045, .18 + i * .045));
        g.style.opacity = k;
        g.style.transform = `translateY(${(1 - k) * 46}px) scale(${.94 + .06 * k})`;
      });
    }
    keepChips.forEach((c, i) => {
      const k = seg(p, 5.5 + i * .06, 5.68 + i * .06) * (1 - seg(p, 5.95, 6.1));
      const kk = overshoot(clamp(k));
      c.style.opacity = k;
      c.style.transform = narrow ? `translate(${i % 2 ? 6 : -c.offsetWidth - 6}px,${-14 + (i >> 1) * 46 - (1 - kk) * 30}px) scale(${.8 + .2 * kk})`
        : `translate(${-150 - kk * 60 + (i % 2) * 36}px,${-64 + i * 72}px) scale(${.8 + .2 * kk})`;
    });

    // Private
    if (real.priv) real.priv.style.opacity = gates.lib * gates.priv;
    const tt = ease(seg(p, 5.55, 5.75));
    toast.style.opacity = tt;
    toast.style.transform = `translate(-50%,${(1 - tt) * 140}%)`;

    // the 3D tablet (js/tablet3d.js), when the device can show it, draws from the same state
    if (window.Tablet3D) window.Tablet3D.update({ p, q, gates, colors, theme: lastTheme, vw, vh, BASE_W, RATIO, shots: SHOTS });
    if (window.InkLine) window.InkLine.frame(p);
  }
  const capBase = c => c.classList.contains('side') && !narrow ? 'translateY(-50%) ' : '';

  // Smoothing: the drawn state glides after the scroll position (time constant TAU),
  // so a fast flick or a notchy wheel still plays as one even move.
  const TAU = 150;
  const MOVE_MS = 1500; // the least time a chapter's move takes on screen
  const pAt = m => { m = clamp(m, 0, MOVES.length - 1); const k = Math.min(MOVES.length - 2, Math.floor(m)); return MOVES[k] + (MOVES[k + 1] - MOVES[k]) * (m - k); };
  let cur = null, raf = 0, lastT = 0, vel = 0;
  function tick(t) {
    const dt = lastT ? Math.min(64, t - lastT) : 16; lastT = t;
    const tgt = targetP();
    if (cur === null || reduce.matches) cur = tgt;
    else {
      // counted in moves, so every chapter has the same top speed: a mouse wheel, Page Down or a
      // flick can jump a whole chapter at once, and the chapter still plays instead of being skipped.
      // Far behind (a click on the rail, the End key), it plays faster to catch up.
      const m = movesAt(cur), gap = movesAt(tgt) - m, top = Math.max(1, Math.abs(gap) / 1.5) / MOVE_MS;
      const want = Math.sign(gap) * Math.min(top, Math.abs(gap) / TAU);
      vel += (want - vel) * (1 - Math.exp(-dt / 90));
      const step = vel * dt;
      if (Math.abs(gap) < 4e-4 || (step * gap > 0 && Math.abs(step) >= Math.abs(gap))) { cur = tgt; vel = 0; }
      else cur = pAt(m + step);
    }
    frame(false, cur);
    if (cur !== tgt || gatesMoving) raf = requestAnimationFrame(tick); else { raf = 0; lastT = 0; gateT = 0; vel = 0; }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  // Soft landing: when scrolling stops between two finished states, the story carries on to the one
  // ahead, in the direction the visitor was going. It never pulls back: a few clicks of a mouse
  // wheel cover only part of a chapter, and used to be undone each time the hand paused.
  let idle = 0, touching = false, landing = false, lastY = scrollY, dir = 1;
  const STOPS = [[0, 0], [INTRO, INTRO], ...HOLDS.map(h => [pToU(h), pToU(h) + HOLD])];
  function land() {
    if (touching || reduce.matches) return;
    const u = (scrollY - storyTop) / vh;
    if (u <= 0.02 || u >= RANGE - HOLD / 2 || inHold(u) || Math.abs(u - INTRO) < .02) { landing = false; return; }
    if (landing) return;
    const next = dir > 0 ? STOPS.find(([a]) => a > u) : STOPS.slice().reverse().find(([, b]) => b < u);
    if (!next) return;
    const [a, b] = next, to = a === b ? a : dir > 0 ? a + .05 : b - .05;
    landing = true;
    scrollTo({ top: storyTop + to * vh, behavior: 'smooth' });
  }
  const onScroll = () => {
    if (Math.abs(scrollY - lastY) >= 1) { dir = scrollY > lastY ? 1 : -1; lastY = scrollY; }
    kick();
    clearTimeout(idle);
    idle = setTimeout(() => { landing = false; land(); }, 220);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('touchstart', () => { touching = true; }, { passive: true });
  addEventListener('touchend', () => { touching = false; clearTimeout(idle); idle = setTimeout(land, 260); }, { passive: true });
  // a phone's address bar sliding away is not a new size: laying out again there would jump the story
  let sized = '';
  addEventListener('resize', () => requestAnimationFrame(() => {
    const now = document.documentElement.clientWidth + 'x' + story.querySelector('.stage').clientHeight;
    if (now !== sized) { sized = now; layout(); }
  }));
  reduce.addEventListener && reduce.addEventListener('change', () => frame(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  window.NotationStory = { lite: () => liteBook && liteBook(), line: { SLIDE, HOLDS, END, movesAt, capBase, get vh() { return vh; }, get K() { return K; }, get end() { return storyTop + RANGE * vh; } }, get p() { return lastP; }, rest: i => scrollTo(0, storyTop + (pToU(HOLDS[i]) + HOLD / 2) * vh), WRITE, calmAt: p => ease(seg(p, 1.02, 1.45)) * (1 - ease(seg(p, 1.85, 2.1))), refresh: () => { frame(true, cur); if (gatesMoving) kick(); }, get gates() { return gates; }, jump: () => { cur = targetP(); frame(true, cur); }, reduce, texts: { noteLines, leftText, rightText, nextText, underText, treeItems, kinds, ownText, plateText } };
  // the hero is paper: press and write (mouse or pen); the ink dries away
  const heroInk = $('hero-ink'), stage = story.querySelector('.stage');
  if (heroInk && window.NotationInk) {
    const heroOn = () => (cur == null ? targetP() : cur) < -.45;
    NotationInk.pad(heroInk, { host: stage, dry: 2.4, base: 3.6, active: heroOn,
      color: () => html.style.getPropertyValue('--ink') || getComputedStyle(html).getPropertyValue('--ink') || '#1B1F24' });
    const fine = matchMedia('(pointer:fine)');
    const mark = () => stage.classList.toggle('writable', fine.matches && heroOn());
    addEventListener('scroll', mark, { passive: true }); mark();
  }
  // the closing page: write the first line (fingers too; it's a page meant for writing)
  const sheetC = $('first-line');
  if (sheetC && window.NotationInk) {
    const sheet = sheetC.parentElement;
    const sp = NotationInk.pad(sheetC, { touch: true, base: 3.8, 
      // the first real stroke: the signature moves into the corner and the page is the visitor's
      onInk: () => { sheet.classList.add('used'); if (window.InkLine) window.InkLine.take(); },
      color: () => html.style.getPropertyValue('--ink') || getComputedStyle(html).getPropertyValue('--ink') || '#1B1F24' });
    $('sheet-clear').addEventListener('click', () => { sp.clear(); sheet.classList.remove('used'); if (window.InkLine) window.InkLine.giveBack(); });
  }
  // chapter six: choose a paper (and night); the whole site follows
  const pbtns = [...document.querySelectorAll('.papers [data-paper]')], nbtn = document.querySelector('.papers [data-night]');
  const pick = () => { pbtns.forEach(b => b.setAttribute('aria-pressed', chosen && b.dataset.paper === chosen.paper));
    nbtn.setAttribute('aria-pressed', !!(chosen && chosen.night)); lastTheme = ''; frame(true, cur); };
  pbtns.forEach(b => b.addEventListener('click', () => { chosen = { paper: b.dataset.paper, night: chosen ? chosen.night : false }; pick(); }));
  if (nbtn) nbtn.addEventListener('click', () => { chosen = { paper: chosen ? chosen.paper : 'study', night: !(chosen && chosen.night) }; pick(); });

  layout();
})();
