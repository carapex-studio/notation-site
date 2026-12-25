// The laser on the whiteboard: a solid, steady line that widens as the pen's pressed harder, with a glowing point at the tip
// while it's down. Its lines lie on the board, wait together after the last lift, and go together; writing again keeps them.
// Nothing of it is ever saved.
(() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PI2 = Math.PI * 2, MM = 96 / 25.4 /* CSS px in a millimetre */, FADE = 350, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HUES = { red: ['Red', '#D7232C'], navy: ['Navy', '#1F3E98'], green: ['Green', '#1C9A4A'], yellow: ['Yellow', '#EDA80B'], white: ['White', '#FFFFFF'], black: ['Black', '#16181C'] }, STAY = -1, TIMES = [500, 1000, 2000, 3000, 5000];
  const MID = .3 + 1.1 * .5 ** 1.2, press = p => (.3 + 1.1 * clamp(p, 0, 1) ** 1.2) / MID; // a medium press is the width that's chosen

  let key = '', sheet = null; // what's settled is kept as a picture, for as long as the view stays as it is
  /* ---- one line. R: as it came in. Q: steadied, what's drawn. Everything in px of the view it was begun in ---- */
  class Line {
    constructor(steady) { this.sg = 7 * steady; this.R = []; this.Q = []; this.done = 0; this.path = []; this.cut = 0; this.up = false; }
    add(x, y, p, t) { const R = this.R, a = R[R.length - 1], d = a ? Math.hypot(x - a.x, y - a.y) : 0; if (a && d < .6) { a.p = Math.max(a.p, p); a.t = t; return; } R.push({ x, y, p, t, s: a ? a.s + d : 0 }); }
    lift() { const R = this.R; this.up = true; // the pressure that's lost and the little flick as the pen leaves aren't meant
      for (let k = 0; k < 3 && R.length > 3; k++) { const a = R[R.length - 3], b = R[R.length - 2], c = R[R.length - 1], u = [b.x - a.x, b.y - a.y], v = [c.x - b.x, c.y - b.y], l = Math.hypot(...v); if (l < 6 && c.t - b.t < 25 && u[0] * v[0] + u[1] * v[1] < -.2 * l * Math.hypot(...u)) R.pop(); else break; }
      if (R.length > 1) { const e = R[R.length - 1].t; let s = R.length - 1; while (s > 0 && e - R[s - 1].t < 25 && R[s - 1].p >= R[s].p - .01) s--; for (let i = s + 1; i < R.length; i++) R[i].p = R[s].p; this.done = Math.min(this.done, Math.max(0, s - 1)); } this.done = 0; this.Q = []; this.path = []; this.cut = 0; key = ''; }
    // each point is the mean of those about it, as far ahead as behind, so the ends stay where the pen was and nothing lags
    steady() { const { R, Q, sg } = this, n = R.length, end = R[n - 1].s; Q.length = this.done; for (let i = this.done; i < n; i++) { const r = R[i], h = Math.min(2.4 * sg, r.s, end - r.s); let x = r.x, y = r.y; if (h > .5) { const g = Math.max(.3, h / 2.4); let w = 0; x = y = 0; for (let j = i; j >= 0 && r.s - R[j].s <= h; j--) { const k = Math.exp(-.5 * ((r.s - R[j].s) / g) ** 2) * this.share(j); x += R[j].x * k; y += R[j].y * k; w += k; } for (let j = i + 1; j < n && R[j].s - r.s <= h; j++) { const k = Math.exp(-.5 * ((R[j].s - r.s) / g) ** 2) * this.share(j); x += R[j].x * k; y += R[j].y * k; w += k; } x /= w; y /= w; }
        // how hard it's pressed, evened a little and only from behind; it never narrows in a step
        let f = 0, w = 0; for (let j = i; j >= 0 && r.s - R[j].s <= .75 * MM; j--) { const k = Math.exp(-.5 * ((r.s - R[j].s) / (.3 * MM)) ** 2); f += press(R[j].p) * k; w += k; } f /= w; Q[i] = { x, y, f, s: r.s }; }
      while (this.done < n && end - R[this.done].s > 2.4 * sg + 1) this.done++; }
    share(j) { const R = this.R, a = R[Math.max(0, j - 1)].s, b = R[Math.min(R.length - 1, j + 1)].s; return Math.max(.2, b - a); } // points that came in close together count for less
    // the line as one shape: a curve through the points, a round for each step and a side to side between. All wound the same way, so nothing's drawn twice
    // → what's settled since last time, and the end that may still move; all that's settled is kept in path
    shape(w0) { this.fresh = null; if (!this.R.length) return null; if (this.w0 !== w0) { this.w0 = w0; this.path = []; this.cut = 0; } this.steady(); const Q = this.Q, n = Q.length; if (n === 1) { const p = new Path2D(); p.arc(Q[0].x, Q[0].y, Q[0].f * w0 / 2, 0, PI2); if (this.up) { this.path = [this.fresh = p]; return null; } return p; }
      const seg = (p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(n - 1, i + 2)], len = Math.hypot(c.x - b.x, c.y - b.y), m = Math.max(1, Math.ceil(len / 1.6)); const t1 = Math.hypot(b.x - a.x, b.y - a.y) || 1, t3 = Math.hypot(d.x - c.x, d.y - c.y) || 1, tan = (u, v, w, l1, l2, z) => ((v[z] - u[z]) / l1 * l2 + (w[z] - v[z]) / l2 * l1) / (l1 + l2) * len, L = len || 1, bx = i ? tan(a, b, c, t1, L, 'x') : c.x - b.x, by = i ? tan(a, b, c, t1, L, 'y') : c.y - b.y, cx = i + 2 < n ? tan(b, c, d, L, t3, 'x') : c.x - b.x, cy = i + 2 < n ? tan(b, c, d, L, t3, 'y') : c.y - b.y;
        let X = b.x, Y = b.y, r = b.f * w0 / 2; for (let k = 1; k <= m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = -2 * t3 + 3 * t2, h4 = t3 - t2, x = h1 * b.x + h2 * bx + h3 * c.x + h4 * cx, y = h1 * b.y + h2 * by + h3 * c.y + h4 * cy, R = Math.max((b.f + (c.f - b.f) * t) * w0 / 2, r - .15 * Math.hypot(x - X, y - Y)), l = Math.hypot(x - X, y - Y); if (l > 1e-4) { const nx = -(y - Y) / l, ny = (x - X) / l; p.moveTo(X - nx * r, Y - ny * r); p.lineTo(x - nx * R, y - ny * R); p.lineTo(x + nx * R, y + ny * R); p.lineTo(X + nx * r, Y + ny * r); p.closePath(); } p.moveTo(x + R, y); p.arc(x, y, R, 0, PI2); X = x; Y = y; r = R; } };
      const safe = this.up ? n - 1 : Math.max(0, Math.min(n - 1, this.done - 2)); if (this.cut < safe) { const g = this.fresh = new Path2D(); if (!this.cut) { g.moveTo(Q[0].x + Q[0].f * w0 / 2, Q[0].y); g.arc(Q[0].x, Q[0].y, Q[0].f * w0 / 2, 0, PI2); } for (; this.cut < safe; this.cut++) seg(g, this.cut); this.path.push(g); } if (this.cut >= n - 1) return null; const p = new Path2D(); if (!this.cut) p.arc(Q[0].x, Q[0].y, Q[0].f * w0 / 2, 0, PI2); for (let i = this.cut; i < n - 1; i++) seg(p, i); return p; }
  }

  /* ---- all of them: they share one wait and one fade ---- */
  let L = [], z = 1, tip = null, down = false, from = 0, going = false, timer = 0, S = { ms: 1000 }, again = () => {};
  const drop = () => { L = []; key = ''; if (sheet) sheet.width = sheet.height = 1; tip = null; down = going = false; from = 0; clearTimeout(timer); }, wait = () => { clearTimeout(timer); from = 0; if (S.ms === STAY && !going) return again(); const ms = going ? 0 : S.ms; from = performance.now() + ms; timer = setTimeout(again, ms); again(); };
  window.BoardLaser = { HUES, TIMES, STAY,
    begin(p, zoom, s, look) { S = s; again = look; if (going || (from && performance.now() > from + FADE)) drop(); clearTimeout(timer); from = 0; if (!L.length) z = zoom; L.push(new Line(s.steady)); down = true; this.add(p); },
    add([x, y, f, t]) { if (!down) return; L[L.length - 1].add(x * z, y * z, .5 + (f - .5) * S.press, t); tip = [x * z, y * z]; },
    lift() { if (!down) return; down = false; tip = null; L[L.length - 1].lift(); wait(); },
    clear() { if (!L.length) return; if (down) { down = false; tip = null; L[L.length - 1].lift(); } going = true; wait(); },
    set(s) { S = s; if (L.length && !down && !going) wait(); }, get any() { return L.length > 0; },
    // c is in the board's own measure
    draw(c) { if (!L.length) return; const now = performance.now(), over = from ? now - from : -1; let o = 1; if (over >= 0) { o = still ? 0 : 1 - over / FADE; if (o <= 0) { drop(); return again(); } again(); } const col = (HUES[S.c] || [0, S.c])[1]; c.save(); c.scale(1 / z, 1 / z); const m = c.getTransform(), w = c.canvas.width, h = c.canvas.height, k = [m.a, m.e, m.f, w, h, S.w, col].join(); sheet = sheet || document.createElement('canvas'); const g = sheet.getContext('2d'), ends = L.map(l => [l.shape(S.w), l.fresh]), anew = k !== key; if (anew) { key = k; sheet.width = w; sheet.height = h; } g.setTransform(m); g.fillStyle = c.fillStyle = col; L.forEach((l, i) => { for (const p of anew ? l.path : [ends[i][1]]) if (p) g.fill(p); });
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = o; c.drawImage(sheet, 0, 0); c.restore(); for (const [p] of ends) if (p) c.fill(p);
      if (tip && S.tip) { const r = clamp(S.w * .9, 3, 9); for (const [k, a, f] of [[3, .14, col], [1.9, .28, col], [1, 1, col], [.45, .8, '#fff']]) { c.globalAlpha = a; c.fillStyle = f; c.beginPath(); c.arc(tip[0], tip[1], r * k, 0, PI2); c.fill(); } } c.restore(); } };
})();
