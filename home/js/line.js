// The unbroken line: one fountain-pen line that runs the whole home page. It starts as a dot
// in the hero, marks each belief (underline, circle, a margin bracket, an arrow to the tablet,
// a double underline, a wave), sweeps under the proverb, underlines the makers' name and ends
// on the first line of the last page, where the visitor takes over.
//
// The line lives on a long virtual sheet of paper. While the story is pinned, the sheet moves
// up a little with every move (NotationStory.line.movesAt), together with the captions; after
// the story it scrolls with the page. Between chapters the pen draws as you scroll; on arriving
// at a chapter it writes that chapter's mark at a hand's pace.
(() => {
  const S = window.NotationStory;
  const cvS = document.getElementById('line-story'), cvP = document.getElementById('line-page');
  if (!S || !S.line || !cvS || !cvP) return;
  const L = S.line, html = document.documentElement, stage = cvS.parentElement;
  const caps = [...document.querySelectorAll('.cap')];
  const NIB = -Math.PI / 4;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));

  let pts = [], pref = [], marks = [], heroEnd = 0, storyEnd = 0, sigStart = 1e9, sigDots = [], shown = 0, corner = null, leadIn = 0, away = 0, awayTo = 0, dpr = 1, vw = 0, vh = 0, built = false;

  /* ---------- measuring: where each mark's words sit when they rest ---------- */
  const textBox = el => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return b.width ? b : el.getBoundingClientRect(); };
  const box = (l, t, r, b) => ({ l, t, r, b, w: r - l, h: b - t, cx: (l + r) / 2, cy: (t + b) / 2 });
  // a caption's words at rest, in sheet coordinates
  function capBox(el, i, whole) {
    const cap = caps[i], keepT = cap.style.transform;
    cap.style.transform = L.capBase(cap);
    const b = textBox(el), c = whole ? cap.getBoundingClientRect() : null, s = stage.getBoundingClientRect();
    cap.style.transform = keepT;
    const off = L.SLIDE * L.vh * (i + 2) - s.top;
    return { word: box(b.left, b.top + off, b.right, b.bottom + off), cap: c && box(c.left, c.top + off, c.right, c.bottom + off) };
  }
  // an element below the story, in sheet coordinates (ignores reveal transforms: offsets only)
  const docTop = el => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
  function pageBox(el) {
    const b = textBox(el), e = el.getBoundingClientRect();
    const y0 = docTop(el) - L.end + L.SLIDE * L.vh * L.movesAt(L.END) + // every move of the story slides the sheet once
      (b.top - e.top);
    return box(b.left, y0, b.right, y0 + b.height);
  }

  /* ---------- the path ---------- */
  // the window at its tallest (a phone with its address bar away); the canvases cover that
  const tallest = () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;top:0;height:100vh;visibility:hidden'; document.body.appendChild(d); const h = d.offsetHeight; d.remove(); return h; };
  let built_for = '';
  function build() {
    vw = document.documentElement.clientWidth; vh = Math.max(L.vh, tallest()); built_for = vw + 'x' + L.vh;
    const k = L.K * Math.min(1, Math.max(.7, vw / 1100));
    const gut = parseFloat(getComputedStyle(html).getPropertyValue('--gutter')) || parseFloat(getComputedStyle(document.querySelector('.cap.front')).paddingLeft) || 40;
    const P = [];
    const add = (x, y) => P.push([x, y]);
    const last = () => P[P.length - 1];
    const curveTo = (x1, y1, x2, y2, x, y, n) => { const [x0, y0] = last(); n = n || Math.max(12, Math.round(Math.hypot(x - x0, y - y0) / 5));
      for (let i = 1; i <= n; i++) { const t = i / n, m = 1 - t; add(m*m*m*x0 + 3*m*m*t*x1 + 3*m*t*t*x2 + t*t*t*x, m*m*m*y0 + 3*m*m*t*y1 + 3*m*t*t*y2 + t*t*t*y); } };
    const lineTo = (x, y, wob = 0) => { const [x0, y0] = last(); const n = Math.max(2, Math.round(Math.hypot(x - x0, y - y0) / 5));
      for (let i = 1; i <= n; i++) { const t = i / n; add(x0 + (x - x0) * t + Math.sin(t * 9) * wob, y0 + (y - y0) * t + Math.sin(t * 7) * wob); } };
    // travel to (x, y) by way of the page margins, so the line never crosses the words:
    // leave sideways (or downwards) to a margin, run along it, cross over at `cross` when the
    // next mark sits on the other side, and come in level from that side.
    const M = side => side === 'left' ? gut * .42 : vw - gut * .42;
    const vert = (x, y1) => { const [, y0] = last(); const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 6)); for (let i = 1; i <= n; i++) { const t = i / n; add(x + Math.sin(t * Math.PI * 3) * 4 * k, y0 + (y1 - y0) * t); } };
    const toMargin = (side, dy) => { const [x0, y0] = last(), mx = M(side), d = mx < x0 ? -1 : 1, v = Math.sign(dy) || 1;
      curveTo(x0 + (mx - x0) * .45, y0 + 2 * k, mx - d * 30 * k, y0 + 2 * k, mx, y0 + v * 34 * k); };
    const route = (x, y, { exit, entry, cross }) => {
      if (exit === 'down') { const [x0, y0] = last(); curveTo(x0 + 10 * k, y0 + 20 * k, x0, y0 + 30 * k, x0 - 8 * k, y0 + 46 * k); }
      const out = exit === 'down' ? entry : exit;
      const yc = entry !== out ? (cross != null ? cross : (last()[1] + y) / 2) : y;
      toMargin(out, yc - last()[1]);
      if (entry !== out) {
        vert(M(out), yc);
        const [x0, y0] = last(), x1 = M(entry);
        curveTo(x0 + (x1 - x0) * .3, y0 + 18 * k, x1 - (x1 - x0) * .3, y0 + 18 * k, x1, y0 + 36 * k);
      }
      const from = Math.sign(y - last()[1]) || 1;
      vert(M(entry), y - from * 30 * k);
      const [xm, ym] = last();
      curveTo(xm, ym + from * 22 * k, x + (entry === 'left' ? -44 : 44) * k, y, x, y);
    };
    const ellipse = (cx, cy, rx, ry, a0, turns, dir) => { const n = Math.round(80 * turns); for (let i = 1; i <= n; i++) { const a = a0 + dir * i / 80 * Math.PI * 2, j = 1 + .05 * Math.sin(i / 7); add(cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j); } };

    marks = [];
    const mark = fn => { const a = P.length; fn(); marks.push([a, P.length - 1]); };
    const word = i => capBox(caps[i].querySelector('.mk'), i, true);

    // the hero: a dot after "press and write anywhere", a first flick and a loop, like trying a new pen
    const intro = document.getElementById('intro'), keepI = intro.style.transform;
    intro.style.transform = 'none';
    // (touch screens and narrow windows hide the "write anywhere" hint: start beside the buttons instead)
    const hint = document.getElementById('line-start'), hr = hint.getBoundingClientRect();
    const cr = intro.querySelector('.ctas').getBoundingClientRect();
    const tr = hr.width ? hr : cr.right + 150 * k < vw ? { right: cr.right, top: cr.top + cr.height * .5 - 10 * k, height: 20 * k }
      : { right: cr.left + cr.width * .5 - 70 * k, top: cr.bottom + 18 * k, height: 20 * k };
    const st = stage.getBoundingClientRect();
    intro.style.transform = keepI;
    const hx = tr.right + 18 * k, hy = tr.top - st.top + tr.height * .62;
    add(hx, hy); add(hx + .5, hy + .3);
    curveTo(hx + 26 * k, hy - 2 * k, hx + 40 * k, hy - 16 * k, hx + 64 * k, hy + 4 * k);
    ellipse(hx + 82 * k, hy + 2 * k, 18 * k, 13 * k, Math.PI, 1, 1);
    curveTo(hx + 100 * k, hy + 14 * k, hx + 110 * k, hy + 4 * k, hx + 126 * k, hy + 10 * k);
    heroEnd = P.length - 1;

    const base = b => b.b - b.h * .2; // the words' baseline, near enough
    // One · Ink first: circle "never wait", coming in above the line from the right
    let w = word(0).word;
    { const cx = w.cx, cy = w.cy + 2 * k, rx = w.w / 2 + 22 * k, ry = w.h / 2 + 8 * k, a0 = -.55;
      route(cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry, { exit: 'right', entry: 'right' });
      mark(() => ellipse(cx, cy, rx, ry, a0, 1.06, -1)); }
    // Two · Calm: underline "Nothing" with a swash back, coming in from the tablet's side
    const n2 = word(1); w = n2.word;
    route(w.l - 10 * k, base(w) + 7 * k, { exit: 'right', entry: 'left' });
    mark(() => { lineTo(w.r + 6 * k, base(w) + 5 * k, .8 * k); curveTo(w.r + 26 * k, base(w) + 4 * k, w.r + 20 * k, base(w) + 16 * k, w.r, base(w) + 15 * k); lineTo(w.l - 14 * k, base(w) + 17 * k, .6 * k); });
    // Three · Reading is writing: a bracket in the margin
    const n3 = word(2); w = n3.word;
    route(w.l - 22 * k, w.t - 2 * k, { exit: 'left', entry: 'left' });
    mark(() => { curveTo(w.l - 30 * k, w.t - 4 * k, w.l - 34 * k, w.t, w.l - 34 * k, w.t + 12 * k); lineTo(w.l - 34 * k, w.b - 12 * k, .8 * k); curveTo(w.l - 34 * k, w.b, w.l - 30 * k, w.b + 4 * k, w.l - 20 * k, w.b + 2 * k); });
    // Four · Curiosity: a question mark in the margin, where the question starts
    const n4 = word(3); w = n4.word;
    const qx = w.l - 30 * k, qt = w.t + 6 * k, qs = Math.min(1.2, w.h / (44 * k));
    const tight = qx - 14 * k < gut * .42 + 12;
    route(tight ? w.l - 14 * k : qx - 11 * qs * k, tight ? w.cy + 2 * k : qt + 10 * qs * k, { exit: 'left', entry: 'left' });
    if (tight) { // no room in a narrow margin: circle the word instead
      const cy = w.cy + 2 * k, rx = w.w / 2 + 14 * k, ry = w.h / 2 + 8 * k;
      mark(() => ellipse(w.cx, cy, rx, ry, Math.PI, 1.08, 1));
    } else mark(() => {
      curveTo(qx - 11 * qs * k, qt - 2 * qs * k, qx + 12 * qs * k, qt - 4 * qs * k, qx + 11 * qs * k, qt + 9 * qs * k);
      curveTo(qx + 10 * qs * k, qt + 18 * qs * k, qx, qt + 18 * qs * k, qx, qt + 28 * qs * k);
      lineTo(qx, qt + 34 * qs * k);
      ellipse(qx, qt + 44 * qs * k, 2.6 * k, 2.6 * k, -Math.PI / 2, 1, 1);
    });
    // Five · Your own book: an underline that curls over at its end, like the corner of a page
    const nb = word(4); w = nb.word;
    route(w.l - 10 * k, base(w) + 8 * k, { exit: 'left', entry: 'left' });
    mark(() => { lineTo(w.r - 4 * k, base(w) + 6 * k, .8 * k); curveTo(w.r + 22 * k, base(w) + 4 * k, w.r + 30 * k, base(w) - 16 * k, w.r + 16 * k, base(w) - 17 * k); curveTo(w.r + 4 * k, base(w) - 17 * k, w.r + 6 * k, base(w) + 2 * k, w.r + 34 * k, base(w) + 4 * k); });
    // Six · Yours: a double underline, drawn from the right
    const n5 = word(5); w = n5.word;
    route(w.r + 8 * k, base(w) + 6 * k, { exit: 'right', entry: 'right' });
    mark(() => { const y = base(w); lineTo(w.l - 6 * k, y + 7 * k, .8 * k); curveTo(w.l - 14 * k, y + 10 * k, w.l - 10 * k, y + 14 * k, w.l, y + 14 * k); lineTo(w.r + 12 * k, y + 12 * k, .8 * k); });
    // Seven · Made to suit you: a wave under "your light", from the right
    const n6 = word(6); w = n6.word;
    route(w.r + 10 * k, base(w) + 8 * k, { exit: 'right', entry: 'right' });
    mark(() => { const [x0, y0] = last(), n = Math.round((x0 - (w.l - 8 * k)) / 4); for (let i = 1; i <= n; i++) { const t = i / n; add(x0 - (x0 - (w.l - 8 * k)) * t, y0 + Math.sin(t * Math.PI * 5) * 4 * k); } });
    storyEnd = P.length - 1;

    // after the story: under the proverb, under the makers' name, onto the last page
    const q = pageBox(document.querySelector('#proverb .proverb')), fc = pageBox(document.querySelector('#proverb figcaption'));
    route(q.l - 30 * k, q.b + 34 * k, { exit: 'left', entry: 'left' });
    mark(() => { const [x0, y0] = last(), x1 = q.r + 20 * k, n = Math.round((x1 - x0) / 4);
      for (let i = 1; i <= n; i++) { const t = i / n; add(x0 + (x1 - x0) * t, y0 + Math.sin(t * Math.PI * 2) * 10 * k - t * 6 * k); }
      ellipse(x1 + 22 * k, y0 - 20 * k, 22 * k, 16 * k, Math.PI / 2, .8, -1); });
    const sg = pageBox(document.querySelector('#why .hand-sig')), mk = pageBox(document.querySelector('#why .kicker'));
    route(sg.l - 8 * k, base(sg) + 6 * k, { exit: 'right', entry: 'left', cross: (fc.b + mk.t) / 2 });
    mark(() => curveTo(sg.cx, base(sg) + 12 * k, sg.r - 20 * k, base(sg) + 4 * k, sg.r + 16 * k, base(sg) + 8 * k));
    // the end: the line signs the page, "Notation." (js/signature.js; the N is the logo's stroke)
    const SG = window.NotationSignature, sb = pageBox(document.getElementById('signed'));
    const ss = sb.w / (SG.box.x1 - SG.box.x0), at = ([x, y]) => [sb.l + (x - SG.box.x0) * ss, sb.t + (y - SG.box.y0) * ss];
    route(...at(SG.stroke[0]), { exit: 'down', entry: 'left' });
    sigStart = P.length - 1;
    { const C = SG.stroke.map(at);
      for (let i = 0; i < C.length - 1; i++) { // Catmull-Rom through the signature's points
        const p0 = C[i - 1] || C[i], p1 = C[i], p2 = C[i + 1], p3 = C[i + 2] || C[i + 1];
        const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3));
        for (let j = 1; j <= n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t;
          add(...[0, 1].map(q => .5 * (2 * p1[q] + (-p0[q] + p2[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (-p0[q] + 3 * p1[q] - 3 * p2[q] + p3[q]) * t3))); }
      } }
    // where the name goes when the visitor takes the paper: small, in the corner, like a maker's mark
    { const she = document.querySelector('.sheet'), Y = docTop(she) - docTop(document.getElementById('signed')) + sb.t, X = she.getBoundingClientRect().left;
      const r = Math.min(.24, Math.max(92, 150 * k) / sb.w);
      corner = { r, x: X + she.offsetWidth - 22 * Math.min(1, k) - sb.w * r, y: Y + she.offsetHeight - 16 * Math.min(1, k) - sb.h * r, l: sb.l, t: sb.t };
      leadIn = sigStart; while (leadIn > marks[marks.length - 1][1] && P[leadIn - 1][0] > X && P[leadIn - 1][1] > Y) leadIn--; }
    sigDots = SG.dots.map(d => { const [x, y] = at([d.x, d.y]); return { x, y, r: d.r * ss, ink: d.ink }; });

    // widths from a broad nib held at 45°, smoothed like ink
    let wv = 1, ang = 0; const nibW = 3.3 * L.K;
    pts = P.map(([x, y], i) => {
      if (i) { const [px, py] = P[i - 1]; if (x !== px || y !== py) ang = Math.atan2(y - py, x - px); }
      wv += ((.42 + .58 * Math.abs(Math.sin(ang - NIB))) - wv) * .25;
      return { x, y, w: nibW * wv };
    });
    let m = -1e9; pref = pts.map(p => (m = Math.max(m, p.y)));
    fit(); built = true;
    if (shown === 0) shown = 1;
    kick();
  }

  function fit() {
    // two window-sized canvases redrawn while scrolling: keep their pixels in budget on big
    // high-density touch screens (the line is soft ink, 1.5× is plenty)
    const coarse = matchMedia('(pointer: coarse)').matches;
    dpr = Math.min(devicePixelRatio || 1, 1.5, Math.max(1, Math.sqrt((coarse ? 1.3e6 : 2e6) / (vw * vh))));
    for (const c of [cvS, cvP]) { const w = Math.round(vw * dpr), h = Math.round(vh * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.style.height = vh + 'px'; }
  }

  /* ---------- where the pen is ---------- */
  const H = () => L.HOLDS;
  const sheetY = () => { const after = Math.max(0, scrollY - L.end); return { V: L.SLIDE * L.vh * L.movesAt(S.p == null ? -1 : S.p) + after, after }; };
  function target() {
    const p = S.p == null ? -1 : S.p, h = H();
    for (let c = 0; c < h.length; c++) {
      if (p < h[c] - .015) { const a = c ? marks[c - 1][1] : heroEnd, b = marks[c][0]; return a + (b - a) * seg(p, c ? h[c - 1] : -1, h[c]); }
    }
    // past the story: the pen writes everything down to 62% of the window
    const { V } = sheetY(), y = V + vh * .62;
    let lo = storyEnd, hi = pts.length - 1;
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) return pts.length - 1; // the very end: sign
    if (pref[lo] > y) return storyEnd;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (pref[mid] <= y) lo = mid; else hi = mid - 1; }
    return lo >= sigStart ? pts.length - 1 : lo; // once the pen reaches the signature, it signs the whole name
  }

  /* ---------- drawing ---------- */
  const markOf = i => { for (let c = 0; c < caps.length && c < marks.length; c++) if (i >= marks[c][0] && i <= marks[c][1]) return c; return -1; };
  function draw() {
    // colours come from the theme the story writes inline on <html> (reading them there costs
    // nothing; getComputedStyle every frame forced a style recalculation of the whole page)
    const cv = k => html.style.getPropertyValue(k).trim() || getComputedStyle(html).getPropertyValue(k).trim();
    const { V, after } = sheetY(), n = Math.floor(shown), ink = cv('--ink') || '#1B1F24';
    const stageBottom = L.vh - after; // the pinned stage scrolls away after the story
    for (const [c, off, clipTop] of [[cvS, V - after, -1e9], [cvP, V, stageBottom]]) {
      const x = c.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      // each canvas covers the window: only the one in use is kept on screen
      const idle = c === cvP ? after <= 0 : stageBottom <= 0;
      if (idle !== (c.style.display === 'none')) c.style.display = idle ? 'none' : '';
      if (idle) continue;
      x.clearRect(0, 0, vw, vh);
      x.save(); if (c === cvP) { x.beginPath(); x.rect(0, stageBottom, vw, vh - stageBottom); x.clip(); }
      x.strokeStyle = ink; x.lineCap = 'round'; x.lineJoin = 'round';
      const top = off - 30, bot = off + vh + 30;
      let alphaNow = 1;
      // the visitor is writing: the name steps into the corner and the line that led to it lets go
      const ae = away * away * (3 - 2 * away), C = corner, r = 1 + ((C ? C.r : 1) - 1) * ae;
      const mv = ae && C ? q => ({ x: C.l + (C.x - C.l) * ae + (q.x - C.l) * r, y: C.t + (C.y - C.t) * ae + (q.y - C.t) * r }) : q => q;
      for (let i = 1; i <= n && i < pts.length; i++) {
        const sig = i > sigStart, a = sig ? mv(pts[i - 1]) : pts[i - 1], b = sig ? mv(pts[i]) : pts[i];
        if ((a.y < top && b.y < top) || (a.y > bot && b.y > bot)) continue;
        // a belief's mark fades with its words, to a faint trace that keeps the line whole
        const cm = markOf(i), al = i > leadIn && !sig ? 1 - ae : cm < 0 ? 1 : .22 + .78 * (+caps[cm].style.opacity || 0);
        if (al !== alphaNow) { x.globalAlpha = alphaNow = al; }
        x.lineWidth = sig ? pts[i].w * (1 - .62 * ae) : b.w; x.beginPath(); x.moveTo(a.x, a.y - off); x.lineTo(b.x, b.y - off); x.stroke();
      }
      x.globalAlpha = 1;
      // the i's dot and the logo's blue dot, once the name is written
      if (n >= pts.length - 1) for (const d0 of sigDots) { const m = mv(d0), d = { x: m.x, y: m.y, r: d0.r * r, ink: d0.ink }; if (d.y < off - 50 || d.y > off + vh + 50) continue; x.fillStyle = d.ink ? ink : (cv('--dot') || '#1764E8'); x.beginPath(); x.arc(d.x, d.y - off, d.r, 0, 7); x.fill(); }
      const tip = pts[Math.min(n, pts.length - 1)];
      if (n < pts.length - 1 && Math.abs(shown - targetNow) > .5 && tip) {
        x.fillStyle = cv('--acc'); x.beginPath(); x.arc(tip.x, tip.y - off, 3.6 * L.K, 0, 7); x.fill();
      }
      x.restore();
    }
  }

  let raf = 0, targetNow = 0;
  function tick() {
    raf = 0;
    if (!built) return;
    targetNow = target();
    const d = targetNow - shown;
    if (S.reduce && S.reduce.matches) shown = targetNow;
    else if (shown >= sigStart && d > 0) shown = Math.min(targetNow, shown + 5.5); // signing: an even hand
    else shown += Math.sign(d) * Math.min(Math.abs(d), Math.max(3.5, Math.abs(d) * .09)); // a hand's pace; catches up if you rush
    if (away !== awayTo) away = S.reduce && S.reduce.matches ? awayTo : awayTo > away ? Math.min(1, away + .035) : Math.max(0, away - .05);
    draw();
    const she = document.querySelector('.sheet'); if (she) she.classList.toggle('signed-now', shown >= pts.length - 1.5);
    if (Math.abs(targetNow - shown) > .3 || away !== awayTo) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', kick, { passive: true });
  // rebuild whenever the words it follows move: a resize, a font arriving, the hero hint
  // appearing or hiding (it is hidden on narrow windows and touch screens)
  let rb = 0; const rebuild = () => { if (!rb) rb = requestAnimationFrame(() => { rb = 0; build(); }); };
  addEventListener('resize', () => requestAnimationFrame(() => { if (document.documentElement.clientWidth + 'x' + L.vh !== built_for) rebuild(); }));
  if (window.ResizeObserver) { const ro = new ResizeObserver(rebuild); [stage, document.getElementById('line-start'), document.getElementById('signed'), document.body].forEach(e => e && ro.observe(e)); }
  if (document.fonts) document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', rebuild);
  // the last page (js/story.js): the visitor takes the paper, or gives it back and the line signs again
  const take = () => { awayTo = 1; kick(); };
  const giveBack = () => { away = awayTo = 0; shown = Math.min(shown, sigStart); kick(); };
  window.InkLine = { take, giveBack, build, frame: kick, get state() { return { shown, target: target(), total: pts.length, marks, heroEnd, storyEnd }; }, sync() { shown = target(); draw(); } };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
})();
